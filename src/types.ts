export type DistributionConfig = {
  mean: number;
  sd: number;
  minIq: number;
  maxIq: number;
};

export type GroupBand = {
  id: string;
  label: string;
  minIq: number;
  maxIq: number;
  assignedValue: number;
  populationWeight: number;
};

export type GroupSummary = GroupBand & {
  groupMeanIq: number;
};

export type ValueSummary = {
  assignedValue: number;
  populationWeight: number;
  meanIq: number;
  medianIq: number;
  modeIqs: number[];
  sourceGroupIds: string[];
  sourceGroupLabels: string[];
};

export type ComputedStats = {
  meanIq: number;
  medianIq: number;
  modeIq: number;
  groupSummaries: GroupSummary[];
  valueSummaries: ValueSummary[];
};
