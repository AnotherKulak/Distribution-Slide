import type { DistributionConfig, GroupBand } from '../types';
import { normalPdf } from '../utils/normal';

type DistributionChartProps = {
  config: DistributionConfig;
  groups: GroupBand[];
  colors: string[];
};

const CHART_WIDTH = 920;
const CHART_HEIGHT = 320;
const PADDING_X = 28;
const PADDING_Y = 20;

function scaleX(value: number, config: DistributionConfig): number {
  const ratio = (value - config.minIq) / (config.maxIq - config.minIq);
  return PADDING_X + ratio * (CHART_WIDTH - PADDING_X * 2);
}

function buildCurvePath(config: DistributionConfig): string {
  const steps = 120;
  const values = Array.from({ length: steps + 1 }, (_, index) => {
    const iq = config.minIq + ((config.maxIq - config.minIq) * index) / steps;
    return { iq, density: normalPdf(iq, config.mean, config.sd) };
  });
  const peak = Math.max(...values.map((value) => value.density));

  return values
    .map((value, index) => {
      const x = scaleX(value.iq, config);
      const y =
        CHART_HEIGHT -
        PADDING_Y -
        (value.density / peak) * (CHART_HEIGHT - PADDING_Y * 2 - 46);
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(' ');
}

export function DistributionChart({
  config,
  groups,
  colors,
}: DistributionChartProps) {
  const path = buildCurvePath(config);

  return (
    <div className="chart-shell">
      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        className="chart"
        role="img"
        aria-label="IQ distribution chart"
      >
        <defs>
          <linearGradient id="curveGlow" x1="0%" x2="100%" y1="0%" y2="0%">
            <stop offset="0%" stopColor="#f4a261" />
            <stop offset="100%" stopColor="#2a9d8f" />
          </linearGradient>
        </defs>

        {groups.map((group, index) => {
          const x = scaleX(group.minIq, config);
          const width = scaleX(group.maxIq, config) - x;

          return (
            <g key={group.id}>
              <rect
                x={x}
                y={PADDING_Y}
                width={width}
                height={CHART_HEIGHT - PADDING_Y * 2 - 24}
                fill={colors[index % colors.length]}
                fillOpacity="0.2"
              />
              <line
                x1={x}
                x2={x}
                y1={PADDING_Y}
                y2={CHART_HEIGHT - PADDING_Y - 24}
                stroke="rgba(10, 23, 43, 0.18)"
              />
            </g>
          );
        })}

        <path d={path} fill="none" stroke="url(#curveGlow)" strokeWidth="4" strokeLinecap="round" />

        <line
          x1={PADDING_X}
          x2={CHART_WIDTH - PADDING_X}
          y1={CHART_HEIGHT - PADDING_Y - 24}
          y2={CHART_HEIGHT - PADDING_Y - 24}
          stroke="#22313f"
          strokeWidth="2"
        />

        {groups.map((group, index) => {
          const midpoint = (group.minIq + group.maxIq) / 2;
          const x = scaleX(midpoint, config);
          return (
            <g key={`${group.id}-label`}>
              <text x={x} y={CHART_HEIGHT - 18} textAnchor="middle" className="chart-label">
                {group.label}
              </text>
              <text x={x} y={34} textAnchor="middle" className="chart-percent">
                {(group.populationWeight * 100).toFixed(1)}%
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
