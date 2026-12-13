import { OHLCVBar, PaperPosition, StrategyId } from './types';

export interface PositionSizingInput {
  equity: number;
  riskPct: number; // e.g. 0.5 for 0.5% or 1.0 for 1.0%
  entryPrice: number;
  stopLossPrice: number;
  maxAllocationPct?: number; // default 25% of equity cap per asset
  availableCash?: number;
}

export interface PositionSizingResult {
  shares: number;
  riskDollars: number;
  notionalValue: number;
  cappedByAllocation: boolean;
}

/**
 * Fixed-fractional ATR position sizing rounded down to whole shares,
 * capped by max asset allocation % and available buying power.
 */
export function calculatePositionSize(input: PositionSizingInput): PositionSizingResult {
  const {
    equity,
    riskPct,
    entryPrice,
    stopLossPrice,
    maxAllocationPct = 25,
    availableCash = equity,
  } = input;

  const stopDistance = Math.abs(entryPrice - stopLossPrice);
  if (equity <= 0 || riskPct <= 0 || entryPrice <= 0 || stopDistance <= 1e-6) {
    return { shares: 0, riskDollars: 0, notionalValue: 0, cappedByAllocation: false };
  }

  const targetRiskDollars = equity * (riskPct / 100);
  const rawShares = Math.floor(targetRiskDollars / stopDistance);

  const maxNotional = Math.min(equity * (maxAllocationPct / 100), Math.max(0, availableCash));
  const maxSharesByCap = Math.floor(maxNotional / entryPrice);

  const finalShares = Math.max(0, Math.min(rawShares, maxSharesByCap));
  return {
    shares: finalShares,
    riskDollars: Number((finalShares * stopDistance).toFixed(2)),
    notionalValue: Number((finalShares * entryPrice).toFixed(2)),
    cappedByAllocation: rawShares > maxSharesByCap,
  };
}

export interface BracketPrices {
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  riskRewardRatio: number;
}

/**
 * Compute native Alpaca Bracket Order Stop-Loss & Take-Profit levels from ATR.
 */
export function buildBracketPrices(
  entryPrice: number,
  atr: number,
  slMult: number,
  tpMult: number
): BracketPrices {
  const safeAtr = Math.max(atr, entryPrice * 0.002);
  const stopLoss = Number(Math.max(0.01, entryPrice - safeAtr * slMult).toFixed(2));
  const takeProfit = Number((entryPrice + safeAtr * tpMult).toFixed(2));
  const risk = Math.max(0.01, entryPrice - stopLoss);
  const reward = Math.max(0.01, takeProfit - entryPrice);
  return {
    entryPrice: Number(entryPrice.toFixed(2)),
    stopLoss,
    takeProfit,
    riskRewardRatio: Number((reward / risk).toFixed(2)),
  };
}

export function buildSignalIdempotencyKey(
  symbol: string,
  barIsoTime: string,
  strategyId: StrategyId
): string {
  return `${symbol.toUpperCase()}|${barIsoTime}|${strategyId}`;
}

/**
 * Checks whether a UTC timestamp falls inside US regular equity market hours
 * (Monday-Friday, 9:30 AM - 4:00 PM America/New_York, DST-aware via Intl).
 */
export function isUsRegularMarketOpen(date: Date): boolean {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? '';
  if (weekday === 'Sat' || weekday === 'Sun') return false;

  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const totalMinutes = hour * 60 + minute;

  // Regular market hours: 09:30 (570) to 16:00 (960) ET
  return totalMinutes >= 570 && totalMinutes <= 960;
}

export interface RiskGateInput {
  paperOnlyEnv: boolean;
  explicitLiveOverride?: boolean;
  killSwitchActive: boolean;
  stopFilePresent?: boolean;
  marketOpen: boolean;
  latestBarTimestampMs: number;
  nowMs: number;
  staleBarThresholdMinutes?: number;
  equity: number;
  dayStartEquity: number;
  peakEquity: number;
  maxDailyLossPct?: number;
  maxDrawdownPct?: number;
  maxOpenPositions?: number;
  openPositions: readonly PaperPosition[];
  symbol: string;
  signalKey: string;
  processedSignalKeys: readonly string[];
}

export interface RiskGateDecision {
  allowed: boolean;
  triggerKillSwitch: boolean;
  code:
    | 'ALLOWED'
    | 'PAPER_ONLY_VIOLATION'
    | 'KILL_SWITCH_ACTIVE'
    | 'STOP_FILE_DETECTED'
    | 'MARKET_CLOSED'
    | 'STALE_DATA'
    | 'DAILY_LOSS_LIMIT'
    | 'MAX_DRAWDOWN_BREACH'
    | 'DUPLICATE_SIGNAL'
    | 'SYMBOL_POSITION_OPEN'
    | 'MAX_POSITIONS_REACHED';
  reason: string;
}

export function evaluateRiskGate(input: RiskGateInput): RiskGateDecision {
  const {
    paperOnlyEnv,
    explicitLiveOverride = false,
    killSwitchActive,
    stopFilePresent = false,
    marketOpen,
    latestBarTimestampMs,
    nowMs,
    staleBarThresholdMinutes = 120,
    equity,
    dayStartEquity,
    peakEquity,
    maxDailyLossPct = 2.0,
    maxDrawdownPct = 10.0,
    maxOpenPositions = 5,
    openPositions,
    symbol,
    signalKey,
    processedSignalKeys,
  } = input;

  if (!paperOnlyEnv && !explicitLiveOverride) {
    return {
      allowed: false,
      triggerKillSwitch: false,
      code: 'PAPER_ONLY_VIOLATION',
      reason: 'ALPACA_PAPER=false without explicit override flag; bot refuses live execution.',
    };
  }

  if (killSwitchActive) {
    return {
      allowed: false,
      triggerKillSwitch: false,
      code: 'KILL_SWITCH_ACTIVE',
      reason: 'KILL_SWITCH_ACTIVE flag is set; all new entries are blocked.',
    };
  }

  if (stopFilePresent) {
    return {
      allowed: false,
      triggerKillSwitch: true,
      code: 'STOP_FILE_DETECTED',
      reason: 'Emergency STOP file detected; halting execution and flattening orders.',
    };
  }

  const dailyLossPct = dayStartEquity > 0 ? ((equity - dayStartEquity) / dayStartEquity) * 100 : 0;
  if (dailyLossPct <= -maxDailyLossPct) {
    return {
      allowed: false,
      triggerKillSwitch: true,
      code: 'DAILY_LOSS_LIMIT',
      reason: `Daily loss limit breached (${dailyLossPct.toFixed(2)}% <= -${maxDailyLossPct}%).`,
    };
  }

  const ddPct = peakEquity > 0 ? ((equity - peakEquity) / peakEquity) * 100 : 0;
  if (ddPct <= -maxDrawdownPct) {
    return {
      allowed: false,
      triggerKillSwitch: true,
      code: 'MAX_DRAWDOWN_BREACH',
      reason: `Max drawdown cap breached (${ddPct.toFixed(2)}% <= -${maxDrawdownPct}%).`,
    };
  }

  if (!marketOpen) {
    return {
      allowed: false,
      triggerKillSwitch: false,
      code: 'MARKET_CLOSED',
      reason: 'US equity market is currently closed; skipping order submission.',
    };
  }

  const ageMinutes = (nowMs - latestBarTimestampMs) / 60000;
  if (ageMinutes > staleBarThresholdMinutes) {
    return {
      allowed: false,
      triggerKillSwitch: false,
      code: 'STALE_DATA',
      reason: `Latest closed 1H bar is ${Math.round(ageMinutes)} minutes old (> ${staleBarThresholdMinutes}m threshold).`,
    };
  }

  if (processedSignalKeys.includes(signalKey)) {
    return {
      allowed: false,
      triggerKillSwitch: false,
      code: 'DUPLICATE_SIGNAL',
      reason: `Idempotency guard rejected duplicate signal ${signalKey}.`,
    };
  }

  if (openPositions.some((p) => p.symbol === symbol)) {
    return {
      allowed: false,
      triggerKillSwitch: false,
      code: 'SYMBOL_POSITION_OPEN',
      reason: `Maximum 1 open position per symbol already active for ${symbol}.`,
    };
  }

  if (openPositions.length >= maxOpenPositions) {
    return {
      allowed: false,
      triggerKillSwitch: false,
      code: 'MAX_POSITIONS_REACHED',
      reason: `Portfolio open position limit reached (${openPositions.length}/${maxOpenPositions}).`,
    };
  }

  return {
    allowed: true,
    triggerKillSwitch: false,
    code: 'ALLOWED',
    reason: 'All pre-trade risk, session, idempotency, and paper-only checks passed.',
  };
}

/**
 * Exponential backoff retry helper for API resilience (HTTP 429 / 5xx / timeout).
 */
export async function executeWithRetry<T>(
  fn: (attempt: number) => Promise<T>,
  maxRetries = 3,
  baseDelayMs = 10
): Promise<{ result: T; attempts: number }> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const result = await fn(attempt);
      return { result, attempts: attempt };
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && baseDelayMs > 0) {
        const waitMs = baseDelayMs * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
    }
  }
  throw lastError;
}

/**
 * Verifies zero lookahead / zero repainting by running a signal generator on full bars
 * vs bars truncated at a historical cutoff index.
 */
export function verifyNoLookahead(
  bars: readonly OHLCVBar[],
  signalFn: (series: readonly OHLCVBar[]) => number[],
  cutoffIndex: number
): boolean {
  if (cutoffIndex <= 0 || cutoffIndex >= bars.length) return true;
  const fullSignals = signalFn(bars);
  const truncatedSignals = signalFn(bars.slice(0, cutoffIndex + 1));
  for (let i = 0; i <= cutoffIndex; i++) {
    if (fullSignals[i] !== truncatedSignals[i]) {
      return false;
    }
  }
  return true;
}
