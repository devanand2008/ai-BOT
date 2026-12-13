import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, FileSpreadsheet, FileText, Search, Upload } from 'lucide-react';
import type { DocumentAnalysisResult } from '../server/geminiService';

interface BundledDoc {
  id: string;
  title: string;
  fileName: string;
  pages: number;
  publicUrl: string;
  description: string;
}

const ACCEPTED_EXTENSIONS = ['.pdf', '.docx', '.xlsx', '.pptx'];
const SUGGESTED_QUESTIONS = [
  'Summarize the exact 5-step workflow, required backtest benchmarks, and kill-switch rules.',
  'List all Part 6 backtest gates and Part 7 paper-to-live incubation graduation criteria.',
  'Extract the complete pre-incubation test cases and how each risk failsafe must be verified.',
  'What free tools, broker APIs, and risk sizing formulas are recommended in this document?',
];

export const DocumentAnalyzerView: React.FC = () => {
  const [bundledDocs, setBundledDocs] = useState<BundledDoc[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedBundledId, setSelectedBundledId] = useState<string>('');
  const [question, setQuestion] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<DocumentAnalysisResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetch('/api/docs/bundled')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.documents)) {
          setBundledDocs(d.documents);
          if (d.documents[0]) setSelectedBundledId(d.documents[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const handleFilePick = (file: File | undefined | null) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    const valid = ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!valid) {
      setError('Unsupported file format. Upload a PDF (.pdf), Word (.docx), Excel (.xlsx), or PowerPoint (.pptx) file.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('File exceeds the 20 MB maximum upload limit.');
      return;
    }
    setError(null);
    setSelectedFile(file);
    setSelectedBundledId('');
  };

  const runAnalysis = async (overrideBundledId?: string, overrideQuestion?: string) => {
    const targetBundled = overrideBundledId ?? selectedBundledId;
    const activeFile = overrideBundledId ? null : selectedFile;
    if (!activeFile && !targetBundled) {
      setError('Upload a PDF, Word, Excel, or PowerPoint file or choose one of the bundled guides first.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      if (activeFile) {
        formData.append('file', activeFile);
      } else {
        formData.append('bundledId', targetBundled);
      }
      const q = (overrideQuestion ?? question).trim();
      if (q) formData.append('question', q);

      const res = await fetch('/api/docs/analyze', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Document analysis failed.');
      setAnalysis(data as DocumentAnalysisResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze document.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload & Bundled Guide Selector */}
      <section className="border border-[#232832] bg-[#12151B] p-5">
        <div className="border-b border-[#1E232C] pb-4">
          <h2 className="text-lg font-semibold text-zinc-100">
            Document &amp; Research File Analyzer
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Upload PDF (.pdf), Word (.docx), Excel (.xlsx), or PowerPoint (.pptx) research papers, broker reports, or backtest workbooks to summarize key points, extract structured metrics, and ask grounded questions.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* File Dropzone */}
          <div className="lg:col-span-6">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFilePick(e.dataTransfer.files?.[0]);
              }}
              className="flex h-full flex-col items-center justify-center border border-dashed border-[#343C4A] bg-[#0B0D10] p-6 text-center transition-colors hover:border-orange-500/70"
            >
              <Upload className="h-6 w-6 text-orange-400" />
              <div className="mt-2.5 text-sm font-medium text-zinc-100">
                {selectedFile ? selectedFile.name : 'Drop a research file or click to browse'}
              </div>
              <div className="mt-1 text-xs text-zinc-500">
                {selectedFile
                  ? `${(selectedFile.size / 1024).toFixed(1)} KB · Ready for analysis`
                  : 'Supports .pdf, .docx, .xlsx, .pptx · Max 20 MB'}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.xlsx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                onChange={(e) => handleFilePick(e.target.files?.[0])}
                className="sr-only"
                aria-label="Upload PDF, Word, Excel, or PowerPoint file"
              />
              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="border border-[#2F3643] bg-[#161A22] px-3.5 py-1.5 text-xs font-medium text-zinc-100 transition-colors hover:border-orange-500"
                >
                  Choose File
                </button>
                {selectedFile && (
                  <button
                    type="button"
                    onClick={() => setSelectedFile(null)}
                    className="px-2.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Pre-Loaded Platform PDF Guides */}
          <div className="space-y-3 lg:col-span-6">
            <div className="text-xs font-medium text-zinc-300">
              Or Analyze Uploaded Platform PDF Guides Directly
            </div>
            {bundledDocs.map((doc) => {
              const active = !selectedFile && selectedBundledId === doc.id;
              return (
                <div
                  key={doc.id}
                  className={`border p-3.5 transition-colors ${
                    active
                      ? 'border-orange-500 bg-orange-500/10'
                      : 'border-[#232832] bg-[#0D1014] hover:border-[#374050]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-orange-400" />
                        <span className="truncate">{doc.title}</span>
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">{doc.description}</p>
                      <div className="mt-1.5 font-mono text-[11px] text-zinc-500">
                        PDF · {doc.pages} pages
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          setSelectedFile(null);
                          setSelectedBundledId(doc.id);
                          runAnalysis(doc.id);
                        }}
                        className="border border-orange-500/50 bg-orange-600/20 px-2.5 py-1 text-xs font-medium text-orange-300 transition-colors hover:bg-orange-600 hover:text-white disabled:opacity-50 whitespace-nowrap"
                      >
                        Analyze PDF
                      </button>
                      <a
                        href={doc.publicUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 whitespace-nowrap"
                      >
                        Open PDF <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Grounded Question Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runAnalysis();
          }}
          className="mt-5 space-y-3 border-t border-[#1E232C] pt-4"
        >
          <label htmlFor="doc-question-input" className="block text-xs font-medium text-zinc-300">
            Ask a Question Grounded in the Selected File (Optional)
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              id="doc-question-input"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. Extract all risk thresholds, slippage assumptions, and Paper-to-Live graduation gates..."
              className="flex-1 border border-[#2A303C] bg-[#0B0D10] px-3.5 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || (!selectedFile && !selectedBundledId)}
              className="inline-flex items-center justify-center gap-2 bg-orange-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5" />
              {loading ? 'Analyzing Document...' : 'Analyze Document'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuestion(q)}
                className="border border-[#232832] bg-[#0D1014] px-2.5 py-1 text-left text-[11px] text-zinc-400 transition-colors hover:border-zinc-500 hover:text-zinc-200"
              >
                {q}
              </button>
            ))}
          </div>
        </form>

        {error && (
          <div role="alert" className="mt-4 border border-red-500/40 bg-red-950/30 px-4 py-3 text-xs text-red-200">
            {error}
          </div>
        )}
      </section>

      {/* Loading Skeleton */}
      {loading && (
        <section className="border border-[#232832] bg-[#12151B] p-5 space-y-3">
          <div className="h-5 w-1/3 animate-pulse bg-[#1E232C]" />
          <div className="h-3 w-full animate-pulse bg-[#1A1F28]" />
          <div className="h-3 w-4/5 animate-pulse bg-[#1A1F28]" />
          <div className="grid grid-cols-1 gap-3 pt-2 md:grid-cols-3">
            <div className="h-20 animate-pulse bg-[#171B22]" />
            <div className="h-20 animate-pulse bg-[#171B22]" />
            <div className="h-20 animate-pulse bg-[#171B22]" />
          </div>
        </section>
      )}

      {/* Grounded Structured Analysis Report */}
      {analysis && !loading && (
        <section className="space-y-5 border border-[#232832] bg-[#12151B] p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1E232C] pb-3">
            <div>
              <h3 className="text-base font-semibold text-zinc-100">{analysis.documentTitle}</h3>
              <div className="mt-0.5 font-mono text-[11px] text-zinc-500">
                Source: {analysis.fileName} · {analysis.mimeType}
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-emerald-400">
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Grounded Extraction Complete
            </span>
          </div>

          {/* Direct Answer & Executive Summary */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="border border-[#1E232C] bg-[#0D1014] p-4">
              <h4 className="text-xs font-semibold text-zinc-300">Executive Summary</h4>
              <p className="mt-2 text-sm leading-relaxed text-zinc-200">{analysis.executiveSummary}</p>
            </div>
            <div className="border border-orange-500/30 bg-orange-500/5 p-4">
              <h4 className="text-xs font-semibold text-orange-300">
                {question.trim() ? 'Direct Answer to Your Question' : 'Primary Workflow Synthesis'}
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-zinc-100">{analysis.directAnswer}</p>
            </div>
          </div>

          {/* Extracted Structured Metrics / Thresholds */}
          {analysis.extractedMetrics.length > 0 && (
            <div>
              <h4 className="mb-2.5 text-xs font-semibold text-zinc-300">
                Extracted Quantitative Metrics, Thresholds &amp; Parameters
              </h4>
              <div className="overflow-x-auto border border-[#1E232C]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#1E232C] bg-[#0D1014] text-zinc-500">
                      <th className="px-4 py-2 font-medium">Metric / Parameter</th>
                      <th className="px-4 py-2 font-medium">Extracted Value</th>
                      <th className="px-4 py-2 font-medium">Context in Document</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1C2028]">
                    {analysis.extractedMetrics.map((m, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2.5 font-medium text-zinc-200">{m.label}</td>
                        <td className="px-4 py-2.5 font-mono text-orange-300 tabular-nums">{m.value}</td>
                        <td className="px-4 py-2.5 text-zinc-400">{m.context}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Key Takeaways & Actionable Rules */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div>
              <h4 className="mb-2 text-xs font-semibold text-zinc-300">Key Takeaways</h4>
              <ul className="space-y-1.5 text-xs leading-relaxed text-zinc-300">
                {analysis.keyTakeaways.map((point, idx) => (
                  <li key={idx}>
                    {idx + 1}. {point}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-semibold text-zinc-300">Actionable Rules &amp; Checklist</h4>
              <ul className="space-y-1.5 text-xs leading-relaxed text-zinc-300">
                {analysis.actionableRules.map((rule, idx) => (
                  <li key={idx}>• {rule}</li>
                ))}
              </ul>
            </div>
          </div>

          {analysis.referencedSections.length > 0 && (
            <div className="border-t border-[#1E232C] pt-3 text-xs text-zinc-500">
              Referenced sections: {analysis.referencedSections.join(' · ')}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
