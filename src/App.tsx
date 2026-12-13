import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  BrainCircuit,
  FileSearch,
  Menu,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AiResearchView } from './components/AiResearchView';
import { BacktestLabView } from './components/BacktestLabView';
import { DocumentAnalyzerView } from './components/DocumentAnalyzerView';
import { IncubationAuditView } from './components/IncubationAuditView';
import { LedgerBlueprintView } from './components/LedgerBlueprintView';
import { PaperDeskView } from './components/PaperDeskView';
import { PaperLedgerState, StrategyId } from './quant/types';

type TabId = 'desk' | 'backtest' | 'research' | 'docs' | 'audit' | 'ledger';

const NAV_ITEMS: {
  id: TabId;
  label: string;
  stageNum: string;
  breadcrumb: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'desk', label: 'Live Paper Desk', stageNum: '01', breadcrumb: 'Live Paper Desk', icon: Activity },
  { id: 'backtest', label: 'Backtest & Stress Lab', stageNum: '02', breadcrumb: 'Backtest & Stress Lab', icon: BarChart3 },
  { id: 'research', label: 'AI Research & Prompts', stageNum: '03', breadcrumb: 'AI Research & Prompts', icon: BrainCircuit },
  { id: 'docs', label: 'Document Analyzer', stageNum: '04', breadcrumb: 'Document Analyzer', icon: FileSearch },
  { id: 'audit', label: 'Incubation & Audit', stageNum: '05', breadcrumb: 'Incubation & Audit Gates', icon: ShieldCheck },
  { id: 'ledger', label: 'Trade Ledger & Blueprint', stageNum: '06', breadcrumb: 'Trade Ledger & Blueprint', icon: ScrollText },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('desk');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [ledger, setLedger] = useState<PaperLedgerState | null>(null);
  const [loadingLedger, setLoadingLedger] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [bannerNotice, setBannerNotice] = useState<{
    type: 'info' | 'warn' | 'error';
    text: string;
  } | null>(null);

  const fetchLedger = useCallback(async () => {
    try {
      const res = await fetch('/api/paper/state');
      if (!res.ok) throw new Error('Failed to load paper trading ledger.');
      const data = (await res.json()) as PaperLedgerState;
      setLedger(data);
    } catch (err) {
      setBannerNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to fetch paper ledger.',
      });
    } finally {
      setLoadingLedger(false);
    }
  }, []);

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  const handleRunCycle = async () => {
    setBusyAction('cycle');
    try {
      const res = await fetch('/api/paper/cycle', { method: 'POST' });
      const data = await res.json();
      if (data.state) setLedger(data.state);
      setBannerNotice({
        type: data.state?.killSwitchActive ? 'warn' : 'info',
        text: data.summary || '1-hour bar cycle complete.',
      });
    } catch {
      setBannerNotice({ type: 'error', text: 'Failed to execute 1-hour paper cycle.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitOrder = async (symbol: string, riskPct: number) => {
    setBusyAction('order');
    try {
      const res = await fetch('/api/paper/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol, riskPct }),
      });
      const data = await res.json();
      if (data.state) setLedger(data.state);
      setBannerNotice({
        type: data.blocked || !res.ok ? 'warn' : 'info',
        text: data.message || data.error || 'Order processed.',
      });
    } catch {
      setBannerNotice({ type: 'error', text: 'Order submission failed.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleClosePosition = async (positionId: string) => {
    setBusyAction('close');
    try {
      const res = await fetch(`/api/paper/positions/${encodeURIComponent(positionId)}/close`, {
        method: 'POST',
      });
      const data = await res.json();
      if (data.state) setLedger(data.state);
      setBannerNotice({ type: 'info', text: data.message || 'Position flattened.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleActivateKillSwitch = async (reason: string) => {
    setBusyAction('kill');
    try {
      const res = await fetch('/api/paper/kill-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (data.state) setLedger(data.state);
      setBannerNotice({
        type: 'error',
        text: data.message || 'Kill-switch engaged. All positions flattened.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleResumeBot = async () => {
    setBusyAction('resume');
    try {
      const res = await fetch('/api/paper/resume', { method: 'POST' });
      const data = await res.json();
      if (data.state) setLedger(data.state);
      setBannerNotice({ type: 'info', text: data.message || 'Paper bot resumed.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSwitchStrategy = async (strategyId: StrategyId) => {
    setBusyAction('strategy');
    try {
      const res = await fetch('/api/paper/strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ strategyId }),
      });
      const data = await res.json();
      if (data.state) setLedger(data.state);
      setBannerNotice({ type: 'info', text: data.message || 'Active strategy updated.' });
      setActiveTab('desk');
    } finally {
      setBusyAction(null);
    }
  };

  const handleResetLedger = async () => {
    setBusyAction('reset');
    try {
      const res = await fetch('/api/paper/reset', { method: 'POST' });
      const data = await res.json();
      if (data.state) setLedger(data.state);
      setBannerNotice({ type: 'info', text: data.message || 'Paper ledger reset.' });
    } finally {
      setBusyAction(null);
    }
  };

  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  const renderSidebarNav = () => (
    <div className="flex h-full flex-col justify-between bg-[#0E1116]">
      <div>
        <div className="flex h-14 items-center justify-between border-b border-[#1E232C] px-5">
          <span className="font-display text-lg font-bold tracking-tight text-zinc-100 whitespace-nowrap">
            QuantForge
          </span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            className="text-zinc-400 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mandatory Paper Mode Notice Banner (PDF 2 Prompt F) */}
        <div className="mx-4 mt-4 border border-orange-500/40 bg-orange-500/10 px-3 py-2">
          <div className="font-mono text-[11px] font-semibold tracking-wide text-orange-400">
            PAPER MODE · SANDBOX ONLY
          </div>
          <div className="mt-0.5 text-[11px] text-zinc-400">
            Simulated execution · No live capital at risk
          </div>
        </div>

        <nav aria-label="Primary workspace navigation" className="mt-5 px-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-3 px-3 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1A1F28] text-zinc-100'
                    : 'text-zinc-400 hover:bg-[#141820] hover:text-zinc-200'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-orange-400' : 'text-zinc-500'}`} />
                <span className="truncate">{item.label}</span>
                <span className="ml-auto font-mono text-[10px] text-zinc-600">{item.stageNum}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Education & Paper Guard Footer */}
      <div className="border-t border-[#1E232C] px-5 py-4 text-[11px] leading-relaxed text-zinc-500">
        Education &amp; paper incubation only. Not financial advice. Pass all 20 tests and 4–12 week incubation gates before considering live capital.
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F1F3F5]">
      <div className="flex min-h-screen">
        {/* Desktop Persistent Sidebar (252px) */}
        <aside className="hidden w-[252px] shrink-0 border-r border-[#1E232C] lg:block">
          <div className="sticky top-0 h-screen">{renderSidebarNav()}</div>
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="w-[264px] border-r border-[#1E232C] shadow-2xl">{renderSidebarNav()}</div>
            <button
              type="button"
              aria-label="Dismiss navigation drawer"
              onClick={() => setMobileNavOpen(false)}
              className="flex-1 bg-black/65"
            />
          </div>
        )}

        {/* Main Workspace Viewport */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header Bar (Strict SaaS Top Bar Contract: Breadcrumb Left — Primary Action Right) */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#1E232C] bg-[#0B0D10]/95 px-4 backdrop-blur sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center border border-[#232832] text-zinc-300 hover:text-white lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex min-w-0 items-center gap-2 text-xs text-zinc-400">
                <span className="hidden font-medium text-zinc-500 sm:inline">QuantForge</span>
                <span className="hidden text-zinc-600 sm:inline">/</span>
                <h1 className="truncate font-display text-sm font-semibold text-zinc-100">
                  {activeNav.breadcrumb}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleRunCycle}
                className="inline-flex items-center gap-2 border border-[#2F3746] bg-[#151921] px-3.5 py-2 text-xs font-medium text-zinc-100 transition-colors hover:border-orange-500 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`h-3.5 w-3.5 text-orange-400 ${busyAction === 'cycle' ? 'animate-spin' : ''}`} />
                Run 1H Cycle
              </button>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6">
            {loadingLedger || !ledger ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 md:grid-cols-6">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="h-24 animate-pulse border border-[#232832] bg-[#12151B]" />
                  ))}
                </div>
                <div className="h-72 animate-pulse border border-[#232832] bg-[#12151B]" />
              </div>
            ) : (
              <>
                {activeTab === 'desk' && (
                  <PaperDeskView
                    ledger={ledger}
                    busyAction={busyAction}
                    bannerNotice={bannerNotice}
                    onRunCycle={handleRunCycle}
                    onSubmitOrder={handleSubmitOrder}
                    onClosePosition={handleClosePosition}
                    onActivateKillSwitch={handleActivateKillSwitch}
                    onResumeBot={handleResumeBot}
                    onSwitchStrategy={handleSwitchStrategy}
                    onResetLedger={handleResetLedger}
                    onNavigateTab={(t) => setActiveTab(t as TabId)}
                  />
                )}
                {activeTab === 'backtest' && (
                  <BacktestLabView onDeployStrategyToPaper={handleSwitchStrategy} />
                )}
                {activeTab === 'research' && <AiResearchView />}
                {activeTab === 'docs' && <DocumentAnalyzerView />}
                {activeTab === 'audit' && <IncubationAuditView ledger={ledger} />}
                {activeTab === 'ledger' && (
                  <LedgerBlueprintView
                    ledger={ledger}
                    onNavigateTab={(t) => setActiveTab(t as TabId)}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
