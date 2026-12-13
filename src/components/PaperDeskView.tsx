import React, { useState } from 'react';
import {
  AlertTriangle,
  Play,
  Power,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { STRATEGY_PRESETS, TARGET_UNIVERSE } from '../quant/backtester';
import { PaperLedgerState, StrategyId } from '../quant/types';
import { EquityCurveChart } from './EquityCurveChart';

interface PaperDeskViewProps {
  ledger: PaperLedgerState;
  busyAction: string | null;
  bannerNotice: { type: 'info' | 'warn' | 'error'; text: string } | null;
  onRunCycle: () => Promise<void>;
  onSubmitOrder: (symbol: string, riskPct: number) => Promise<void>;
  onClosePosition: (positionId: string) => Promise<void>;
  onActivateKillSwitch: (reason: string) => Promise<void>;
  onResumeBot: () => Promise<void>;
  onSwitchStrategy: (strategyId: StrategyId) => Promise<void>;
  onResetLedger: () => Promise<void>;
  onNavigateTab: (tab: string) => void;
}

export const PaperDeskView: React.FC<PaperDeskViewProps> = ({
  ledger,
  busyAction,
  bannerNotice,
  onRunCycle,
  onSubmitOrder,
  onClosePosition,
  onActivateKillSwitch,
  onResumeBot,
  onSwitchStrategy,
  onResetLedger,
  onNavigateTab,
}) => {
  const [orderSymbol, setOrderSymbol] = useState<string>('SPY');
  const [orderRiskPct, setOrderRiskPct] = useState<number>(0.75);
  const [killSwitchStep2, setKillSwitchStep2] = useState(false);
  const [killReason, setKillReason] = useState('Operator risk halt — flatten all paper exposure');

  const tradeProgressPct = Math.min(
    100,
    Math.round((ledger.closedTradesCount / ledger.incubationTargetTrades) * 100)
  );
  const dayProgressPct = Math.min(
    100,
    Math.round((ledger.incubationDaysElapsed / ledger.incubationTargetDays) * 100)
  );
  const pfVarianceRatio =
    ledger.backtestBaselinePf > 0 ? ledger.profitFactor / ledger.backtestBaselinePf : 1;
  const pfGateOk = ledger.profitFactor >= 1.1 && pfVarianceRatio >= 0.8;
  const ddGateOk = ledger.maxDrawdownPct <= ledger.backtestBaselineMaxDdPct * 1.5;

  return (
    <div className="space-y-6">
      {/* Feedback Banner */}
      {bannerNotice && (
        <div
          role="status"
          className={`flex items-center justify-between border px-4 py-3 text-sm ${
            bannerNotice.type === 'error'
              ? 'border-red-500/40 bg-red-950/30 text-red-200'
              : bannerNotice.type === 'warn'
                ? 'border-amber-500/40 bg-amber-950/30 text-amber-200'
                : 'border-emerald-500/35 bg-emerald-950/25 text-emerald-200'
          }`}
        >
          <span>{bannerNotice.text}</span>
        </div>
      )}

      {/* Kill-Switch Engaged Alert Banner */}
      {ledger.killSwitchActive && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 border border-red-500/60 bg-red-950/40 px-5 py-4"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <div>
              <h2 className="text-sm font-semibold text-red-100">
                Kill-Switch Active — All Paper Trading Halted
              </h2>
              <p className="mt-0.5 text-xs text-red-200/80">
                {ledger.killSwitchReason ?? 'All pending bracket orders cancelled and open positions flattened.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={onResumeBot}
            className="inline-flex items-center gap-2 border border-emerald-500/50 bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5" />
            Resume Bot
          </button>
        </div>
      )}

      {/* Top 6-Column KPI Bar (Single elevation, hairline borders, tabular numerals) */}
      <section aria-label="Account performance metrics" className="grid grid-cols-2 border border-[#232832] bg-[#12151B] md:grid-cols-3 xl:grid-cols-6">
        <div className="border-b border-r border-[#232832] p-4 xl:border-b-0">
          <div className="text-xs text-zinc-400">Current Equity</div>
          <div className="mt-1.5 font-mono text-xl font-semibold text-zinc-100 tabular-nums">
            ${ledger.currentEquity.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="mt-1 font-mono text-xs text-zinc-500 tabular-nums">
            Start ${ledger.initialCapital.toLocaleString()}
          </div>
        </div>

        <div className="border-b border-[#232832] p-4 md:border-r xl:border-b-0">
          <div className="text-xs text-zinc-400">Available Cash</div>
          <div className="mt-1.5 font-mono text-xl font-semibold text-zinc-100 tabular-nums">
            ${ledger.availableCash.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="mt-1 font-mono text-xs text-zinc-500 tabular-nums">
            {ledger.openPositions.length}/5 open slots
          </div>
        </div>

        <div className="border-b border-r border-[#232832] p-4 md:border-r-0 xl:border-b-0 xl:border-r">
          <div className="text-xs text-zinc-400">Today&apos;s P&amp;L</div>
          <div
            className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${
              ledger.todayPnl >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {ledger.todayPnl >= 0 ? '+' : ''}${ledger.todayPnl.toFixed(2)}
          </div>
          <div
            className={`mt-1 font-mono text-xs tabular-nums ${
              ledger.todayPnlPct >= 0 ? 'text-emerald-400/80' : 'text-red-400/80'
            }`}
          >
            {ledger.todayPnlPct >= 0 ? '+' : ''}
            {ledger.todayPnlPct.toFixed(2)}% intraday
          </div>
        </div>

        <div className="border-b border-[#232832] p-4 md:border-b-0 md:border-r">
          <div className="text-xs text-zinc-400">Cumulative Return</div>
          <div
            className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${
              ledger.cumulativeReturnPct >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {ledger.cumulativeReturnPct >= 0 ? '+' : ''}
            {ledger.cumulativeReturnPct.toFixed(2)}%
          </div>
          <div className="mt-1 font-mono text-xs text-zinc-500 tabular-nums">
            Win rate {ledger.winRatePct.toFixed(1)}%
          </div>
        </div>

        <div className="border-r border-[#232832] p-4">
          <div className="text-xs text-zinc-400">Profit Factor / Sharpe</div>
          <div className="mt-1.5 font-mono text-xl font-semibold text-zinc-100 tabular-nums">
            {ledger.profitFactor.toFixed(2)} <span className="text-sm text-zinc-500">/</span>{' '}
            <span className="text-orange-400">{ledger.sharpeRatio.toFixed(2)}</span>
          </div>
          <div className="mt-1 font-mono text-xs text-zinc-500 tabular-nums">
            Exp {ledger.expectancyDollars >= 0 ? '+' : ''}${ledger.expectancyDollars.toFixed(0)}/trade
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-zinc-400">Current / Max Drawdown</div>
          <div className="mt-1.5 font-mono text-xl font-semibold text-zinc-100 tabular-nums">
            <span className={ledger.currentDrawdownPct < -5 ? 'text-red-400' : 'text-zinc-100'}>
              {ledger.currentDrawdownPct.toFixed(2)}%
            </span>
          </div>
          <div className="mt-1 font-mono text-xs text-zinc-500 tabular-nums">
            Peak DD -{ledger.maxDrawdownPct.toFixed(2)}% (cap -10%)
          </div>
        </div>
      </section>

      {/* Main Split Workspace: Chart + Open Positions (Left 8 cols) | Controls + Incubation (Right 4 cols) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          <EquityCurveChart
            data={ledger.equitySnapshots}
            title="Paper Incubation Equity Curve vs SPY Benchmark"
            subtitle="Live SQLite paper ledger snapshots · 1-hour closed bar execution"
          />

          {/* Live Open Positions Table with Native Bracket SL/TP */}
          <section className="border border-[#232832] bg-[#12151B]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E232C] px-5 py-3.5">
              <div>
                <h3 className="text-base font-semibold text-zinc-100">
                  Live Open Positions ({ledger.openPositions.length})
                </h3>
                <p className="text-xs text-zinc-400">
                  Native bracket legs attached (Stop-Loss &amp; Take-Profit) · Max 1 position per symbol
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSubmitOrder(orderSymbol, orderRiskPct);
                }}
                className="flex flex-wrap items-center gap-2"
              >
                <label htmlFor="quick-symbol" className="sr-only">
                  Symbol for test bracket order
                </label>
                <select
                  id="quick-symbol"
                  value={orderSymbol}
                  onChange={(e) => setOrderSymbol(e.target.value)}
                  className="border border-[#2A303C] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-orange-500 focus:outline-none"
                >
                  {TARGET_UNIVERSE.map((sym) => (
                    <option key={sym} value={sym}>
                      {sym}
                    </option>
                  ))}
                </select>
                <label htmlFor="quick-risk" className="sr-only">
                  Risk percentage per trade
                </label>
                <select
                  id="quick-risk"
                  value={orderRiskPct}
                  onChange={(e) => setOrderRiskPct(Number(e.target.value))}
                  className="border border-[#2A303C] bg-[#0B0D10] px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-orange-500 focus:outline-none"
                >
                  <option value={0.5}>0.5% risk</option>
                  <option value={0.75}>0.75% risk</option>
                  <option value={1.0}>1.0% risk</option>
                </select>
                <button
                  type="submit"
                  disabled={busyAction !== null}
                  className="border border-orange-500/40 bg-orange-600/15 px-3 py-1.5 text-xs font-medium text-orange-300 transition-colors hover:bg-orange-600 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  Test Bracket Buy
                </button>
              </form>
            </div>

            {ledger.openPositions.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-zinc-300">No open paper positions currently held.</p>
                <p className="mt-1 text-xs text-zinc-500">
                  {ledger.killSwitchActive
                    ? 'Kill-Switch flattened all holdings. Resume the bot to evaluate the next 1-hour bar.'
                    : 'Run a 1-hour bar cycle or submit a test bracket buy to verify SL/TP attachment.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#1E232C] text-zinc-400">
                      <th className="px-4 py-2.5 font-medium">Symbol</th>
                      <th className="px-4 py-2.5 font-medium">Side</th>
                      <th className="px-4 py-2.5 text-right font-medium">Qty</th>
                      <th className="px-4 py-2.5 text-right font-medium">Entry</th>
                      <th className="px-4 py-2.5 text-right font-medium">Current</th>
                      <th className="px-4 py-2.5 text-right font-medium">Stop-Loss</th>
                      <th className="px-4 py-2.5 text-right font-medium">Take-Profit</th>
                      <th className="px-4 py-2.5 text-right font-medium">Unrealized P&amp;L</th>
                      <th className="px-4 py-2.5 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1C2028] font-mono tabular-nums">
                    {ledger.openPositions.map((pos) => (
                      <tr key={pos.id} className="hover:bg-[#171B22]">
                        <td className="px-4 py-3 font-semibold text-zinc-100">
                          {pos.symbol}
                          <div className="font-sans text-[11px] font-normal text-zinc-500">
                            {pos.bracketOrderId}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-emerald-400">{pos.side}</td>
                        <td className="px-4 py-3 text-right text-zinc-200">{pos.qty}</td>
                        <td className="px-4 py-3 text-right text-zinc-300">${pos.entryPrice.toFixed(2)}</td>
                        <td className="px-4 py-3 text-right text-zinc-100">${pos.currentPrice.toFixed(2)}</td>
                        <td className="px-4 py-3 text-right text-red-400">${pos.stopLoss.toFixed(2)}</td>
                        <td className="px-4 py-3 text-right text-emerald-400">${pos.takeProfit.toFixed(2)}</td>
                        <td
                          className={`px-4 py-3 text-right font-medium ${
                            pos.unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {pos.unrealizedPnl >= 0 ? '+' : ''}${pos.unrealizedPnl.toFixed(2)}
                          <div className="text-[11px] opacity-80">
                            {pos.unrealizedPnlPct >= 0 ? '+' : ''}
                            {pos.unrealizedPnlPct.toFixed(2)}%
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => onClosePosition(pos.id)}
                            aria-label={`Close ${pos.symbol} position`}
                            className="border border-[#2F3643] px-2.5 py-1 font-sans text-xs text-zinc-300 transition-colors hover:border-red-500/60 hover:text-red-300 disabled:opacity-50"
                          >
                            Flatten
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right Sidebar Column: Emergency Kill-Switch + Runner Controls + Incubation Progress */}
        <div className="space-y-6 xl:col-span-4">
          {/* Emergency Controls & Runner Card */}
          <section className="border border-[#232832] bg-[#12151B] p-5">
            <div className="flex items-center justify-between border-b border-[#1E232C] pb-3">
              <h3 className="text-base font-semibold text-zinc-100">Bot Controls &amp; Failsafe</h3>
              <span
                className={`font-mono text-xs font-medium ${
                  ledger.killSwitchActive ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {ledger.killSwitchActive ? 'HALTED' : 'RUNNING'}
              </span>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="active-strategy-select" className="block text-xs text-zinc-400">
                  Active Paper Strategy (1-Hour Timeframe)
                </label>
                <select
                  id="active-strategy-select"
                  value={ledger.activeStrategyId}
                  disabled={busyAction !== null}
                  onChange={(e) => onSwitchStrategy(e.target.value as StrategyId)}
                  className="mt-1.5 w-full border border-[#2A303C] bg-[#0B0D10] px-3 py-2 text-xs text-zinc-100 focus:border-orange-500 focus:outline-none"
                >
                  {STRATEGY_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.shortName} — {preset.marketEffect.slice(0, 32)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="border border-[#1E232C] bg-[#0D1014] p-2.5">
                  <div className="text-zinc-500">Broker Environment</div>
                  <div className="mt-0.5 font-mono text-zinc-200">
                    {ledger.brokerMode === 'ALPACA_PAPER_CONNECTED' ? 'Alpaca Paper API' : 'Local Paper Sandbox'}
                  </div>
                </div>
                <div className="border border-[#1E232C] bg-[#0D1014] p-2.5">
                  <div className="text-zinc-500">Last 1H Heartbeat</div>
                  <div className="mt-0.5 font-mono text-zinc-200 tabular-nums">
                    {new Date(ledger.lastHeartbeat).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={onRunCycle}
                  className="flex-1 inline-flex items-center justify-center gap-2 bg-orange-600 px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-orange-500 disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'cycle' ? 'animate-spin' : ''}`} />
                  {busyAction === 'cycle' ? 'Evaluating 1H Bar...' : 'Run 1H Bar Cycle'}
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={onResetLedger}
                  title="Reset seeded paper ledger"
                  aria-label="Reset paper ledger"
                  className="inline-flex items-center justify-center border border-[#2A303C] px-3 py-2.5 text-xs text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Two-Step Confirmation Emergency Kill-Switch */}
              <div className="border-t border-[#1E232C] pt-4">
                <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-zinc-300 whitespace-nowrap">Kill-Switch Failsafe</span>
                  <span className="font-mono text-[11px] text-zinc-500 whitespace-nowrap">-3% day · -10% DD</span>
                </div>

                {ledger.killSwitchActive ? (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={onResumeBot}
                    className="w-full inline-flex items-center justify-center gap-2 border border-emerald-500/50 bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Resume Paper Bot
                  </button>
                ) : !killSwitchStep2 ? (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => setKillSwitchStep2(true)}
                    className="w-full inline-flex items-center justify-center gap-2 border border-red-500/50 bg-red-600/15 px-4 py-2.5 text-xs font-semibold text-red-300 transition-colors hover:bg-red-600 hover:text-white disabled:opacity-50"
                  >
                    <Power className="h-3.5 w-3.5" />
                    Activate Kill-Switch (Flatten All &amp; Pause)
                  </button>
                ) : (
                  <div className="space-y-2.5 border border-red-500/60 bg-red-950/35 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-red-200">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
                        Confirm Two-Step Halt
                      </div>
                      <button
                        type="button"
                        onClick={() => setKillSwitchStep2(false)}
                        aria-label="Cancel kill-switch confirmation"
                        className="text-zinc-400 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-[11px] text-red-200/80">
                      Cancels all open bracket orders, liquidates {ledger.openPositions.length} open position(s) at market, and writes KILL_SWITCH_ACTIVE to the ledger.
                    </p>
                    <input
                      type="text"
                      value={killReason}
                      onChange={(e) => setKillReason(e.target.value)}
                      aria-label="Kill-switch reason"
                      className="w-full border border-red-500/40 bg-[#0B0D10] px-2.5 py-1.5 text-xs text-zinc-100 focus:border-red-400 focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={async () => {
                          await onActivateKillSwitch(killReason);
                          setKillSwitchStep2(false);
                        }}
                        className="flex-1 bg-red-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-500 disabled:opacity-50"
                      >
                        Confirm Flatten All &amp; Halt
                      </button>
                      <button
                        type="button"
                        onClick={() => setKillSwitchStep2(false)}
                        className="border border-[#2A303C] px-3 py-2 text-xs text-zinc-300 hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Incubation Readiness Tracker (Part 7 Gates Summary) */}
          <section className="border border-[#232832] bg-[#12151B] p-5">
            <div className="flex items-center justify-between border-b border-[#1E232C] pb-3">
              <h3 className="text-base font-semibold text-zinc-100">Incubation Readiness</h3>
              <button
                type="button"
                onClick={() => onNavigateTab('audit')}
                className="text-xs text-orange-400 hover:text-orange-300"
              >
                Full Gates →
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-400">Closed Trades (Law of Large Numbers)</span>
                  <span className="font-mono text-zinc-200 tabular-nums">
                    {ledger.closedTradesCount} / {ledger.incubationTargetTrades}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full bg-[#1E232C]">
                  <div
                    className="h-full bg-orange-500 transition-all"
                    style={{ width: `${tradeProgressPct}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-400">Paper Incubation Window (30–90 Days)</span>
                  <span className="font-mono text-zinc-200 tabular-nums">
                    Day {ledger.incubationDaysElapsed} / {ledger.incubationTargetDays}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full bg-[#1E232C]">
                  <div
                    className="h-full bg-zinc-300 transition-all"
                    style={{ width: `${dayProgressPct}%` }}
                  />
                </div>
              </div>

              <div className="divide-y divide-[#1E232C] border-t border-[#1E232C] pt-2 text-xs">
                <div className="flex items-center justify-between gap-3 py-2">
                  <span className="text-zinc-400 whitespace-nowrap">Profit Factor Gate</span>
                  <span className={`font-mono tabular-nums whitespace-nowrap ${pfGateOk ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {ledger.profitFactor.toFixed(2)} vs {ledger.backtestBaselinePf.toFixed(2)} · {pfGateOk ? 'PASS' : 'WATCH'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <span className="text-zinc-400 whitespace-nowrap">Max Drawdown Gate</span>
                  <span className={`font-mono tabular-nums whitespace-nowrap ${ddGateOk ? 'text-emerald-400' : 'text-red-400'}`}>
                    {ledger.maxDrawdownPct.toFixed(2)}% / {(ledger.backtestBaselineMaxDdPct * 1.5).toFixed(1)}% · {ddGateOk ? 'PASS' : 'BREACH'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2">
                  <span className="text-zinc-400 whitespace-nowrap">Bot Reliability</span>
                  <span className="inline-flex items-center gap-1 font-mono text-emerald-400 tabular-nums whitespace-nowrap">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    {ledger.unhandledErrorsCount} crashes · {ledger.duplicateOrdersBlocked} blocked
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Latest Signals & Events Strip */}
      <section className="border border-[#232832] bg-[#12151B]">
        <div className="flex items-center justify-between gap-3 border-b border-[#1E232C] px-5 py-3">
          <h3 className="text-sm font-semibold text-zinc-100">Recent Bot Events &amp; Risk Gate Decisions</h3>
          <button
            type="button"
            onClick={() => onNavigateTab('ledger')}
            className="text-xs text-orange-400 hover:text-orange-300 whitespace-nowrap shrink-0"
          >
            Full Ledger &amp; CSV →
          </button>
        </div>
        <div className="divide-y divide-[#1C2028] font-mono text-xs">
          {ledger.events.slice(0, 5).map((ev) => (
            <div key={ev.id} className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-2.5">
              <div className="flex items-baseline gap-3">
                <span
                  className={
                    ev.level === 'CRITICAL' || ev.level === 'ERROR'
                      ? 'text-red-400'
                      : ev.level === 'WARN'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }
                >
                  {ev.level}
                </span>
                <span className="text-zinc-500">{ev.category}</span>
                <span className="font-sans text-zinc-200">{ev.message}</span>
              </div>
              <span className="text-[11px] text-zinc-500 tabular-nums">
                {new Date(ev.timestamp).toLocaleString([], {
                  month: 'short',
                  day: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
