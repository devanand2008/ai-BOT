import React, { useMemo, useState } from 'react';
import { EquityPoint } from '../quant/types';

interface EquityCurveChartProps {
  data: EquityPoint[];
  height?: number;
  title?: string;
  subtitle?: string;
}

export const EquityCurveChart: React.FC<EquityCurveChartProps> = ({
  data,
  height = 290,
  title = 'Equity Curve & Drawdown vs SPY Benchmark',
  subtitle = 'Closed-bar net equity after slippage & commissions',
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const chart = useMemo(() => {
    if (!data || data.length < 2) return null;
    const width = 820;
    const eqHeight = Math.round(height * 0.66);
    const ddHeight = Math.round(height * 0.24);
    const gap = 18;
    const totalH = eqHeight + gap + ddHeight + 28;
    const padL = 62;
    const padR = 16;
    const padT = 14;
    const plotW = width - padL - padR;

    const eqVals = data.flatMap((d) => [d.equity, d.spyBenchmark]);
    const minEq = Math.min(...eqVals) * 0.992;
    const maxEq = Math.max(...eqVals) * 1.008;
    const eqRange = Math.max(1, maxEq - minEq);

    const minDd = Math.min(-2, ...data.map((d) => d.drawdownPct));
    const ddRange = Math.max(2, Math.abs(minDd) * 1.15);

    const xFor = (i: number) => padL + (i / (data.length - 1)) * plotW;
    const yEq = (v: number) => padT + (1 - (v - minEq) / eqRange) * (eqHeight - padT - 6);
    const ddTop = eqHeight + gap;
    const yDd = (v: number) => ddTop + (Math.abs(Math.min(0, v)) / ddRange) * ddHeight;

    const eqPoints = data.map((d, i) => `${xFor(i).toFixed(1)},${yEq(d.equity).toFixed(1)}`).join(' ');
    const spyPoints = data.map((d, i) => `${xFor(i).toFixed(1)},${yEq(d.spyBenchmark).toFixed(1)}`).join(' ');
    const eqArea = `M ${xFor(0).toFixed(1)},${eqHeight - 6} L ${data
      .map((d, i) => `${xFor(i).toFixed(1)},${yEq(d.equity).toFixed(1)}`)
      .join(' L ')} L ${xFor(data.length - 1).toFixed(1)},${eqHeight - 6} Z`;

    const ddArea = `M ${xFor(0).toFixed(1)},${ddTop} L ${data
      .map((d, i) => `${xFor(i).toFixed(1)},${yDd(d.drawdownPct).toFixed(1)}`)
      .join(' L ')} L ${xFor(data.length - 1).toFixed(1)},${ddTop} Z`;

    const yTicks = [0, 0.33, 0.66, 1].map((t) => {
      const val = minEq + t * eqRange;
      return { val, y: yEq(val) };
    });

    const xTickCount = Math.min(5, data.length);
    const xTicks = Array.from({ length: xTickCount }, (_, idx) => {
      const dataIdx = Math.round((idx / (xTickCount - 1)) * (data.length - 1));
      return { x: xFor(dataIdx), label: data[dataIdx].date };
    });

    return {
      width,
      totalH,
      eqHeight,
      ddTop,
      ddHeight,
      padL,
      plotW,
      eqPoints,
      spyPoints,
      eqArea,
      ddArea,
      yTicks,
      xTicks,
      minDd,
      xFor,
      yEq,
      yDd,
    };
  }, [data, height]);

  if (!chart) {
    return (
      <div className="border border-[#232832] bg-[#12151B] p-6 text-sm text-zinc-400">
        No equity snapshots recorded yet. Run a backtest or 1-hour paper cycle to plot performance.
      </div>
    );
  }

  const activePoint = hoverIdx !== null ? data[hoverIdx] : data[data.length - 1];
  const alphaDollars = activePoint.equity - activePoint.spyBenchmark;

  return (
    <div className="border border-[#232832] bg-[#12151B] p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-4 border-b border-[#1E232C] pb-3">
        <div>
          <h3 className="text-base font-semibold tracking-tight text-zinc-100">{title}</h3>
          <p className="mt-0.5 text-xs text-zinc-400">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-xs tabular-nums">
          <span className="text-zinc-400">{activePoint.date}</span>
          <span className="text-orange-400">
            Bot ${activePoint.equity.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className="text-zinc-400">
            SPY ${activePoint.spyBenchmark.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
          <span className={alphaDollars >= 0 ? 'text-emerald-400' : 'text-red-400'}>
            Alpha {alphaDollars >= 0 ? '+' : ''}${alphaDollars.toFixed(0)}
          </span>
          <span className="text-red-400">DD {activePoint.drawdownPct.toFixed(2)}%</span>
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${chart.width} ${chart.totalH}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label={title}
          onMouseLeave={() => setHoverIdx(null)}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * chart.width;
            const ratio = Math.max(0, Math.min(1, (relX - chart.padL) / chart.plotW));
            setHoverIdx(Math.round(ratio * (data.length - 1)));
          }}
        >
          <defs>
            <linearGradient id="eqOrangeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F97316" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#F97316" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y Labels */}
          {chart.yTicks.map((t, idx) => (
            <g key={idx}>
              <line
                x1={chart.padL}
                x2={chart.width - 16}
                y1={t.y}
                y2={t.y}
                stroke="#1F242E"
                strokeWidth="1"
              />
              <text
                x={chart.padL - 8}
                y={t.y + 3.5}
                textAnchor="end"
                className="fill-zinc-500 font-mono text-[10px]"
              >
                ${(t.val / 1000).toFixed(1)}k
              </text>
            </g>
          ))}

          {/* SPY Buy-and-Hold Benchmark */}
          <polyline
            fill="none"
            stroke="#64748B"
            strokeWidth="1.4"
            strokeDasharray="4 4"
            points={chart.spyPoints}
          />

          {/* Bot Equity Area & Curve */}
          <path d={chart.eqArea} fill="url(#eqOrangeGrad)" />
          <polyline fill="none" stroke="#F97316" strokeWidth="2.1" points={chart.eqPoints} />

          {/* Drawdown Baseline & Underwater Fill */}
          <line
            x1={chart.padL}
            x2={chart.width - 16}
            y1={chart.ddTop}
            y2={chart.ddTop}
            stroke="#272D38"
            strokeWidth="1"
          />
          <text
            x={chart.padL - 8}
            y={chart.ddTop + 4}
            textAnchor="end"
            className="fill-zinc-500 font-mono text-[9.5px]"
          >
            0.0%
          </text>
          <text
            x={chart.padL - 8}
            y={chart.ddTop + chart.ddHeight}
            textAnchor="end"
            className="fill-red-400/80 font-mono text-[9.5px]"
          >
            {chart.minDd.toFixed(1)}%
          </text>
          <path d={chart.ddArea} fill="#DC2626" fillOpacity="0.32" stroke="#DC2626" strokeWidth="1" />

          {/* X Axis Dates */}
          {chart.xTicks.map((t, idx) => (
            <text
              key={idx}
              x={t.x}
              y={chart.totalH - 5}
              textAnchor={idx === 0 ? 'start' : idx === chart.xTicks.length - 1 ? 'end' : 'middle'}
              className="fill-zinc-500 font-mono text-[10px]"
            >
              {t.label}
            </text>
          ))}

          {/* Hover Crosshair */}
          {hoverIdx !== null && (
            <g>
              <line
                x1={chart.xFor(hoverIdx)}
                x2={chart.xFor(hoverIdx)}
                y1={10}
                y2={chart.ddTop + chart.ddHeight}
                stroke="#F97316"
                strokeOpacity="0.55"
                strokeDasharray="3 3"
              />
              <circle
                cx={chart.xFor(hoverIdx)}
                cy={chart.yEq(data[hoverIdx].equity)}
                r="4"
                fill="#F97316"
                stroke="#0B0D10"
                strokeWidth="1.5"
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};
