import React, { useEffect, useState } from 'react';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
import { STRATEGY_PRESETS, TARGET_UNIVERSE } from '../quant/backtester';
import { BacktestReport, StrategyId, StrategyParameters } from '../quant/types';
import { EquityCurveChart } from './EquityCurveChart';

interface BacktestLabViewProps {
  onDeployStrategyToPaper: (strategyId: StrategyId) => Promise<void>;
}

export const BacktestLabView: React.FC<BacktestLabViewProps> = ({ onDeployStrategyToPaper }) => {
  const [strategyId, setStrategyId] = useState<StrategyId>('tsmom-atr-breakout');
  const [params, setParams] = useState<StrategyParameters>(STRATEGY_PRESETS[0].defaultParams);
  const [selectedSymbols, setSelectedSymbols] = useState<string[]>([...TARGET_UNIVERSE]);
  const [report, setReport] = useState<BacktestReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activePreset = STRATEGY_PRESETS.find((s) => s.id === strategyId) ?? STRATEGY_PRESETS[0];

  const runValidation = async (
    nextStrategyId = strategyId,
    nextParams = params,
    nextSymbols = selectedSymbols
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/backtest/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strategyId: nextStrategyId,
          params: nextParams,
          symbols: nextSymbols,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Backtest failed');
      setReport(data as BacktestReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backtest execution failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runValidation('tsmom-atr-breakout', STRATEGY_PRESETS[0].defaultParams, [...TARGET_UNIVERSE]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectPreset = (id: StrategyId) => {
    const preset = STRATEGY_PRESETS.find((s) => s.id === id) ?? STRATEGY_PRESETS[0];
    setStrategyId(id);
    setParams(preset.defaultParams);
    runValidation(id, preset.defaultParams, selectedSymbols);
  };

  const toggleSymbol = (sym: string) => {
    setSelectedSymbols((prev) => {
      if (prev.includes(sym)) {
        return prev.length > 2 ? prev.filter((s) => s !== sym) : prev;
      }
      return [...prev, sym];
    });
  };

  const heatColor = (pf: number) => {
    if (pf >= 1.55) return 'bg-emerald-500/35 text-emerald-200 border-emerald-500/40';
    if (pf >= 1.25) return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/25';
    if (pf >= 1.05) return 'bg-amber-500/20 text-amber-200 border-amber-500/25';
    return 'bg-red-500/25 text-red-200 border-red-500/35';
  };

  // Unique axis labels for sensitivity grid
  const lbAxis = report ? Array.from(new Set(report.sensitivityGrid.map((c) => c.lookback))) : [];
  const slAxis = report ? Array.from(new Set(report.sensitivityGrid.map((c) => c.atrSlMult))) : [];

  return (
    <div className="space-y-6">
      {/* Strategy Selector & Parameters Workbench */}
      <section className="border border-[#232832] bg-[#12151B] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1E232C] pb-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">
              1-Hour Multi-Asset Backtest &amp; Robustness Engine
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Strictly causal closed-bar signals filled at next-bar open · 70/30 IS/OOS · 4-Window Walk-Forward · ±20% Parameter Plateau · 1,000-Run Monte Carlo
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => runValidation()}
              className="inline-flex items-center gap-2 bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" />
              {loading ? 'Running Validation...' : 'Run Full Validation'}
            </button>
          </div>
        </div>

        {/* Strategy Preset Tabs */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {STRATEGY_PRESETS.map((preset) => {
            const active = preset.id === strategyId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id)}
                className={`border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-orange-500 bg-orange-500/10'
                    : 'border-[#232832] bg-[#0D1014] hover:border-[#384050]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                  <span>Evidence Grade {preset.sourceQuality}</span>
                  <span className="font-mono text-zinc-500">1H OHLCV</span>
                </div>
                <div className="mt-1 text-sm font-semibold text-zinc-100">{preset.shortName}</div>
                <div className="mt-1 text-xs text-zinc-400 line-clamp-2">{preset.marketEffect}</div>
              </button>
            );
          })}
        </div>

        {/* Hypothesis & Rules Summary */}
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#1E232C] pt-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="text-xs font-medium text-zinc-300">
              Economic Hypothesis · <span className="text-zinc-500">{activePreset.citation}</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{activePreset.hypothesis}</p>
            <ul className="mt-2.5 space-y-1 text-xs text-zinc-300">
              {activePreset.rulesSummary.map((rule, idx) => (
                <li key={idx} className="text-zinc-400">
                  {idx + 1}. {rule}
                </li>
              ))}
            </ul>
          </div>

          {/* Numeric Parameter Controls */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-7">
            <div>
              <label htmlFor="param-lookback" className="block text-[11px] text-zinc-400">
                Lookback Bars (1H)
              </label>
              <input
                id="param-lookback"
                type="number"
                min={6}
                max={48}
                value={params.lookbackPeriod}
                onChange={(e) => setParams({ ...params, lookbackPeriod: Number(e.target.value) })}
                className="mt-1 w-full border border-[#2A303C] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-zinc-100 tabular-nums focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="param-ema" className="block text-[11px] text-zinc-400">
                Trend EMA Period
              </label>
              <input
                id="param-ema"
                type="number"
                min={20}
                max={200}
                value={params.trendEmaPeriod}
                onChange={(e) => setParams({ ...params, trendEmaPeriod: Number(e.target.value) })}
                className="mt-1 w-full border border-[#2A303C] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-zinc-100 tabular-nums focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="param-sl" className="block text-[11px] text-zinc-400">
                ATR Stop-Loss Mult
              </label>
              <input
                id="param-sl"
                type="number"
                step={0.1}
                min={0.8}
                max={4.0}
                value={params.atrSlMult}
                onChange={(e) => setParams({ ...params, atrSlMult: Number(e.target.value) })}
                className="mt-1 w-full border border-[#2A303C] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-zinc-100 tabular-nums focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="param-tp" className="block text-[11px] text-zinc-400">
                ATR Take-Profit Mult
              </label>
              <input
                id="param-tp"
                type="number"
                step={0.1}
                min={1.5}
                max={8.0}
                value={params.atrTpMult}
                onChange={(e) => setParams({ ...params, atrTpMult: Number(e.target.value) })}
                className="mt-1 w-full border border-[#2A303C] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-zinc-100 tabular-nums focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="param-risk" className="block text-[11px] text-zinc-400">
                Risk Per Trade (%)
              </label>
              <input
                id="param-risk"
                type="number"
                step={0.25}
                min={0.25}
                max={2.0}
                value={params.riskPerTradePct}
                onChange={(e) => setParams({ ...params, riskPerTradePct: Number(e.target.value) })}
                className="mt-1 w-full border border-[#2A303C] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-zinc-100 tabular-nums focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="param-slip" className="block text-[11px] text-zinc-400">
                Slippage Per Side (bps)
              </label>
              <input
                id="param-slip"
                type="number"
                min={0}
                max={25}
                value={params.slippageBps}
                onChange={(e) => setParams({ ...params, slippageBps: Number(e.target.value) })}
                className="mt-1 w-full border border-[#2A303C] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-zinc-100 tabular-nums focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1 sm:col-span-3">
              <label className="inline-flex items-center gap-2 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={params.useSpyRegimeFilter}
                  onChange={(e) => setParams({ ...params, useSpyRegimeFilter: e.target.checked })}
                  className="accent-orange-500"
                />
                Enforce SPY &gt; 200-EMA Macro Regime Filter
              </label>
              <span className="font-mono text-[11px] text-zinc-500">
                Universe: {selectedSymbols.length}/{TARGET_UNIVERSE.length} symbols
              </span>
            </div>

            {/* Universe Toggles */}
            <div className="col-span-2 flex flex-wrap gap-1.5 sm:col-span-3">
              {TARGET_UNIVERSE.map((sym) => {
                const on = selectedSymbols.includes(sym);
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => toggleSymbol(sym)}
                    className={`border px-2 py-1 font-mono text-[11px] transition-colors ${
                      on
                        ? 'border-zinc-500 bg-[#1D222B] text-zinc-100'
                        : 'border-[#1E232C] bg-[#0B0D10] text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    {sym}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" className="border border-red-500/40 bg-red-950/30 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}

      {report && (
        <>
          {/* Part 6 Gate Verdict & Key Performance Strip */}
          <section className="border border-[#232832] bg-[#12151B]">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E232C] px-5 py-4">
              <div className="flex items-center gap-3">
                {report.overallVerdict === 'PASS' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-400" />
                )}
                <div>
                  <div className="text-sm font-semibold text-zinc-100">
                    Part 6 Shortlist Verdict:{' '}
                    <span className={report.overallVerdict === 'PASS' ? 'text-emerald-400' : 'text-red-400'}>
                      {report.overallVerdict === 'PASS'
                        ? 'PASS — Ready for 1–3 Month Paper Incubation'
                        : 'REJECT — One or More Institutional Gates Failed'}
                    </span>
                  </div>
                  <div className="text-xs text-zinc-400">
                    {report.gates.filter((g) => g.passed).length} of {report.gates.length} gates satisfied across{' '}
                    {report.symbols.length} symbols ({report.totalTrades} closed 1H trades)
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDeployStrategyToPaper(report.strategyId)}
                className="border border-orange-500/50 bg-orange-600/15 px-3.5 py-2 text-xs font-medium text-orange-300 transition-colors hover:bg-orange-600 hover:text-white whitespace-nowrap shrink-0"
              >
                Promote to Paper Desk
              </button>
            </div>

            <div className="grid grid-cols-2 divide-y divide-[#1E232C] sm:grid-cols-4 lg:grid-cols-8 lg:divide-y-0 lg:divide-x">
              {[
                { label: 'Final Equity', value: `$${report.finalEquity.toLocaleString()}` },
                {
                  label: 'Net Return',
                  value: `${report.totalReturnPct >= 0 ? '+' : ''}${report.totalReturnPct.toFixed(2)}%`,
                  tone: report.totalReturnPct >= 0 ? 'text-emerald-400' : 'text-red-400',
                },
                {
                  label: 'Profit Factor',
                  value: report.profitFactor.toFixed(2),
                  tone: report.profitFactor >= 1.3 ? 'text-emerald-400' : 'text-amber-400',
                },
                { label: 'Sharpe Ratio', value: report.sharpeRatio.toFixed(2) },
                {
                  label: 'Max Drawdown',
                  value: `-${report.maxDrawdownPct.toFixed(2)}%`,
                  tone: report.maxDrawdownPct <= 15 ? 'text-zinc-100' : 'text-red-400',
                },
                { label: 'Win Rate', value: `${report.winRatePct.toFixed(1)}%` },
                { label: 'Total Trades', value: `${report.totalTrades}` },
                { label: 'Avg Hold', value: `${report.avgHoldHours}h` },
              ].map((stat) => (
                <div key={stat.label} className="p-3.5">
                  <div className="text-[11px] text-zinc-500">{stat.label}</div>
                  <div className={`mt-1 font-mono text-base font-semibold tabular-nums ${stat.tone ?? 'text-zinc-100'}`}>
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Backtest Equity Curve vs SPY */}
          <EquityCurveChart
            data={report.equityCurve}
            title={`${report.strategyName} — Multi-Asset Backtest Equity & Drawdown`}
            subtitle={`1H bars · ${params.slippageBps} bps slippage/side · $${params.commissionPerShare}/sh commission · ${report.symbols.length} symbols`}
          />

          {/* Part 6 Gates + 70/30 In-Sample vs Out-of-Sample & 4-Window Walk-Forward */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Part 6 Gates Table */}
            <section className="border border-[#232832] bg-[#12151B] xl:col-span-6">
              <div className="border-b border-[#1E232C] px-5 py-3">
                <h3 className="text-sm font-semibold text-zinc-100">Part 6 Backtest Shortlist Gates</h3>
              </div>
              <div className="divide-y divide-[#1C2028] text-xs">
                {report.gates.map((gate) => (
                  <div key={gate.id} className="flex items-center justify-between gap-4 px-5 py-2.5">
                    <div>
                      <div className="font-medium text-zinc-200">{gate.label}</div>
                      <div className="text-[11px] text-zinc-500">{gate.requirement}</div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-zinc-200">{gate.actual}</div>
                      <div className={gate.passed ? 'text-emerald-400' : 'text-red-400'}>
                        {gate.passed ? 'PASS' : 'FAIL'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* IS vs OOS + Walk-Forward */}
            <section className="border border-[#232832] bg-[#12151B] xl:col-span-6">
              <div className="border-b border-[#1E232C] px-5 py-3">
                <h3 className="text-sm font-semibold text-zinc-100">
                  70/30 In-Sample vs Out-of-Sample &amp; 4-Window Walk-Forward
                </h3>
              </div>
              <div className="grid grid-cols-2 divide-x divide-[#1E232C] border-b border-[#1E232C] text-xs">
                <div className="p-4">
                  <div className="text-zinc-400">In-Sample (First 70%)</div>
                  <div className="mt-2 grid grid-cols-2 gap-y-1.5 font-mono tabular-nums">
                    <span className="text-zinc-500">Profit Factor</span>
                    <span className="text-right text-zinc-100">{report.inSample.profitFactor.toFixed(2)}</span>
                    <span className="text-zinc-500">Sharpe / WR</span>
                    <span className="text-right text-zinc-100">
                      {report.inSample.sharpeRatio.toFixed(2)} / {report.inSample.winRatePct}%
                    </span>
                    <span className="text-zinc-500">Trades / MaxDD</span>
                    <span className="text-right text-zinc-100">
                      {report.inSample.trades} / -{report.inSample.maxDrawdownPct}%
                    </span>
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-orange-400">Out-of-Sample (Unseen 30%)</div>
                  <div className="mt-2 grid grid-cols-2 gap-y-1.5 font-mono tabular-nums">
                    <span className="text-zinc-500">Profit Factor</span>
                    <span
                      className={`text-right font-semibold ${
                        report.outOfSample.profitFactor > 1.1 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {report.outOfSample.profitFactor.toFixed(2)}
                    </span>
                    <span className="text-zinc-500">Sharpe / WR</span>
                    <span className="text-right text-zinc-100">
                      {report.outOfSample.sharpeRatio.toFixed(2)} / {report.outOfSample.winRatePct}%
                    </span>
                    <span className="text-zinc-500">Trades / MaxDD</span>
                    <span className="text-right text-zinc-100">
                      {report.outOfSample.trades} / -{report.outOfSample.maxDrawdownPct}%
                    </span>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#1E232C] text-zinc-500">
                      <th className="px-4 py-2 font-medium">Window</th>
                      <th className="px-4 py-2 font-medium">OOS Period</th>
                      <th className="px-4 py-2 text-right font-medium">IS PF</th>
                      <th className="px-4 py-2 text-right font-medium">OOS PF</th>
                      <th className="px-4 py-2 text-right font-medium">OOS Ret</th>
                      <th className="px-4 py-2 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1C2028] font-mono tabular-nums">
                    {report.walkForward.map((wf) => (
                      <tr key={wf.window}>
                        <td className="px-4 py-2 text-zinc-300">WF-{wf.window}</td>
                        <td className="px-4 py-2 text-zinc-400">{wf.testRange}</td>
                        <td className="px-4 py-2 text-right text-zinc-300">{wf.inSamplePf.toFixed(2)}</td>
                        <td className="px-4 py-2 text-right text-zinc-100">{wf.outOfSamplePf.toFixed(2)}</td>
                        <td
                          className={`px-4 py-2 text-right ${
                            wf.oosReturnPct >= 0 ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {wf.oosReturnPct >= 0 ? '+' : ''}
                          {wf.oosReturnPct.toFixed(1)}%
                        </td>
                        <td className={`px-4 py-2 text-right ${wf.passed ? 'text-emerald-400' : 'text-red-400'}`}>
                          {wf.passed ? 'PASS' : 'FAIL'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Parameter Sensitivity Heatmap + Slippage Stress + Monte Carlo + Regimes */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* 5x5 Parameter Sensitivity Matrix */}
            <section className="border border-[#232832] bg-[#12151B] p-5 xl:col-span-6">
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-100">
                    Parameter Sensitivity Matrix (±20% Plateau Check)
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Profit Factor across Lookback Bars (rows) × ATR Stop Multiplier (columns)
                  </p>
                </div>
                <span
                  className={`font-mono text-xs font-semibold ${
                    report.sensitivityVerdict === 'PLATEAU' ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {report.sensitivityVerdict === 'PLATEAU' ? 'STABLE PLATEAU' : 'FRAGILE PEAK'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse font-mono text-xs tabular-nums">
                  <thead>
                    <tr>
                      <th className="p-2 text-left text-[11px] text-zinc-500">LB \ ATR SL</th>
                      {slAxis.map((sl) => (
                        <th key={sl} className="p-2 text-center text-[11px] text-zinc-400">
                          {sl}×
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {lbAxis.map((lb) => (
                      <tr key={lb}>
                        <td className="p-2 text-zinc-400">{lb}h</td>
                        {slAxis.map((sl) => {
                          const cell = report.sensitivityGrid.find(
                            (c) => c.lookback === lb && c.atrSlMult === sl
                          );
                          const pf = cell?.profitFactor ?? 0;
                          return (
                            <td key={`${lb}-${sl}`} className="p-1">
                              <div
                                className={`border px-2 py-2 text-center font-medium ${heatColor(pf)}`}
                                title={`Lookback ${lb}h, SL ${sl}x: PF ${pf.toFixed(2)}, Sharpe ${cell?.sharpeRatio ?? 0}`}
                              >
                                {pf.toFixed(2)}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Slippage Stress + Monte Carlo + Regime Breakdown */}
            <section className="space-y-5 border border-[#232832] bg-[#12151B] p-5 xl:col-span-6">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">
                  Slippage &amp; Commission Stress Test (0× to 3×)
                </h3>
                <div className="mt-2.5 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#1E232C] text-zinc-500">
                        <th className="py-1.5 font-medium">Friction Tier</th>
                        <th className="py-1.5 text-right font-medium">PF</th>
                        <th className="py-1.5 text-right font-medium">Sharpe</th>
                        <th className="py-1.5 text-right font-medium">Net Ret</th>
                        <th className="py-1.5 text-right font-medium">Max DD</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1C2028] font-mono tabular-nums">
                      {report.slippageStress.map((s) => (
                        <tr key={s.label}>
                          <td className="py-2 font-sans text-zinc-300">{s.label}</td>
                          <td className={`py-2 text-right ${s.profitFactor >= 1.2 ? 'text-emerald-400' : 'text-amber-400'}`}>
                            {s.profitFactor.toFixed(2)}
                          </td>
                          <td className="py-2 text-right text-zinc-300">{s.sharpeRatio.toFixed(2)}</td>
                          <td className={`py-2 text-right ${s.netReturnPct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                            {s.netReturnPct >= 0 ? '+' : ''}
                            {s.netReturnPct.toFixed(2)}%
                          </td>
                          <td className="py-2 text-right text-zinc-400">-{s.maxDrawdownPct.toFixed(2)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-[#1E232C] pt-4 sm:grid-cols-2">
                <div>
                  <h4 className="text-xs font-semibold text-zinc-200">
                    Monte Carlo ({report.monteCarlo.runs.toLocaleString()} Shuffles)
                  </h4>
                  <div className="mt-2 space-y-1.5 font-mono text-xs tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Median Max DD</span>
                      <span className="text-zinc-200">-{report.monteCarlo.medianMaxDrawdownPct}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">95th Pct Max DD</span>
                      <span className="text-amber-400">-{report.monteCarlo.p95MaxDrawdownPct}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">99th Pct Tail DD</span>
                      <span className="text-red-400">-{report.monteCarlo.p99MaxDrawdownPct}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Prob. of Profit</span>
                      <span className="text-emerald-400">{report.monteCarlo.probabilityOfProfitPct}%</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-zinc-200">Market Regime Breakdown</h4>
                  <div className="mt-2 space-y-1.5 font-mono text-xs tabular-nums">
                    {report.regimeBreakdown.map((r) => (
                      <div key={r.regime} className="flex justify-between">
                        <span className="text-zinc-500">
                          {r.regime} ({r.trades})
                        </span>
                        <span className={r.profitFactor >= 1.1 ? 'text-emerald-400' : 'text-zinc-300'}>
                          PF {r.profitFactor.toFixed(2)} · DD -{r.maxDrawdownPct}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Per-Symbol Results Table */}
          <section className="border border-[#232832] bg-[#12151B]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E232C] px-5 py-3">
              <h3 className="text-sm font-semibold text-zinc-100">
                Per-Symbol Performance Breakdown ({report.profitableSymbolPct}% Profitable — Gate ≥ 70%)
              </h3>
              <span className="font-mono text-xs text-zinc-400">Longest Losing Streak: {report.longestLosingStreak}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1E232C] text-zinc-500">
                    <th className="px-4 py-2.5 font-medium">Symbol</th>
                    <th className="px-4 py-2.5 text-right font-medium">Trades</th>
                    <th className="px-4 py-2.5 text-right font-medium">Win Rate</th>
                    <th className="px-4 py-2.5 text-right font-medium">Profit Factor</th>
                    <th className="px-4 py-2.5 text-right font-medium">Sharpe</th>
                    <th className="px-4 py-2.5 text-right font-medium">Max DD</th>
                    <th className="px-4 py-2.5 text-right font-medium">Net P&amp;L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C2028] font-mono tabular-nums">
                  {report.symbolResults.map((row) => (
                    <tr key={row.symbol} className="hover:bg-[#171B22]">
                      <td className="px-4 py-2.5 font-semibold text-zinc-100">{row.symbol}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-300">{row.trades}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-300">{row.winRatePct.toFixed(1)}%</td>
                      <td
                        className={`px-4 py-2.5 text-right ${
                          row.profitFactor >= 1.2 ? 'text-emerald-400' : row.profitFactor >= 1 ? 'text-zinc-200' : 'text-red-400'
                        }`}
                      >
                        {row.profitFactor.toFixed(2)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-zinc-300">{row.sharpeRatio.toFixed(2)}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-400">-{row.maxDrawdownPct.toFixed(2)}%</td>
                      <td
                        className={`px-4 py-2.5 text-right font-medium ${
                          row.netPnl >= 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {row.netPnl >= 0 ? '+' : ''}${row.netPnl.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
