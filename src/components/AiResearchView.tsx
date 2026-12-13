import React, { useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import { DOCUMENTED_MARKET_EFFECTS, PROMPT_LIBRARY } from '../quant/promptsData';
import type { QuantAgentMode, QuantAgentResponse } from '../server/geminiService';

const AGENT_MODES: { id: QuantAgentMode; label: string; promptRef: string; placeholder: string }[] = [
  {
    id: 'research',
    label: 'Strategy Research',
    promptRef: 'Prompt 1 / A',
    placeholder: 'Optional focus (e.g., focus on 1-hour sector ETF momentum with low turnover and SPY regime filter)...',
  },
  {
    id: 'extract_rules',
    label: 'Extract Exact Rules',
    promptRef: 'Prompt B',
    placeholder: 'Describe the strategy concept to formalize into exact closed-bar OHLCV entry, ATR stop-loss, and take-profit rules...',
  },
  {
    id: 'generate_code',
    label: 'Generate Bot / Strategy Code',
    promptRef: 'Prompt C / E',
    placeholder: 'Specify target artifact (e.g., Python alpaca-py bracket order bot.py or Pine Script v5 non-repainting 1H strategy)...',
  },
  {
    id: 'bias_audit',
    label: 'Bias & Risk Audit',
    promptRef: 'Prompt 4',
    placeholder: 'Paste strategy rules, Python backtest code, or Pine Script v5 code to audit for lookahead, repainting, and parameter fragility...',
  },
  {
    id: 'weekly_review',
    label: 'Weekly Incubation Review',
    promptRef: 'Prompt H',
    placeholder: 'Optional notes on market regime or slippage observations (live Paper Desk ledger metrics are attached automatically)...',
  },
];

export const AiResearchView: React.FC = () => {
  const [mode, setMode] = useState<QuantAgentMode>('research');
  const [marketEffect, setMarketEffect] = useState<string>(DOCUMENTED_MARKET_EFFECTS[0].name);
  const [userInput, setUserInput] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QuantAgentResponse | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [effectCategory, setEffectCategory] = useState<string>('All');

  const activeModeMeta = AGENT_MODES.find((m) => m.id === mode) ?? AGENT_MODES[0];
  const categories = ['All', ...Array.from(new Set(DOCUMENTED_MARKET_EFFECTS.map((e) => e.category)))];
  const filteredEffects =
    effectCategory === 'All'
      ? DOCUMENTED_MARKET_EFFECTS
      : DOCUMENTED_MARKET_EFFECTS.filter((e) => e.category === effectCategory);

  const handleRunAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          marketEffect,
          userInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Quantitative AI request failed.');
      setResult(data as QuantAgentResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Research Agent.');
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Interactive Gemini Quantitative Research Agent */}
      <section className="border border-[#232832] bg-[#12151B] p-5">
        <div className="border-b border-[#1E232C] pb-4">
          <h2 className="text-lg font-semibold text-zinc-100">
            Quantitative Research, Rule Extraction &amp; Risk Audit Agent
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Executes Prompts A, B, C/E, 4, and H server-side on 1-hour US liquid equities &amp; ETFs (SPY, QQQ, IWM, DIA, XLK, XLF, XLE, SMH).
          </p>
        </div>

        {/* Mode Segmented Control */}
        <div className="mt-4 flex flex-wrap gap-1.5 border border-[#1E232C] bg-[#0B0D10] p-1">
          {AGENT_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === m.id
                  ? 'bg-orange-600 text-white'
                  : 'text-zinc-400 hover:bg-[#171B22] hover:text-zinc-100'
              }`}
            >
              {m.promptRef} · {m.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleRunAgent} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            {(mode === 'research' || mode === 'extract_rules' || mode === 'generate_code') && (
              <div className="md:col-span-4">
                <label htmlFor="market-effect-select" className="block text-xs text-zinc-400">
                  Documented Market Effect
                </label>
                <select
                  id="market-effect-select"
                  value={marketEffect}
                  onChange={(e) => setMarketEffect(e.target.value)}
                  className="mt-1.5 w-full border border-[#2A303C] bg-[#0B0D10] px-3 py-2 text-xs text-zinc-100 focus:border-orange-500 focus:outline-none"
                >
                  {DOCUMENTED_MARKET_EFFECTS.map((eff) => (
                    <option key={eff.name} value={eff.name}>
                      {eff.name} (Grade {eff.evidence})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div
              className={
                mode === 'research' || mode === 'extract_rules' || mode === 'generate_code'
                  ? 'md:col-span-8'
                  : 'md:col-span-12'
              }
            >
              <label htmlFor="agent-instructions" className="block text-xs text-zinc-400">
                Research Brief, Strategy Code, or Review Notes
              </label>
              <textarea
                id="agent-instructions"
                rows={3}
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                placeholder={activeModeMeta.placeholder}
                className="mt-1.5 w-full border border-[#2A303C] bg-[#0B0D10] px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-zinc-500">
              {mode === 'weekly_review'
                ? 'Live Paper Desk trade counts, Profit Factor, Drawdown, and error metrics are automatically injected.'
                : 'Enforces strict non-repainting closed-bar rules and excludes penny stocks or illiquid securities.'}
            </span>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" />
              {loading ? 'Running Quant Agent...' : `Run ${activeModeMeta.promptRef}`}
            </button>
          </div>
        </form>

        {error && (
          <div role="alert" className="mt-4 border border-red-500/40 bg-red-950/30 px-4 py-3 text-xs text-red-200">
            {error}
          </div>
        )}

        {loading && (
          <div className="mt-5 space-y-2.5 border-t border-[#1E232C] pt-4">
            <div className="h-4 w-1/3 animate-pulse bg-[#1E232C]" />
            <div className="h-3 w-full animate-pulse bg-[#1A1E26]" />
            <div className="h-3 w-5/6 animate-pulse bg-[#1A1E26]" />
          </div>
        )}

        {result && !loading && (
          <div className="mt-5 space-y-4 border-t border-[#1E232C] pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h3 className="text-base font-semibold text-zinc-100">{result.headline}</h3>
              <span className="font-mono text-xs font-semibold text-orange-400">
                {result.verdictBadge}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-zinc-300">{result.summary}</p>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {result.sections.map((sec, idx) => (
                <div key={idx} className="border border-[#1E232C] bg-[#0D1014] p-4">
                  <h4 className="text-xs font-semibold text-zinc-100">{sec.heading}</h4>
                  <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-zinc-300">
                    {sec.bullets.map((b, bIdx) => (
                      <li key={bIdx}>• {b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {result.codeSnippet && result.codeSnippet.trim().length > 0 && (
              <div className="border border-[#232832] bg-[#090B0E]">
                <div className="flex items-center justify-between border-b border-[#1E232C] px-4 py-2">
                  <span className="font-mono text-xs text-zinc-400">
                    {result.codeLanguage || 'Python / Pine Script v5'}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText('agent-code', result.codeSnippet || '')}
                    className="inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white"
                  >
                    {copiedId === 'agent-code' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Code
                      </>
                    )}
                  </button>
                </div>
                <pre className="max-h-96 overflow-auto p-4 font-mono text-xs leading-relaxed text-zinc-200">
                  <code>{result.codeSnippet}</code>
                </pre>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Documented Market Effects Catalog (PDF 1 & PDF 2 Research Matrix) */}
      <section className="border border-[#232832] bg-[#12151B]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E232C] px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              Documented Market Effects Research Matrix (1-Hour Adaptations)
            </h3>
            <p className="text-xs text-zinc-400">
              Click any academic or practitioner anomaly to load it into the Research Agent above.
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setEffectCategory(cat)}
                className={`px-2.5 py-1 text-xs transition-colors whitespace-nowrap ${
                  effectCategory === cat
                    ? 'bg-zinc-200 font-medium text-zinc-950'
                    : 'text-zinc-400 hover:bg-[#1A1F28] hover:text-zinc-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#1E232C] text-zinc-500">
                <th className="px-4 py-2.5 font-medium">Market Effect</th>
                <th className="px-4 py-2.5 font-medium">Category</th>
                <th className="px-4 py-2.5 font-medium">Evidence</th>
                <th className="px-4 py-2.5 font-medium">1-Hour OHLCV Adaptation</th>
                <th className="px-4 py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1C2028]">
              {filteredEffects.map((eff) => (
                <tr key={eff.name} className="hover:bg-[#171B22]">
                  <td className="px-4 py-2.5 font-medium text-zinc-100">{eff.name}</td>
                  <td className="px-4 py-2.5 text-zinc-400">{eff.category}</td>
                  <td className="px-4 py-2.5 font-mono text-emerald-400">Grade {eff.evidence}</td>
                  <td className="px-4 py-2.5 text-zinc-300">{eff.hourAdaptation}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('research');
                        setMarketEffect(eff.name);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="text-xs text-orange-400 hover:text-orange-300 whitespace-nowrap"
                    >
                      Load in Agent
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Complete Copy-Paste Prompt Library from Both PDFs */}
      <section className="border border-[#232832] bg-[#12151B] p-5">
        <div className="border-b border-[#1E232C] pb-3">
          <h3 className="text-sm font-semibold text-zinc-100">
            Full Copy-Paste Prompt Library (PDF 1 Prompts 1–4 &amp; PDF 2 Prompts A–H)
          </h3>
          <p className="mt-0.5 text-xs text-zinc-400">
            Ready to copy directly into external research sessions or load into the agent above.
          </p>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {PROMPT_LIBRARY.map((item) => (
            <article key={item.id} className="flex flex-col justify-between border border-[#1E232C] bg-[#0D1014] p-4">
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
                  <span>
                    {item.source} · {item.stage}
                  </span>
                  <span>{item.role}</span>
                </div>
                <h4 className="mt-1 text-sm font-semibold text-zinc-100">{item.title}</h4>
                <p className="mt-1 text-xs text-zinc-400">{item.summary}</p>
                <pre className="mt-3 max-h-40 overflow-y-auto border border-[#1B2029] bg-[#090B0E] p-3 font-mono text-[11px] leading-relaxed text-zinc-300 whitespace-pre-wrap">
                  {item.promptText}
                </pre>
              </div>
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => copyText(item.id, item.promptText)}
                  className="inline-flex items-center gap-1.5 border border-[#2A303C] px-3 py-1.5 text-xs text-zinc-200 transition-colors hover:border-orange-500 hover:text-white"
                >
                  {copiedId === item.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied Prompt
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Prompt
                    </>
                  )}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
