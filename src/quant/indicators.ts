import { OHLCVBar } from './types';

/**
 * Strictly causal Simple Moving Average.
 * Index i depends ONLY on values[0..i]. Never peeks forward.
 */
export function computeSMA(values: readonly number[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length === 0) return result;

  let runningSum = 0;
  for (let i = 0; i < values.length; i++) {
    runningSum += values[i];
    if (i >= period) {
      runningSum -= values[i - period];
    }
    if (i >= period - 1) {
      result[i] = runningSum / period;
    }
  }
  return result;
}

/**
 * Strictly causal Exponential Moving Average seeded with initial SMA.
 */
export function computeEMA(values: readonly number[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return result;

  const multiplier = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += values[i];
  }
  let prevEma = sum / period;
  result[period - 1] = prevEma;

  for (let i = period; i < values.length; i++) {
    prevEma = (values[i] - prevEma) * multiplier + prevEma;
    result[i] = prevEma;
  }
  return result;
}

/**
 * Wilder's Relative Strength Index (RSI), strictly causal.
 */
export function computeRSI(values: readonly number[], period = 14): (number | null)[] {
  const result: (number | null)[] = new Array(values.length).fill(null);
  if (period <= 0 || values.length <= period) return result;

  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const delta = values[i] - values[i - 1];
    if (delta > 0) avgGain += delta;
    else avgLoss += Math.abs(delta);
  }
  avgGain /= period;
  avgLoss /= period;

  result[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < values.length; i++) {
    const delta = values[i] - values[i - 1];
    const gain = delta > 0 ? delta : 0;
    const loss = delta < 0 ? Math.abs(delta) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    result[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return result;
}

/**
 * Wilder's Average True Range (ATR), strictly causal.
 */
export function computeATR(bars: readonly OHLCVBar[], period = 14): (number | null)[] {
  const result: (number | null)[] = new Array(bars.length).fill(null);
  if (period <= 0 || bars.length <= period) return result;

  const trueRanges: number[] = new Array(bars.length).fill(0);
  trueRanges[0] = bars[0].high - bars[0].low;
  for (let i = 1; i < bars.length; i++) {
    const prevClose = bars[i - 1].close;
    trueRanges[i] = Math.max(
      bars[i].high - bars[i].low,
      Math.abs(bars[i].high - prevClose),
      Math.abs(bars[i].low - prevClose)
    );
  }

  let atr = 0;
  for (let i = 1; i <= period; i++) {
    atr += trueRanges[i];
  }
  atr /= period;
  result[period] = atr;

  for (let i = period + 1; i < bars.length; i++) {
    atr = (atr * (period - 1) + trueRanges[i]) / period;
    result[i] = atr;
  }
  return result;
}

/**
 * Rolling highest high over the PRIOR `period` bars (excluding current bar i)
 * so breakout checks on bar i close compare close[i] > priorHigh[i] with zero lookahead.
 */
export function computePriorHigh(bars: readonly OHLCVBar[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(bars.length).fill(null);
  if (period <= 0) return result;

  for (let i = period; i < bars.length; i++) {
    let maxHigh = -Infinity;
    for (let j = i - period; j < i; j++) {
      if (bars[j].high > maxHigh) maxHigh = bars[j].high;
    }
    result[i] = maxHigh;
  }
  return result;
}

/**
 * Rolling lowest low over the PRIOR `period` bars (excluding current bar i).
 */
export function computePriorLow(bars: readonly OHLCVBar[], period: number): (number | null)[] {
  const result: (number | null)[] = new Array(bars.length).fill(null);
  if (period <= 0) return result;

  for (let i = period; i < bars.length; i++) {
    let minLow = Infinity;
    for (let j = i - period; j < i; j++) {
      if (bars[j].low < minLow) minLow = bars[j].low;
    }
    result[i] = minLow;
  }
  return result;
}
