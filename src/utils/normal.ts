import type { DistributionConfig } from '../types';

const SQRT_TWO = Math.sqrt(2);
const SQRT_TWO_PI = Math.sqrt(2 * Math.PI);

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalPdf(x: number, mean: number, sd: number): number {
  const z = (x - mean) / sd;
  return Math.exp(-0.5 * z * z) / (sd * SQRT_TWO_PI);
}

export function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const absoluteX = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * absoluteX);
  const y =
    1 -
    (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) *
      Math.exp(-absoluteX * absoluteX);
  return sign * y;
}

export function normalCdf(x: number, mean: number, sd: number): number {
  return 0.5 * (1 + erf((x - mean) / (sd * SQRT_TWO)));
}

export function inverseNormalCdf(
  probability: number,
  mean: number,
  sd: number,
  min: number,
  max: number,
): number {
  const target = clamp(probability, 1e-8, 1 - 1e-8);
  let low = min;
  let high = max;

  for (let index = 0; index < 80; index += 1) {
    const midpoint = (low + high) / 2;
    const cdf = normalCdf(midpoint, mean, sd);

    if (cdf < target) {
      low = midpoint;
    } else {
      high = midpoint;
    }
  }

  return (low + high) / 2;
}

export function areaBetween(
  minIq: number,
  maxIq: number,
  config: DistributionConfig,
): number {
  return (
    normalCdf(maxIq, config.mean, config.sd) -
    normalCdf(minIq, config.mean, config.sd)
  );
}

export function truncatedMean(
  minIq: number,
  maxIq: number,
  config: DistributionConfig,
): number {
  const denominator = areaBetween(minIq, maxIq, config);
  if (denominator <= 0) {
    return minIq;
  }

  const alpha = (minIq - config.mean) / config.sd;
  const beta = (maxIq - config.mean) / config.sd;
  const numerator =
    normalPdf(alpha, 0, 1) - normalPdf(beta, 0, 1);

  return config.mean + (config.sd * numerator) / denominator;
}

export function truncatedMedian(config: DistributionConfig): number {
  const minProbability = normalCdf(config.minIq, config.mean, config.sd);
  const maxProbability = normalCdf(config.maxIq, config.mean, config.sd);
  const midpointProbability = minProbability + (maxProbability - minProbability) / 2;

  return inverseNormalCdf(
    midpointProbability,
    config.mean,
    config.sd,
    config.minIq,
    config.maxIq,
  );
}
