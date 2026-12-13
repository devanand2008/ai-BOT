import React, { useMemo, useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { PaperLedgerState } from '../quant/types';

interface LedgerBlueprintViewProps {
  ledger: PaperLedgerState;
  onNavigateTab: (tab: string) => void;
}

const PIPELINE_STAGES = [
  {
    num: '01',
    title: 'AI Research Agent',
    subtitle: '20 Market Effects · Prompts A & B',
    tab: 'research',
  },
  {
    num: '02',
    title: 'Backtesting Engine',
    subtitle: '70/30 OOS · Walk-Forward · Monte Carlo',
    tab: 'backtest',
  },
  {
    num: '03',
    title: 'Signal & Risk Gate',
    subtitle: 'Idempotency · ATR Sizing · 20 Tests',
    tab: 'audit',
  },
  {
    num: '04',
    title: 'Paper Broker Sandbox',
    subtitle: '$100k Virtual · Native SL/TP Brackets',
    tab: 'desk',
  },
  {
    num: '05',
    title: 'Document & Review Lab',
    subtitle: 'PDF / DOCX / XLSX / PPTX Intelligence',
    tab: 'docs',
  },
];

export const LedgerBlueprintView: React.FC<LedgerBlueprintViewProps> = ({
  ledger,
  onNavigateTab,
}) => {
  const [subTab, setSubTab] = useState<'trades' | 'signals' | 'events'>('trades');
  const [symbolQuery, setSymbolQuery] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | 'WIN' | 'LOSS'>('ALL');
  const [imgFailed, setImgFailed] = useState(false);

  const filteredTrades = useMemo(() => {
    return ledger.trades.filter((t) => {
      if (symbolQuery.trim() && !t.symbol.toLowerCase().includes(symbolQuery.trim().toLowerCase())) {
        return false;
      }
      if (outcomeFilter === 'WIN' && t.netPnl <= 0) return false;
      if (outcomeFilter === 'LOSS' && t.netPnl > 0) return false;
      return true;
    });
  }, [ledger.trades, symbolQuery, outcomeFilter]);

  const filteredSignals = useMemo(() => {
    if (!symbolQuery.trim()) return ledger.signals;
    const q = symbolQuery.trim().toLowerCase();
    return ledger.signals.filter(
      (s) => s.symbol.toLowerCase().includes(q) || s.reason.toLowerCase().includes(q)
    );
  }, [ledger.signals, symbolQuery]);

  const exportCsv = () => {
    const headers = [
      'TradeID',
      'Symbol',
      'Strategy',
      'Side',
      'Qty',
      'EntryPrice',
      'ExitPrice',
      'StopLoss',
      'TakeProfit',
      'SlippageUSD',
      'NetPnL',
      'ReturnPct',
      'ExitReason',
      'OpenedAt',
      'ClosedAt',
    ];
    const rows = filteredTrades.map((t) =>
      [
        t.id,
        t.symbol,
        t.strategyId,
        t.side,
        t.qty,
        t.entryPrice,
        t.exitPrice,
        t.stopLoss,
        t.takeProfit,
        t.slippageDollars,
        t.netPnl,
        t.returnPct,
        t.exitReason,
        t.openedAt,
        t.closedAt,
      ].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quantforge-paper-trades-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* SQLite-Backed Trade History, Signals & Events Ledger */}
      <section className="border border-[#232832] bg-[#12151B]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E232C] px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">
              Trade History, Signal Ledger &amp; Audit Events
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Reconciled paper execution records ready for weekly Prompt H incubation review and CSV export.
            </p>
          </div>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 border border-orange-500/50 bg-orange-600/15 px-3.5 py-2 text-xs font-semibold text-orange-300 transition-colors hover:bg-orange-600 hover:text-white whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Export Trades CSV ({filteredTrades.length})
          </button>
        </div>

        {/* Tabs & Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E232C] bg-[#0D1014] px-5 py-2.5">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'trades', label: `Closed Trades (${ledger.trades.length})` },
                { id: 'signals', label: `Signal Log (${ledger.signals.length})` },
                { id: 'events', label: `Event Audit (${ledger.events.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  subTab === t.id
                    ? 'bg-orange-600 text-white'
                    : 'text-zinc-400 hover:bg-[#191E26] hover:text-zinc-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={symbolQuery}
              onChange={(e) => setSymbolQuery(e.target.value)}
              placeholder="Filter symbol (e.g. SPY, QQQ)..."
              aria-label="Filter ledger by symbol"
              className="border border-[#2A303C] bg-[#0B0D10] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
            />
            {subTab === 'trades' && (
              <div className="flex border border-[#2A303C] bg-[#0B0D10]">
                {(['ALL', 'WIN', 'LOSS'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setOutcomeFilter(f)}
                    className={`px-2.5 py-1.5 text-xs transition-colors ${
                      outcomeFilter === f
                        ? 'bg-zinc-200 font-medium text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {f === 'ALL' ? 'All' : f === 'WIN' ? 'Wins' : 'Losses'}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Tab Contents */}
        {subTab === 'trades' && (
          <div className="overflow-x-auto">
            {filteredTrades.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-zinc-500">
                No closed trades match the current symbol or outcome filter.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1E232C] text-zinc-500">
                    <th className="px-4 py-2.5 font-medium">ID</th>
                    <th className="px-4 py-2.5 font-medium">Symbol</th>
                    <th className="px-4 py-2.5 text-right font-medium">Qty</th>
                    <th className="px-4 py-2.5 text-right font-medium">Entry</th>
                    <th className="px-4 py-2.5 text-right font-medium">Exit</th>
                    <th className="px-4 py-2.5 text-right font-medium">Slippage</th>
                    <th className="px-4 py-2.5 text-right font-medium">Net P&amp;L</th>
                    <th className="px-4 py-2.5 font-medium">Exit Reason</th>
                    <th className="px-4 py-2.5 text-right font-medium">Closed At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C2028] font-mono tabular-nums">
                  {filteredTrades.slice(0, 40).map((t) => (
                    <tr key={t.id} className="hover:bg-[#171B22]">
                      <td className="px-4 py-2.5 text-zinc-400">{t.id}</td>
                      <td className="px-4 py-2.5 font-semibold text-zinc-100">{t.symbol}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-300">{t.qty}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-300">${t.entryPrice.toFixed(2)}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-200">${t.exitPrice.toFixed(2)}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-500">${t.slippageDollars.toFixed(2)}</td>
                      <td
                        className={`px-4 py-2.5 text-right font-medium ${
                          t.netPnl >= 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {t.netPnl >= 0 ? '+' : ''}${t.netPnl.toFixed(2)} ({t.returnPct >= 0 ? '+' : ''}
                        {t.returnPct.toFixed(2)}%)
                      </td>
                      <td className="px-4 py-2.5 font-sans text-zinc-400">{t.exitReason.replace('_', ' ')}</td>
                      <td className="px-4 py-2.5 text-right text-zinc-500">
                        {t.closedAt.slice(0, 16).replace('T', ' ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {subTab === 'signals' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#1E232C] text-zinc-500">
                  <th className="px-4 py-2.5 font-medium">Time</th>
                  <th className="px-4 py-2.5 font-medium">Symbol</th>
                  <th className="px-4 py-2.5 font-medium">Action</th>
                  <th className="px-4 py-2.5 text-right font-medium">Price / ATR</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Risk Gate Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C2028]">
                {filteredSignals.slice(0, 40).map((s) => (
                  <tr key={s.id} className="hover:bg-[#171B22]">
                    <td className="px-4 py-2.5 font-mono text-zinc-500 tabular-nums">
                      {s.timestamp.slice(0, 16).replace('T', ' ')}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-zinc-100">{s.symbol}</td>
                    <td className="px-4 py-2.5 font-mono text-zinc-300">{s.action}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-zinc-300 tabular-nums">
                      ${s.price.toFixed(2)} / ${s.atr.toFixed(2)}
                    </td>
                    <td
                      className={`px-4 py-2.5 font-mono font-medium ${
                        s.status === 'EXECUTED'
                          ? 'text-emerald-400'
                          : s.status === 'BLOCKED'
                            ? 'text-amber-400'
                            : 'text-zinc-400'
                      }`}
                    >
                      {s.status}
                    </td>
                    <td className="px-4 py-2.5 text-zinc-300">{s.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {subTab === 'events' && (
          <div className="divide-y divide-[#1C2028] font-mono text-xs">
            {ledger.events.map((ev) => (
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
                  {ev.timestamp.slice(0, 19).replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5-Stage System Architecture Blueprint (Embedding Uploaded Diagram + PDF Guides) */}
      <section className="border border-[#232832] bg-[#12151B] p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#1E232C] pb-4">
          <div>
            <h3 className="text-base font-semibold text-zinc-100">
              System Architecture Blueprint: Research to Automated Paper Execution
            </h3>
            <p className="mt-0.5 text-xs text-zinc-400">
              Reference architecture from your uploaded pipeline diagram and technical guides. Click any stage below to jump directly into the live module.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <a
              href="/assets/aistudio/Automated_AI_Trading_Bot___Full_Prompts_Guide_ea0629f6.pdf"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-orange-400 hover:text-orange-300"
            >
              Prompts Guide PDF <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="/assets/aistudio/AI_Trading_Bot_Full_Build__Backtest_and_Paper-Incubation_Guide_c7770e61.pdf"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-orange-400 hover:text-orange-300"
            >
              Full Build &amp; Incubation PDF <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Interactive Stage Quick Links */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {PIPELINE_STAGES.map((stage) => (
            <button
              key={stage.num}
              type="button"
              onClick={() => onNavigateTab(stage.tab)}
              className="border border-[#232832] bg-[#0D1014] p-3.5 text-left transition-colors hover:border-orange-500"
            >
              <div className="font-mono text-xs font-semibold text-orange-400">{stage.num}</div>
              <div className="mt-1 text-sm font-semibold text-zinc-100">{stage.title}</div>
              <div className="mt-1 text-[11px] text-zinc-400">{stage.subtitle}</div>
            </button>
          ))}
        </div>

        {/* Uploaded Pipeline Diagram */}
        <div className="mt-5 overflow-hidden border border-[#232832] bg-[#0B0D10]">
          {!imgFailed ? (
            <img
              src="/assets/aistudio/Gemini_Generated_Image_awxr4eawxr4eawxr_ce6c328b.png"
              alt="Automated AI Trading Bot Pipeline architecture flowchart from AI Research Agent through Backtesting Engine, Signal Bridge, Paper Trading Broker, and Live Performance Dashboard"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="block h-auto w-full object-contain"
            />
          ) : (
            <div className="p-8 text-center text-xs text-zinc-400">
              Pipeline flowchart image unavailable. Use the interactive stage links above to navigate the 5-stage system.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
