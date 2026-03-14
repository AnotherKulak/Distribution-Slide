import { describe, expect, it } from 'vitest';
import { areaBetween, normalCdf, normalPdf } from './normal';

describe('normal utilities', () => {
  it('computes the pdf peak near the mean', () => {
    expect(normalPdf(100, 100, 15)).toBeCloseTo(0.026596, 5);
  });

  it('computes the cdf at the mean', () => {
    expect(normalCdf(100, 100, 15)).toBeCloseTo(0.5, 5);
  });

  it('captures almost all probability inside the configured domain', () => {
    expect(areaBetween(40, 160, { mean: 100, sd: 15, minIq: 40, maxIq: 160 })).toBeCloseTo(
      0.999936,
      5,
    );
  });
});
