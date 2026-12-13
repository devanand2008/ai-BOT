import { GoogleGenAI, Type } from '@google/genai';

const MODEL_ID = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add a valid key in Settings > Secrets to run AI analysis.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export const ALLOWED_DOCUMENT_MIMES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

export interface DocumentAnalysisResult {
  fileName: string;
  mimeType: string;
  documentTitle: string;
  executiveSummary: string;
  keyTakeaways: string[];
  extractedMetrics: {
    label: string;
    value: string;
    context: string;
  }[];
  actionableRules: string[];
  directAnswer: string;
  referencedSections: string[];
}

/**
 * Analyzes uploaded PDF, DOCX, XLSX, or PPTX documents strictly server-side
 * using gemini-4-hydrogen with inlineData (or Files API for files > 15MB).
 */
export async function analyzeDocumentWithGemini(params: {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
  question?: string;
}): Promise<DocumentAnalysisResult> {
  const ai = getGeminiClient();
  const { buffer, mimeType, fileName, question } = params;

  const userPrompt = question?.trim()
    ? `Analyze the attached document "${fileName}" thoroughly and answer this specific user question grounded strictly in the document content: "${question.trim()}". Also provide a concise executive summary, key takeaways, extracted quantitative metrics/thresholds/tables, actionable rules or checklist steps, and exact sections/pages referenced.`
    : `Analyze the attached document "${fileName}" thoroughly. Provide an executive summary, 5 to 8 concrete key takeaways, all key quantitative metrics/benchmarks/parameters/tables found in the document, actionable trading or implementation rules/checklist items, a concise synthesis of the primary workflow, and exact sections/pages referenced.`;

  let contentsPart: unknown;
  let uploadedFileName: string | null = null;

  // Use inlineData for standard documents <= 15 MB, or Files API for larger files
  if (buffer.byteLength <= 15 * 1024 * 1024) {
    contentsPart = {
      inlineData: {
        mimeType,
        data: buffer.toString('base64'),
      },
    };
  } else {
    const blob = new Blob([new Uint8Array(buffer)], { type: mimeType });
    const uploaded = await ai.files.upload({
      file: blob,
      config: { mimeType, displayName: fileName },
    });
    uploadedFileName = uploaded.name ?? null;
    contentsPart = {
      fileData: {
        fileUri: uploaded.uri,
        mimeType: uploaded.mimeType ?? mimeType,
      },
    };
  }

  try {
    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: {
        parts: [
          contentsPart as { inlineData: { mimeType: string; data: string } },
          { text: userPrompt },
        ],
      },
      config: {
        systemInstruction:
          'You are an institutional quantitative research analyst and document intelligence engine. Extract exact facts, thresholds, formulas, tables, and rules grounded strictly in the provided document. Never hallucinate numbers that are not in the file.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            documentTitle: { type: Type.STRING },
            executiveSummary: { type: Type.STRING },
            keyTakeaways: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            extractedMetrics: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  value: { type: Type.STRING },
                  context: { type: Type.STRING },
                },
                required: ['label', 'value', 'context'],
              },
            },
            actionableRules: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            directAnswer: { type: Type.STRING },
            referencedSections: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            'documentTitle',
            'executiveSummary',
            'keyTakeaways',
            'extractedMetrics',
            'actionableRules',
            'directAnswer',
            'referencedSections',
          ],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    const parsed = JSON.parse(rawText) as Omit<DocumentAnalysisResult, 'fileName' | 'mimeType'>;
    return {
      fileName,
      mimeType,
      ...parsed,
    };
  } finally {
    if (uploadedFileName) {
      await ai.files.delete({ name: uploadedFileName }).catch(() => {});
    }
  }
}

export type QuantAgentMode =
  | 'research'
  | 'extract_rules'
  | 'generate_code'
  | 'bias_audit'
  | 'weekly_review';

export interface QuantAgentResponse {
  mode: QuantAgentMode;
  headline: string;
  verdictBadge: string;
  summary: string;
  sections: {
    heading: string;
    bullets: string[];
  }[];
  codeSnippet?: string;
  codeLanguage?: string;
}

/**
 * Runs the 5 specialized quantitative trading AI workflows (Prompts A/B/C/4/H)
 * server-side via gemini-4-hydrogen.
 */
export async function runQuantResearchAgent(params: {
  mode: QuantAgentMode;
  marketEffect?: string;
  symbols?: string[];
  userInput?: string;
  paperMetricsSummary?: string;
}): Promise<QuantAgentResponse> {
  const ai = getGeminiClient();
  const { mode, marketEffect, symbols, userInput, paperMetricsSummary } = params;
  const universe = (symbols && symbols.length > 0 ? symbols : ['SPY', 'QQQ', 'XLK', 'SMH', 'AAPL', 'MSFT', 'NVDA']).join(', ');

  let prompt = '';
  if (mode === 'research') {
    prompt = `Run Prompt A / Prompt 1 (Quantitative Strategy Research Agent) for the 1-hour US equity & ETF universe (${universe}). Focus on the documented market effect: "${marketEffect || 'Time-Series Momentum & Volatility Scaling'}". Additional researcher focus: "${userInput || 'Prioritize Source Quality A academic effects adaptable to pure OHLCV bars with low parameter count.'}". Return 3 concrete ranked strategy candidates with economic hypothesis, Evidence Grade (A/B/C/D), exact 1-hour adaptation logic, and main failure risks.`;
  } else if (mode === 'extract_rules') {
    prompt = `Run Prompt B (Rule Extraction for 1H US Stocks/ETFs: ${universe}). Strategy concept to formalize: "${userInput || marketEffect || 'Volatility-Scaled Time-Series Momentum Breakout'}". Produce exact, zero-ambiguity, non-repainting OHLCV rules where signals compute on bar N close and fill at bar N+1 open, including Entry, Trend Filter, Confirmation, ATR Stop-Loss formula, ATR Take-Profit formula, SPY 200-EMA regime filter, session hours, and 0.5% risk position sizing.`;
  } else if (mode === 'generate_code') {
    prompt = `Run Prompt C / E (Code Generator) for 1H US equities (${universe}). Target strategy or module request: "${userInput || marketEffect || '1H TSMOM ATR Breakout strategy.py and Pine Script v5 / alpaca-py bracket order snippet'}". Provide clean, strictly non-repainting Python (pandas/alpaca-py) or Pine Script v5 production code in codeSnippet, plus key implementation notes and validation checklist.`;
  } else if (mode === 'bias_audit') {
    prompt = `Run Prompt 4 (Independent Quantitative Risk & Bias Auditor). Audit the following strategy rules or code before paper incubation:\n\n${userInput || '1H Donchian breakout on SPY/QQQ/XLK/SMH with close > priorHigh[1], ATR(14) 1.8x SL and 3.6x TP, SPY > EMA(200) filter, filled on next bar open with 5 bps slippage.'}\n\nInspect: (1) Lookahead & repainting risks, (2) Parameter sensitivity / overfitting risk, (3) Slippage & commission vulnerability, (4) Market regime exposure, and (5) Final PASS or REJECT verdict with exact fixes.`;
  } else {
    prompt = `Run Prompt H (Weekly Paper-Incubation Review). Evaluate these live paper-trading incubation metrics against the Part 7 graduation gates (>= 50 trades, Profit Factor > 1.1 after realized slippage, Max DD <= 1.5x backtest DD, zero unhandled crashes):\n\n${paperMetricsSummary || userInput || 'No metrics provided'}\n\nGive an honest institutional recommendation: CONTINUE, EXTEND, or RETIRE. Never recommend curve-fitting parameters mid-incubation.`;
  }

  const response = await ai.models.generateContent({
    model: MODEL_ID,
    contents: prompt,
    config: {
      systemInstruction:
        'You are an elite systematic stock trader, quantitative researcher, Python/Pine Script v5 engineer, and independent risk auditor. Be rigorous, concise, honest about failure modes, and never fabricate backtest results.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          verdictBadge: { type: Type.STRING },
          summary: { type: Type.STRING },
          sections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                heading: { type: Type.STRING },
                bullets: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['heading', 'bullets'],
            },
          },
          codeSnippet: { type: Type.STRING },
          codeLanguage: { type: Type.STRING },
        },
        required: ['headline', 'verdictBadge', 'summary', 'sections'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<QuantAgentResponse, 'mode'>;
  return {
    mode,
    ...parsed,
  };
}
