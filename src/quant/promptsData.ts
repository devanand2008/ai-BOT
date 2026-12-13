export interface PromptTemplateItem {
  id: string;
  source: 'PDF 1' | 'PDF 2';
  stage: string;
  title: string;
  role: string;
  summary: string;
  promptText: string;
}

export const DOCUMENTED_MARKET_EFFECTS: {
  name: string;
  category: string;
  evidence: 'A' | 'B';
  hourAdaptation: string;
}[] = [
  { name: 'Time-Series Momentum', category: 'Momentum', evidence: 'A', hourAdaptation: 'Rolling 12–24H breakout with ATR volatility scaling' },
  { name: 'Cross-Sectional Momentum', category: 'Momentum', evidence: 'A', hourAdaptation: 'Rank liquid ETF/mega-cap leaders vs SPY trailing return' },
  { name: 'Short-Term Reversal', category: 'Mean Reversion', evidence: 'A', hourAdaptation: 'Oversold RSI pullback above 80-hour primary trend EMA' },
  { name: 'Medium-Term Trend Persistence', category: 'Trend', evidence: 'A', hourAdaptation: 'Dual-EMA structural filter confirming directional flow' },
  { name: 'Volatility Effects & Scaling', category: 'Volatility', evidence: 'A', hourAdaptation: 'Inverse-ATR sizing keeping dollar risk constant per trade' },
  { name: 'Volume & Price Interaction', category: 'Microstructure', evidence: 'A', hourAdaptation: 'Require volume >= 20-bar SMA on breakout close confirmation' },
  { name: 'Gap Behaviour', category: 'Intraday', evidence: 'A', hourAdaptation: 'Fade exhausted overnight gaps or ride post-news continuation' },
  { name: 'Intraday Seasonality', category: 'Intraday', evidence: 'A', hourAdaptation: 'Restrict entries to high-liquidity 10:30–14:30 ET core window' },
  { name: 'Overnight Returns', category: 'Intraday', evidence: 'A', hourAdaptation: 'Separate close-to-open drift from intraday execution edge' },
  { name: 'Opening Range Behaviour', category: 'Intraday', evidence: 'A', hourAdaptation: 'First-hour 9:30–10:30 ET range breakout with bracket exits' },
  { name: 'Relative Strength', category: 'Cross-Asset', evidence: 'A', hourAdaptation: 'Long leaders outperforming SPY by > 0.3% over lookback window' },
  { name: 'Post-Earnings Drift (PEAD)', category: 'Event', evidence: 'A', hourAdaptation: 'Trend continuation following earnings-day gap & volume surge' },
  { name: 'Breakout Persistence', category: 'Breakout', evidence: 'B', hourAdaptation: 'Donchian N-hour high break confirmed on closed bar' },
  { name: 'Moving-Average Effects', category: 'Trend', evidence: 'A', hourAdaptation: '50/200-hour trend alignment filtering choppy regimes' },
  { name: 'Regime Detection', category: 'Macro Filter', evidence: 'A', hourAdaptation: 'SPY 200-EMA & volatility regime gate halting longs in bear stress' },
  { name: 'Market Beta Regimes', category: 'Macro Filter', evidence: 'A', hourAdaptation: 'Modulate exposure across bull, sideways, and high-vol drawdowns' },
  { name: 'Sector Momentum', category: 'Cross-Asset', evidence: 'A', hourAdaptation: 'Rotate across XLK, XLF, XLE, SMH based on risk-adjusted return' },
  { name: 'Risk-Adjusted Momentum', category: 'Momentum', evidence: 'A', hourAdaptation: 'Normalize trailing return by realized ATR before ranking' },
];

export const PROMPT_LIBRARY: PromptTemplateItem[] = [
  {
    id: 'prompt-1-a',
    source: 'PDF 1',
    stage: 'Step 1 · Strategy Research',
    title: 'Prompt 1 / A: Master Quantitative Strategy Research Agent',
    role: 'Systematic Trader & Quant Researcher',
    summary:
      'Researches Google Scholar, SSRN, and Quantpedia across 20 documented market effects for 1-hour liquid US stocks & ETFs, grading evidence A–D.',
    promptText: `You are an elite systematic stock trader, quantitative researcher, Pine Script v5 & Python backtesting developer, StrategyFactory researcher, and professional strategy optimiser.

TARGET MARKET
Primary: Liquid US large-cap and mid-cap stocks plus major ETFs (SPY, QQQ, IWM, DIA, XLK, XLF, XLE, SMH).
Avoid: Penny stocks, illiquid securities, unrealistic fills, obscure irreproducible data, lookahead bias, survivorship bias, repainting, and overfitting.

PRIMARY TIMEFRAME
Discover strategies suitable for the 1-hour timeframe (optionally comparing 15m, 4H, and Daily).

RESEARCH MISSION
Search academic literature (Google Scholar, SSRN) and Quantpedia for documented market effects: time-series momentum, cross-sectional momentum, short-term reversal, volatility scaling, opening range behaviour, relative strength, breakout persistence, regime detection, and sector momentum.

SOURCE QUALITY
Label every idea: A) Academic evidence, B) Practitioner evidence, C) Anecdotal claims, D) Hypothesis.

DELIVERABLE
Ranked shortlist of 5–8 strategies with hypothesis, exact non-repainting OHLCV rules, ATR stop-loss & take-profit, 70/30 IS/OOS validation plan (0.05% slippage), and benchmarks: Profit Factor >= 1.4, Sharpe >= 1.2, Max Drawdown <= 15%, >= 150 trades.`,
  },
  {
    id: 'prompt-b',
    source: 'PDF 2',
    stage: 'Step 2 · Rule Extraction',
    title: 'Prompt B: Idea Extraction into Exact Testable 1H Rules',
    role: 'Quantitative Specification Architect',
    summary:
      'Converts a shortlisted academic concept into unambiguous closed-bar OHLCV rules, ATR stops, regime filters, and 0.5% risk sizing.',
    promptText: `Translate the chosen strategy idea into explicit, testable rules for 1-hour US stock bars (OHLCV only):
- Entry condition & trend requirement
- Confirmation & momentum requirement
- Stop loss (ATR-based exact formula) & Take profit (exact formula)
- Market regime filter (e.g., SPY above its 200-period EMA)
- Trading session (US regular hours, avoiding first/last 30 minutes unless required)
- Position sizing (risk 0.5% of equity per trade)
- Minimal parameters with sensible sensitivity ranges

Strict rule: signals are computed strictly on the CLOSE of bar N and filled at bar N+1 OPEN. Zero lookahead. Output numbered rules + pseudo-code.`,
  },
  {
    id: 'prompt-c-d',
    source: 'PDF 2',
    stage: 'Step 3 · Backtest & Robustness',
    title: 'Prompts C & D: Multi-Asset Backtest, Walk-Forward & Monte Carlo',
    role: 'Senior Quant Python Developer',
    summary:
      'Builds strategy.py and backtest.py with 70/30 split, 4-window walk-forward, parameter plateau heatmap, and 1,000-run Monte Carlo.',
    promptText: `Write strategy.py (pure closed-bar functions shifted by 1 bar) and backtest.py across AAPL, MSFT, NVDA, AMZN, META, GOOGL, TSLA, AMD, NFLX, AVGO, SPY, QQQ, IWM, SMH with 5 bps slippage per side.
Extend backtest.py with:
1. 70% In-Sample / 30% Out-of-Sample chronological split
2. 4-window rolling walk-forward validation
3. Parameter sensitivity heatmap (plateau vs single peak)
4. Per-symbol profitability table (% profitable symbols >= 70%)
5. 1,000-run Monte Carlo trade-order shuffle for drawdown percentiles
6. Final PASS/FAIL verdict against Part 6 gates (>= 150 trades, PF > 1.3 after costs, OOS PF > 1.1, Max DD <= 15%).`,
  },
  {
    id: 'prompt-2-e',
    source: 'PDF 1',
    stage: 'Step 4 · Automated Execution Bot',
    title: 'Prompt 2 / E: Alpaca Paper Bot (bot.py) with Bracket Orders & Kill-Switch',
    role: 'Algorithmic Trading Engineer',
    summary:
      'Production-grade Python bot using alpaca-py paper=True, hourly clock loop, ATR sizing, native bracket orders, SQLite idempotency, and STOP kill-switch.',
    promptText: `Build a production-grade Python trading bot for Alpaca PAPER trading (alpaca-py, refuse to start unless ALPACA_PAPER=true).
Requirements:
- Files: config.yaml, data.py, strategy.py, risk.py, broker.py, db.py, bot.py
- Run once per closed 1-hour bar during US regular hours via client.get_clock()
- ATR position sizing (0.5%–1.0% equity risk, capped at 25% per asset)
- Native Alpaca Bracket Orders (OrderClass.BRACKET) with SL and TP
- Risk Gate: max 5 open positions, max 1 per symbol, daily loss limit (2%–3%), max drawdown kill-switch (10%), file-based STOP kill-switch, stale data refusal (>2h)
- Idempotency: unique signal_id (symbol + bar_time + strategy) in SQLite (trading_bot.db)
- Resilience: exponential backoff retry (max 3) for HTTP 429 & transient errors.`,
  },
  {
    id: 'prompt-3-f',
    source: 'PDF 1',
    stage: 'Step 5 · Live Monitoring Dashboard',
    title: 'Prompt 3 / F: Dark-Mode Performance Dashboard & Kill-Switch UI',
    role: 'Full-Stack Fintech Developer',
    summary:
      'Dark-mode monitoring interface reading SQLite + Alpaca Paper API with KPI bar, equity/drawdown vs SPY, open positions, incubation tracker, and two-step Kill-Switch.',
    promptText: `Build a dark-mode monitoring dashboard (dashboard.py) connected to Alpaca Paper API and trading_bot.db SQLite:
1. Top KPI Bar: Current Equity, Available Cash, Today's P&L, Cumulative Return %, Win Rate %, Profit Factor, Sharpe Ratio, Current Drawdown %
2. Equity Curve & Drawdown Chart vs SPY buy-and-hold benchmark
3. Live Open Positions Table with active SL/TP levels
4. Incubation Readiness Tracker (30–90 days, 50+ trades, Backtest vs Paper variance gates)
5. Trade History & Signal Log Viewer with filters and CSV export
6. Two-step confirmation Emergency Kill-Switch (Flatten All & Pause Bot) + Resume Bot toggle.`,
  },
  {
    id: 'prompt-4-g-h',
    source: 'PDF 2',
    stage: 'Step 6 · Bias Audit, Pytest & Weekly Review',
    title: 'Prompts 4, G & H: Risk Auditor, 20-Test Suite & Weekly Incubation Review',
    role: 'Independent Quantitative Risk Auditor',
    summary:
      'Audits lookahead/repainting, generates 20 mocked pytest cases, and evaluates weekly paper incubation CSV against backtest baselines.',
    promptText: `Act as an independent quantitative risk auditor.
1. Lookahead & Repainting Audit: verify zero future bar leakage across indicators and resamples.
2. Friction Stress Test: re-run at 1x (0.05%), 2x (0.10%), and 3x (0.15%) slippage.
3. Regime Breakdown: Bull, Bear, and Sideways/High-Volatility Profit Factor & Drawdown.
4. Weekly Incubation Gate Review: compare realized paper trades (>= 50 trades, PF > 1.1, DD <= 1.5x backtest, zero missed/duplicate orders) and recommend Continue, Extend, or Retire — never curve-fit mid-incubation.`,
  },
];
