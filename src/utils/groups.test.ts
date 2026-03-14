import { describe, expect, it } from 'vitest';
import {
  buildGroups,
  computeStats,
  createInitialAssignedValues,
  createInitialBoundaries,
  normalizeAssignedValue,
  updateBoundary,
} from './groups';

const config = { mean: 100, sd: 15, minIq: 40, maxIq: 160 };

describe('group utilities', () => {
  it('creates groups whose population weights sum to the configured domain', () => {
    const boundaries = createInitialBoundaries(4, config);
    const groups = buildGroups(boundaries, createInitialAssignedValues(4), config);
    const totalWeight = groups.reduce((sum, group) => sum + group.populationWeight, 0);

    expect(totalWeight).toBeCloseTo(0.999936, 5);
  });

  it('enforces contiguous non-overlapping boundaries', () => {
    const boundaries = [80, 100, 120];
    const updated = updateBoundary(boundaries, 1, 79, config);

    expect(updated[1]).toBe(81);
  });

  it('normalizes assigned values to integers and handles invalid input', () => {
    expect(normalizeAssignedValue(1.6)).toBe(2);
    expect(normalizeAssignedValue(-1.4)).toBe(-1);
    expect(normalizeAssignedValue(Number.NaN)).toBe(0);
  });

  it('keeps median near the configured center for symmetric domains', () => {
    const stats = computeStats(buildGroups([85, 100, 115], [10, 20, 30, 40], config), config);
    expect(stats.medianIq).toBeCloseTo(100, 1);
  });

  it('aggregates non-adjacent groups that share the same integer value', () => {
    const groups = buildGroups([80, 120], [1, 2, 1], config);
    const stats = computeStats(groups, config);
    const summary = stats.valueSummaries.find((entry) => entry.assignedValue === 1);

    expect(summary).toBeDefined();
    expect(summary?.sourceGroupIds).toEqual(['group-1', 'group-3']);
    expect(summary?.populationWeight).toBeCloseTo(
      groups[0].populationWeight + groups[2].populationWeight,
      8,
    );
  });

  it('computes a cross-interval median for a selected integer value', () => {
    const groups = buildGroups([80, 100, 120], [1, 2, 2, 1], config);
    const stats = computeStats(groups, config);
    const summary = stats.valueSummaries.find((entry) => entry.assignedValue === 2);

    expect(summary?.medianIq).toBeCloseTo(100, 1);
  });

  it('returns tied modes for disjoint intervals with the same integer value', () => {
    const groups = buildGroups([85, 115], [1, 2, 1], config);
    const stats = computeStats(groups, config);
    const summary = stats.valueSummaries.find((entry) => entry.assignedValue === 1);

    expect(summary?.modeIqs).toEqual([85, 115]);
  });
});
