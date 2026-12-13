import test from 'node:test';
import assert from 'node:assert/strict';
import { computeATR, computeEMA, computeRSI, computeSMA } from './indicators';
import {
  buildBracketPrices,
  buildSignalIdempotencyKey,
  calculatePositionSize,
  evaluateRiskGate,
  executeWithRetry,
  isUsRegularMarketOpen,
  verifyNoLookahead,
} from './riskEngine';
import {
  generateStrategySignals,
  getHistoricalHourlyBars,
  runFullBacktestValidation,
  STRATEGY_PRESETS,
} from './backtester';
import { runAllPreIncubationTests } from './testSuiteRunner';

test('SMA, EMA, RSI, and ATR compute exact causal values', () => {
  const sma = computeSMA([10, 20, 30, 40, 50], 3);
  assert.deepEqual(sma, [null, null, 20, 30, 40]);

  const ema = computeEMA([10, 11, 12, 13, 14], 3);
  assert.equal(ema[0], null);
  assert.equal(ema[1], null);
  assert.equal(ema[2], 11);
  assert.equal(ema[3], 12);
  assert.equal(ema[4], 13);

  const rising = Array.from({ length: 20 }, (_, i) => 100 + i * 2);
  const rsi = computeRSI(rising, 14);
  assert.equal(rsi[19], 100);

  const bars = getHistoricalHourlyBars('SPY', 50);
  const atr = computeATR(bars, 14);
  assert.equal(atr[13], null);
  assert.ok(atr[14] !== null && atr[14]! > 0);
});

test('Zero lookahead & non-repainting across all 4 strategy presets', () => {
  const spy = getHistoricalHourlyBars('SPY', 400);
  const qqq = getHistoricalHourlyBars('QQQ', 400);
  for (const preset of STRATEGY_PRESETS) {
    const ok = verifyNoLookahead(
      qqq,
      (series) => generateStrategySignals(series, spy.slice(0, series.length), preset.id, preset.defaultParams),
      260
    );
    assert.equal(ok, true, `Lookahead detected in ${preset.id}`);
  }
});

test('ATR fixed-fractional position sizing rounds down and enforces 25% allocation cap', () => {
  const res = calculatePositionSize({
    equity: 100_000,
    riskPct: 0.5,
    entryPrice: 100,
    stopLossPrice: 95,
  });
  assert.equal(res.shares, 100);
  assert.equal(res.cappedByAllocation, false);

  const tightStop = calculatePositionSize({
    equity: 100_000,
    riskPct: 1.0,
    entryPrice: 100,
    stopLossPrice: 99.9,
    maxAllocationPct: 25,
  });
  assert.equal(tightStop.shares, 250);
  assert.equal(tightStop.cappedByAllocation, true);
});

test('Bracket order builder attaches valid SL and TP legs', () => {
  const br = buildBracketPrices(500, 2.5, 2.0, 4.0);
  assert.equal(br.stopLoss, 495);
  assert.equal(br.takeProfit, 510);
  assert.equal(br.riskRewardRatio, 2);
});

test('Risk gate enforces paper-only guard, idempotency, market hours, stale data, and kill-switch', () => {
  const now = Date.now();
  const base = {
    paperOnlyEnv: true,
    killSwitchActive: false,
    marketOpen: true,
    latestBarTimestampMs: now - 10 * 60_000,
    nowMs: now,
    equity: 100_000,
    dayStartEquity: 100_000,
    peakEquity: 100_000,
    openPositions: [],
    symbol: 'SPY',
    signalKey: buildSignalIdempotencyKey('SPY', '2026-12-10T15:30:00Z', 'tsmom-atr-breakout'),
    processedSignalKeys: [] as string[],
  };

  assert.equal(evaluateRiskGate(base).allowed, true);
  assert.equal(evaluateRiskGate({ ...base, paperOnlyEnv: false }).code, 'PAPER_ONLY_VIOLATION');
  assert.equal(evaluateRiskGate({ ...base, killSwitchActive: true }).code, 'KILL_SWITCH_ACTIVE');
  assert.equal(evaluateRiskGate({ ...base, marketOpen: false }).code, 'MARKET_CLOSED');
  assert.equal(
    evaluateRiskGate({ ...base, latestBarTimestampMs: now - 180 * 60_000 }).code,
    'STALE_DATA'
  );
  assert.equal(
    evaluateRiskGate({ ...base, processedSignalKeys: [base.signalKey] }).code,
    'DUPLICATE_SIGNAL'
  );
  const dailyLoss = evaluateRiskGate({ ...base, equity: 97_500 });
  assert.equal(dailyLoss.code, 'DAILY_LOSS_LIMIT');
  assert.equal(dailyLoss.triggerKillSwitch, true);
});

test('US regular market hours check handles weekends and EDT/EST DST shift', () => {
  assert.equal(isUsRegularMarketOpen(new Date('2026-12-13T15:00:00.000Z')), false); // Sunday
  assert.equal(isUsRegularMarketOpen(new Date('2026-07-15T14:00:00.000Z')), true); // July 10:00 AM EDT
  assert.equal(isUsRegularMarketOpen(new Date('2026-01-14T14:00:00.000Z')), false); // Jan 9:00 AM EST
});

test('Exponential backoff retries transient failures and recovers', async () => {
  let count = 0;
  const { result, attempts } = await executeWithRetry(async () => {
    count++;
    if (count < 3) throw new Error('HTTP 429');
    return 'OK';
  }, 3, 1);
  assert.equal(result, 'OK');
  assert.equal(attempts, 3);
});

test('Full multi-asset backtest produces IS/OOS, walk-forward, sensitivity grid, and Monte Carlo metrics', () => {
  const report = runFullBacktestValidation('tsmom-atr-breakout');
  assert.ok(report.totalTrades > 50);
  assert.ok(report.equityCurve.length > 50);
  assert.equal(report.walkForward.length, 4);
  assert.equal(report.sensitivityGrid.length, 25);
  assert.equal(report.slippageStress.length, 4);
  assert.equal(report.monteCarlo.runs, 1000);
  assert.equal(report.gates.length, 7);
});

test('All 20 pre-incubation automated tests execute and pass', async () => {
  const suite = await runAllPreIncubationTests();
  assert.equal(suite.length, 20);
  const failed = suite.filter((t) => t.status === 'FAIL');
  assert.equal(
    failed.length,
    0,
    `Failed pre-incubation tests: ${failed.map((f) => `${f.id}:${f.actualOutput}`).join('; ')}`
  );
});
