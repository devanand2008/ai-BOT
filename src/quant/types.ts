export interface OHLCVBar {
  timestamp: number; // Unix ms
  isoTime: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  sessionHour: number; // 9..15 ET regular session hour
}

export type StrategyId =
  | 'tsmom-atr-breakout'
  | 'opening-range-drift'
  | 'rsi-mean-reversion'
  | 'sector-rel-strength';

export interface StrategyParameters {
  lookbackPeriod: number;
  trendEmaPeriod: number;
  atrPeriod: number;
  atrSlMult: number;
  atrTpMult: number;
  riskPerTradePct: number; // e.g., 0.5 or 1.0
  slippageBps: number; // e.g., 5 bps = 0.05%
  commissionPerShare: number; // e.g., 0.005
  useSpyRegimeFilter: boolean;
}

export interface StrategyPreset {
  id: StrategyId;
  name: string;
  shortName: string;
  marketEffect: string;
  sourceQuality: 'A' | 'B';
  citation: string;
  hypothesis: string;
  rulesSummary: string[];
  defaultParams: StrategyParameters;
}

export interface SimulatedTrade {
  id: string;
  symbol: string;
  strategyId: StrategyId;
  side: 'LONG';
  entryTime: string;
  exitTime: string;
  entryPrice: number;
  exitPrice: number;
  stopLoss: number;
  takeProfit: number;
  qty: number;
  grossPnl: number;
  feesAndSlippage: number;
  netPnl: number;
  returnPct: number;
  exitReason: 'TAKE_PROFIT' | 'STOP_LOSS' | 'SIGNAL_EXIT' | 'END_OF_DATA';
  holdHours: number;
  regime: 'BULL' | 'BEAR' | 'SIDEWAYS';
  split: 'IN_SAMPLE' | 'OUT_OF_SAMPLE';
}

export interface EquityPoint {
  index: number;
  date: string;
  equity: number;
  drawdownPct: number;
  spyBenchmark: number;
}

export interface SymbolPerformance {
  symbol: string;
  trades: number;
  winRatePct: number;
  profitFactor: number;
  netPnl: number;
  maxDrawdownPct: number;
  sharpeRatio: number;
  profitable: boolean;
}

export interface WalkForwardWindow {
  window: number;
  trainRange: string;
  testRange: string;
  inSamplePf: number;
  outOfSamplePf: number;
  oosTrades: number;
  oosReturnPct: number;
  passed: boolean;
}

export interface SensitivityCell {
  lookback: number;
  atrSlMult: number;
  profitFactor: number;
  sharpeRatio: number;
  maxDrawdownPct: number;
}

export interface SlippageStressPoint {
  label: string;
  slippageBps: number;
  profitFactor: number;
  sharpeRatio: number;
  netReturnPct: number;
  maxDrawdownPct: number;
  profitable: boolean;
}

export interface RegimePerformance {
  regime: 'BULL' | 'BEAR' | 'SIDEWAYS';
  trades: number;
  winRatePct: number;
  profitFactor: number;
  netPnl: number;
  maxDrawdownPct: number;
}

export interface MonteCarloSummary {
  runs: number;
  p5MaxDrawdownPct: number;
  medianMaxDrawdownPct: number;
  p95MaxDrawdownPct: number;
  p99MaxDrawdownPct: number;
  medianReturnPct: number;
  probabilityOfProfitPct: number;
}

export interface GateCheckResult {
  id: string;
  label: string;
  requirement: string;
  actual: string;
  passed: boolean;
}

export interface BacktestReport {
  strategyId: StrategyId;
  strategyName: string;
  symbols: string[];
  params: StrategyParameters;
  initialCapital: number;
  finalEquity: number;
  totalReturnPct: number;
  totalTrades: number;
  winRatePct: number;
  profitFactor: number;
  sharpeRatio: number;
  expectancyDollars: number;
  maxDrawdownPct: number;
  longestLosingStreak: number;
  avgHoldHours: number;
  inSample: {
    trades: number;
    profitFactor: number;
    sharpeRatio: number;
    winRatePct: number;
    returnPct: number;
    maxDrawdownPct: number;
  };
  outOfSample: {
    trades: number;
    profitFactor: number;
    sharpeRatio: number;
    winRatePct: number;
    returnPct: number;
    maxDrawdownPct: number;
  };
  profitableSymbolPct: number;
  symbolResults: SymbolPerformance[];
  equityCurve: EquityPoint[];
  walkForward: WalkForwardWindow[];
  sensitivityGrid: SensitivityCell[];
  sensitivityVerdict: 'PLATEAU' | 'FRAGILE_PEAK';
  slippageStress: SlippageStressPoint[];
  regimeBreakdown: RegimePerformance[];
  monteCarlo: MonteCarloSummary;
  gates: GateCheckResult[];
  overallVerdict: 'PASS' | 'REJECT';
  trades: SimulatedTrade[];
}

export interface PaperPosition {
  id: string;
  symbol: string;
  strategyId: StrategyId;
  side: 'LONG';
  qty: number;
  entryPrice: number;
  currentPrice: number;
  stopLoss: number;
  takeProfit: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  openedAt: string;
  bracketOrderId: string;
}

export interface PaperTradeRecord {
  id: string;
  signalId: string;
  symbol: string;
  strategyId: StrategyId;
  side: 'LONG';
  qty: number;
  entryPrice: number;
  exitPrice: number;
  stopLoss: number;
  takeProfit: number;
  slippageDollars: number;
  netPnl: number;
  returnPct: number;
  exitReason: 'TAKE_PROFIT' | 'STOP_LOSS' | 'KILL_SWITCH' | 'MANUAL_CLOSE' | 'SIGNAL_EXIT';
  openedAt: string;
  closedAt: string;
}

export interface PaperSignalLog {
  id: string;
  signalKey: string;
  timestamp: string;
  symbol: string;
  strategyId: StrategyId;
  action: 'BUY' | 'HOLD' | 'SKIP' | 'EXIT';
  price: number;
  atr: number;
  status: 'EXECUTED' | 'SKIPPED' | 'BLOCKED' | 'LOGGED';
  reason: string;
}

export interface BotEventLog {
  id: string;
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL';
  category: 'CYCLE' | 'ORDER' | 'RISK' | 'KILL_SWITCH' | 'RECONCILE' | 'API';
  message: string;
}

export interface PaperLedgerState {
  environment: 'PAPER_SANDBOX';
  brokerMode: 'LOCAL_PAPER_ENGINE' | 'ALPACA_PAPER_CONNECTED';
  initialCapital: number;
  currentEquity: number;
  availableCash: number;
  peakEquity: number;
  dayStartEquity: number;
  todayPnl: number;
  todayPnlPct: number;
  cumulativeReturnPct: number;
  currentDrawdownPct: number;
  maxDrawdownPct: number;
  winRatePct: number;
  profitFactor: number;
  sharpeRatio: number;
  expectancyDollars: number;
  closedTradesCount: number;
  incubationDaysElapsed: number;
  incubationTargetDays: number;
  incubationTargetTrades: number;
  backtestBaselinePf: number;
  backtestBaselineMaxDdPct: number;
  backtestBaselineWinRatePct: number;
  activeStrategyId: StrategyId;
  botStatus: 'RUNNING' | 'PAUSED' | 'KILL_SWITCH_ACTIVE';
  killSwitchActive: boolean;
  killSwitchReason: string | null;
  lastHeartbeat: string;
  processedSignalKeys: string[];
  openPositions: PaperPosition[];
  trades: PaperTradeRecord[];
  signals: PaperSignalLog[];
  events: BotEventLog[];
  equitySnapshots: EquityPoint[];
  unhandledErrorsCount: number;
  duplicateOrdersBlocked: number;
}

export interface PreIncubationTestResult {
  id: string;
  pdfRef: string;
  category: string;
  name: string;
  howTested: string;
  expectedCriteria: string;
  actualOutput: string;
  status: 'PASS' | 'FAIL';
  durationMs: number;
}
