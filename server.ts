import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { runFullBacktestValidation, STRATEGY_PRESETS } from './src/quant/backtester';
import { runAllPreIncubationTests } from './src/quant/testSuiteRunner';
import { StrategyId, StrategyParameters } from './src/quant/types';
import {
  ALLOWED_DOCUMENT_MIMES,
  analyzeDocumentWithGemini,
  QuantAgentMode,
  runQuantResearchAgent,
} from './src/server/geminiService';
import {
  activatePaperKillSwitch,
  closePaperPosition,
  createSeededPaperLedger,
  loadPaperLedger,
  resumePaperBot,
  runPaperHourlyCycle,
  savePaperLedger,
  submitManualPaperOrder,
  switchActiveStrategy,
} from './src/server/paperLedger';

const PORT = 3000;
const PUBLIC_ASSETS_DIR = path.resolve(process.cwd(), 'public', 'assets', 'aistudio');

const BUNDLED_DOCUMENTS = [
  {
    id: 'full-prompts-guide',
    title: 'Automated AI Trading Bot & Full Prompts Guide',
    fileName: 'Automated_AI_Trading_Bot___Full_Prompts_Guide_ea0629f6.pdf',
    pages: 10,
    publicUrl: '/assets/aistudio/Automated_AI_Trading_Bot___Full_Prompts_Guide_ea0629f6.pdf',
    description: '5-step integration workflow, 20 market effects, Alpaca Paper setup, Prompts 1–4, and TC-01..TC-10 matrix.',
  },
  {
    id: 'build-backtest-incubation-guide',
    title: 'AI Trading Bot: Full Build, Backtest & Paper-Incubation Guide',
    fileName: 'AI_Trading_Bot_Full_Build__Backtest_and_Paper-Incubation_Guide_c7770e61.pdf',
    pages: 14,
    publicUrl: '/assets/aistudio/AI_Trading_Bot_Full_Build__Backtest_and_Paper-Incubation_Guide_c7770e61.pdf',
    description: '8-stage dataflow, 20 pre-paper tests, Part 6 backtest gates, Part 7 incubation plan, and Prompts A–H.',
  },
] as const;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB limit
});

function validateStrategyId(value: unknown): StrategyId {
  const valid = STRATEGY_PRESETS.some((s) => s.id === value);
  return valid ? (value as StrategyId) : 'tsmom-atr-breakout';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      paperOnlyEnforced: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      alpacaPaperConfigured: Boolean(process.env.APCA_API_KEY_ID && process.env.APCA_API_SECRET_KEY),
    });
  });

  // --- Paper Trading Ledger & Kill-Switch Routes ---
  app.get('/api/paper/state', (_req: Request, res: Response) => {
    res.json(loadPaperLedger());
  });

  app.post('/api/paper/cycle', (_req: Request, res: Response) => {
    const result = runPaperHourlyCycle();
    res.json(result);
  });

  app.post('/api/paper/order', (req: Request, res: Response) => {
    const symbol = typeof req.body?.symbol === 'string' ? req.body.symbol.trim().toUpperCase() : '';
    const riskPct = Number(req.body?.riskPct ?? 0.75);
    if (!symbol || !/^[A-Z]{1,6}$/.test(symbol)) {
      res.status(400).json({ error: 'Provide a valid liquid US equity/ETF ticker symbol (e.g. SPY, QQQ, NVDA).' });
      return;
    }
    const safeRisk = Number.isFinite(riskPct) ? Math.min(2.0, Math.max(0.1, riskPct)) : 0.75;
    const result = submitManualPaperOrder(symbol, safeRisk);
    res.json(result);
  });

  app.post('/api/paper/positions/:id/close', (req: Request, res: Response) => {
    const posId = String(req.params.id ?? '').trim();
    if (!posId) {
      res.status(400).json({ error: 'Missing position id.' });
      return;
    }
    const result = closePaperPosition(posId);
    res.json(result);
  });

  app.post('/api/paper/kill-switch', (req: Request, res: Response) => {
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim().length > 0
        ? req.body.reason.trim().slice(0, 160)
        : 'Manual operator kill-switch triggered';
    const state = activatePaperKillSwitch(reason);
    res.json({ state, message: 'Kill-switch activated. All open positions flattened and bot paused.' });
  });

  app.post('/api/paper/resume', (_req: Request, res: Response) => {
    const state = resumePaperBot();
    res.json({ state, message: 'Kill-switch cleared. Paper bot resumed.' });
  });

  app.post('/api/paper/strategy', (req: Request, res: Response) => {
    const strategyId = validateStrategyId(req.body?.strategyId);
    const state = switchActiveStrategy(strategyId);
    res.json({ state, message: `Active incubation strategy set to ${strategyId}.` });
  });

  app.post('/api/paper/reset', (_req: Request, res: Response) => {
    const current = loadPaperLedger();
    const fresh = createSeededPaperLedger(current.activeStrategyId);
    savePaperLedger(fresh);
    res.json({ state: fresh, message: 'Paper incubation ledger reset to seeded baseline.' });
  });

  // --- Backtesting & Stress Validation Route ---
  app.post('/api/backtest/run', (req: Request, res: Response) => {
    try {
      const strategyId = validateStrategyId(req.body?.strategyId);
      const rawParams = (req.body?.params ?? {}) as Partial<StrategyParameters>;
      const symbols = Array.isArray(req.body?.symbols)
        ? req.body.symbols.filter((s: unknown): s is string => typeof s === 'string' && /^[A-Z]{1,6}$/.test(s))
        : undefined;
      const report = runFullBacktestValidation(strategyId, rawParams, symbols);
      res.json(report);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Backtest execution failed.',
      });
    }
  });

  // --- Pre-Incubation 20-Case Automated Verification Suite ---
  app.get('/api/tests/run', async (_req: Request, res: Response) => {
    try {
      const results = await runAllPreIncubationTests();
      res.json({
        ranAt: new Date().toISOString(),
        total: results.length,
        passed: results.filter((r) => r.status === 'PASS').length,
        failed: results.filter((r) => r.status === 'FAIL').length,
        results,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Test suite error.' });
    }
  });

  // --- Bundled Docs & Gemini 4 Hydrogen Document Analyzer (.pdf, .docx, .xlsx, .pptx) ---
  app.get('/api/docs/bundled', (_req: Request, res: Response) => {
    res.json({ documents: BUNDLED_DOCUMENTS });
  });

  app.post('/api/docs/analyze', upload.single('file'), async (req: Request, res: Response) => {
    try {
      const question = typeof req.body?.question === 'string' ? req.body.question.slice(0, 800) : '';
      const bundledId = typeof req.body?.bundledId === 'string' ? req.body.bundledId.trim() : '';

      let buffer: Buffer;
      let fileName: string;
      let mimeType: string;

      if (req.file) {
        fileName = path.basename(req.file.originalname);
        const ext = path.extname(fileName).toLowerCase();
        const mappedMime = ALLOWED_DOCUMENT_MIMES[ext];
        if (!mappedMime) {
          res.status(400).json({
            error: 'Unsupported file type. Upload a PDF (.pdf), Word (.docx), Excel (.xlsx), or PowerPoint (.pptx) file.',
          });
          return;
        }
        buffer = req.file.buffer;
        mimeType = mappedMime;
      } else if (bundledId) {
        const doc = BUNDLED_DOCUMENTS.find((d) => d.id === bundledId);
        if (!doc) {
          res.status(400).json({ error: 'Invalid bundled document identifier.' });
          return;
        }
        const resolved = path.resolve(PUBLIC_ASSETS_DIR, doc.fileName);
        if (!resolved.startsWith(PUBLIC_ASSETS_DIR + path.sep) || !fs.existsSync(resolved)) {
          res.status(404).json({ error: 'Bundled guide file not found on server.' });
          return;
        }
        buffer = fs.readFileSync(resolved);
        fileName = doc.fileName;
        mimeType = 'application/pdf';
      } else {
        res.status(400).json({ error: 'Upload a .pdf, .docx, .xlsx, or .pptx file, or select a bundled PDF guide.' });
        return;
      }

      const analysis = await analyzeDocumentWithGemini({
        buffer,
        mimeType,
        fileName,
        question,
      });
      res.json(analysis);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Document analysis failed.';
      res.status(502).json({ error: msg });
    }
  });

  // --- AI Quantitative Research Agent (Prompts A / B / C / 4 / H via gemini-4-hydrogen) ---
  app.post('/api/ai/research', async (req: Request, res: Response) => {
    try {
      const validModes: QuantAgentMode[] = [
        'research',
        'extract_rules',
        'generate_code',
        'bias_audit',
        'weekly_review',
      ];
      const mode: QuantAgentMode = validModes.includes(req.body?.mode) ? req.body.mode : 'research';
      const marketEffect = typeof req.body?.marketEffect === 'string' ? req.body.marketEffect.slice(0, 160) : undefined;
      const userInput = typeof req.body?.userInput === 'string' ? req.body.userInput.slice(0, 4000) : undefined;
      const symbols = Array.isArray(req.body?.symbols)
        ? req.body.symbols.filter((s: unknown): s is string => typeof s === 'string').slice(0, 16)
        : undefined;

      let paperMetricsSummary: string | undefined;
      if (mode === 'weekly_review') {
        const ledger = loadPaperLedger();
        paperMetricsSummary = JSON.stringify({
          strategy: ledger.activeStrategyId,
          daysElapsed: ledger.incubationDaysElapsed,
          closedTrades: ledger.closedTradesCount,
          currentEquity: ledger.currentEquity,
          cumulativeReturnPct: ledger.cumulativeReturnPct,
          winRatePct: ledger.winRatePct,
          profitFactor: ledger.profitFactor,
          sharpeRatio: ledger.sharpeRatio,
          maxDrawdownPct: ledger.maxDrawdownPct,
          backtestBaselinePf: ledger.backtestBaselinePf,
          backtestBaselineMaxDdPct: ledger.backtestBaselineMaxDdPct,
          unhandledErrorsCount: ledger.unhandledErrorsCount,
          duplicateOrdersBlocked: ledger.duplicateOrdersBlocked,
        });
      }

      const result = await runQuantResearchAgent({
        mode,
        marketEffect,
        symbols,
        userInput,
        paperMetricsSummary,
      });
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI Research Agent request failed.';
      res.status(502).json({ error: msg });
    }
  });

  // Static / Vite middleware
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist', 'index.html'));
  if (isProd) {
    app.use('/assets', express.static(path.resolve(process.cwd(), 'public', 'assets')));
    app.use(express.static(path.resolve(process.cwd(), 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(process.cwd(), 'dist', 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`QuantForge server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
