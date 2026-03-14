import type {
  ComputedStats,
  DistributionConfig,
  GroupBand,
  GroupSummary,
  ValueSummary,
} from '../types';
import {
  areaBetween,
  clamp,
  inverseNormalCdf,
  normalCdf,
  normalPdf,
  truncatedMean,
} from './normal';

export const MIN_GROUP_WIDTH = 1;

export function createInitialBoundaries(
  groupCount: number,
  config: DistributionConfig,
): number[] {
  const interiorBoundaryCount = Math.max(groupCount - 1, 0);
  const totalProbability =
    normalCdf(config.maxIq, config.mean, config.sd) -
    normalCdf(config.minIq, config.mean, config.sd);
  const startProbability = normalCdf(config.minIq, config.mean, config.sd);

  return Array.from({ length: interiorBoundaryCount }, (_, index) => {
    const share = (index + 1) / groupCount;
    const targetProbability = startProbability + totalProbability * share;
    return Math.round(
      inverseNormalCdf(
        targetProbability,
        config.mean,
        config.sd,
        config.minIq,
        config.maxIq,
      ),
    );
  });
}

export function createInitialAssignedValues(groupCount: number): number[] {
  return Array.from({ length: groupCount }, (_, index) => index + 1);
}

export function normalizeAssignedValue(nextValue: number): number {
  if (!Number.isFinite(nextValue)) {
    return 0;
  }

  return Math.round(nextValue);
}

export function sanitizeBoundaries(
  candidateBoundaries: number[],
  config: DistributionConfig,
): number[] {
  return candidateBoundaries.map((boundary, index, list) => {
    const previous = index === 0 ? config.minIq + MIN_GROUP_WIDTH : list[index - 1] + MIN_GROUP_WIDTH;
    const next =
      index === list.length - 1
        ? config.maxIq - MIN_GROUP_WIDTH
        : list[index + 1] - MIN_GROUP_WIDTH;

    return Math.round(clamp(boundary, previous, next));
  });
}

export function updateBoundary(
  boundaries: number[],
  boundaryIndex: number,
  nextValue: number,
  config: DistributionConfig,
): number[] {
  const updated = [...boundaries];
  const min = boundaryIndex === 0 ? config.minIq + MIN_GROUP_WIDTH : boundaries[boundaryIndex - 1] + MIN_GROUP_WIDTH;
  const max =
    boundaryIndex === boundaries.length - 1
      ? config.maxIq - MIN_GROUP_WIDTH
      : boundaries[boundaryIndex + 1] - MIN_GROUP_WIDTH;
  updated[boundaryIndex] = Math.round(clamp(nextValue, min, max));
  return updated;
}

export function buildGroups(
  boundaries: number[],
  assignedValues: number[],
  config: DistributionConfig,
): GroupBand[] {
  const edges = [config.minIq, ...boundaries, config.maxIq];

  return edges.slice(0, -1).map((minIq, index) => {
    const maxIq = edges[index + 1];
    const populationWeight = areaBetween(minIq, maxIq, config);

    return {
      id: `group-${index + 1}`,
      label: `Group ${index + 1}`,
      minIq,
      maxIq,
      assignedValue: assignedValues[index] ?? 0,
      populationWeight,
    };
  });
}

export function computeStats(
  groups: GroupBand[],
  config: DistributionConfig,
): ComputedStats {
  const totalWeight = groups.reduce((sum, group) => sum + group.populationWeight, 0);
  const safeWeight = totalWeight || 1;
  const groupSummaries: GroupSummary[] = groups.map((group) => {
    const groupMeanIq = truncatedMean(group.minIq, group.maxIq, config);

    return {
      ...group,
      groupMeanIq,
    };
  });

  const meanIq =
    groupSummaries.reduce(
      (sum, group) => sum + group.groupMeanIq * group.populationWeight,
      0,
    ) / safeWeight;

  const medianIq = computeWeightedMedianIq(config);
  const modeIq = clamp(config.mean, config.minIq, config.maxIq);
  const valueSummaries = computeValueSummaries(groupSummaries, config);

  return {
    meanIq,
    medianIq,
    modeIq,
    groupSummaries,
    valueSummaries,
  };
}

export function computeValueSummaries(
  groups: GroupSummary[],
  config: DistributionConfig,
): ValueSummary[] {
  const groupsByValue = new Map<number, GroupSummary[]>();

  for (const group of groups) {
    const list = groupsByValue.get(group.assignedValue) ?? [];
    list.push(group);
    groupsByValue.set(group.assignedValue, list);
  }

  return [...groupsByValue.entries()]
    .sort((left, right) => left[0] - right[0])
    .map(([assignedValue, valueGroups]) =>
      computeValueSummary(assignedValue, valueGroups.sort((a, b) => a.minIq - b.minIq), config),
    );
}

function computeValueSummary(
  assignedValue: number,
  groups: GroupSummary[],
  config: DistributionConfig,
): ValueSummary {
  const populationWeight = groups.reduce((sum, group) => sum + group.populationWeight, 0);
  const safeWeight = populationWeight || 1;
  const meanIq =
    groups.reduce((sum, group) => sum + group.groupMeanIq * group.populationWeight, 0) / safeWeight;

  return {
    assignedValue,
    populationWeight,
    meanIq,
    medianIq: computeSelectedMedianIq(groups, populationWeight, config),
    modeIqs: computeSelectedModes(groups, config),
    sourceGroupIds: groups.map((group) => group.id),
    sourceGroupLabels: groups.map((group) => group.label),
  };
}

function computeSelectedMedianIq(
  groups: GroupSummary[],
  totalSelectedWeight: number,
  config: DistributionConfig,
): number {
  if (totalSelectedWeight <= 0) {
    return config.minIq;
  }

  const targetWeight = totalSelectedWeight / 2;
  let accumulatedWeight = 0;

  for (const group of groups) {
    const nextWeight = accumulatedWeight + group.populationWeight;
    if (targetWeight <= nextWeight) {
      const intervalStartProbability = normalCdf(group.minIq, config.mean, config.sd);
      return inverseNormalCdf(
        intervalStartProbability + (targetWeight - accumulatedWeight),
        config.mean,
        config.sd,
        group.minIq,
        group.maxIq,
      );
    }

    accumulatedWeight = nextWeight;
  }

  return groups.at(-1)?.maxIq ?? config.maxIq;
}

function computeSelectedModes(
  groups: GroupSummary[],
  config: DistributionConfig,
): number[] {
  const candidates = groups.map((group) => {
    const iq =
      group.minIq <= config.mean && config.mean <= group.maxIq
        ? config.mean
        : Math.abs(group.minIq - config.mean) <= Math.abs(group.maxIq - config.mean)
          ? group.minIq
          : group.maxIq;

    return {
      iq,
      density: normalPdf(iq, config.mean, config.sd),
    };
  });

  const maxDensity = Math.max(...candidates.map((candidate) => candidate.density));
  const epsilon = 1e-12;

  return [...new Set(
    candidates
      .filter((candidate) => Math.abs(candidate.density - maxDensity) < epsilon)
      .map((candidate) => candidate.iq),
  )].sort((left, right) => left - right);
}

export function computeWeightedMedianIq(config: DistributionConfig): number {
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
