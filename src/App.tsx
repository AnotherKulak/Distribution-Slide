import { useMemo, useState } from 'react';
import { DistributionChart } from './components/DistributionChart';
import type { DistributionConfig } from './types';
import {
  buildGroups,
  computeStats,
  createInitialAssignedValues,
  createInitialBoundaries,
  normalizeAssignedValue,
  updateBoundary,
} from './utils/groups';

const distributionConfig: DistributionConfig = {
  mean: 100,
  sd: 15,
  minIq: 40,
  maxIq: 160,
};

const bandColors = ['#f4a261', '#e76f51', '#2a9d8f', '#264653', '#8ab17d', '#e9c46a'];

function formatNumber(value: number): string {
  return value.toFixed(2);
}

function App() {
  const [groupCount, setGroupCount] = useState(4);
  const [boundaries, setBoundaries] = useState<number[]>(
    createInitialBoundaries(4, distributionConfig),
  );
  const [assignedValues, setAssignedValues] = useState<number[]>(
    createInitialAssignedValues(4),
  );

  const groups = useMemo(
    () => buildGroups(boundaries, assignedValues, distributionConfig),
    [assignedValues, boundaries],
  );
  const stats = useMemo(() => computeStats(groups, distributionConfig), [groups]);

  function handleGroupCountChange(nextGroupCount: number) {
    setGroupCount(nextGroupCount);
    setBoundaries(createInitialBoundaries(nextGroupCount, distributionConfig));
    setAssignedValues((current) => {
      const nextValues = createInitialAssignedValues(nextGroupCount);
      return nextValues.map((value, index) => current[index] ?? value);
    });
  }

  function handleAssignedValueChange(groupIndex: number, nextValue: number) {
    setAssignedValues((current) =>
      current.map((value, index) => (index === groupIndex ? nextValue : value)),
    );
  }

  return (
    <main className="app-shell">
      <section className="hero">
        <div>
          <p className="eyebrow">IQ Distribution Grouping</p>
          <h1>Partition a bell curve and inspect weighted outcomes instantly.</h1>
          <p className="lede">
            Standard IQ model: mean {distributionConfig.mean}, standard deviation {distributionConfig.sd},
            displayed across {distributionConfig.minIq}-{distributionConfig.maxIq}.
          </p>
        </div>

        <div className="summary-card">
          <p>Overall IQ distribution</p>
          <dl>
            <div>
              <dt>Mean IQ</dt>
              <dd>{formatNumber(stats.meanIq)}</dd>
            </div>
            <div>
              <dt>Median IQ</dt>
              <dd>{formatNumber(stats.medianIq)}</dd>
            </div>
            <div>
              <dt>Mode IQ</dt>
              <dd>{formatNumber(stats.modeIq)}</dd>
            </div>
            <div>
              <dt>Integer values in use</dt>
              <dd>{stats.valueSummaries.length}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Bell curve</h2>
            <p>Use the group count and boundary sliders to resize contiguous IQ bands.</p>
          </div>

          <label className="group-count">
            <span>Number of groups</span>
            <input
              aria-label="Number of groups"
              type="range"
              min="2"
              max="6"
              step="1"
              value={groupCount}
              onChange={(event) => handleGroupCountChange(Number(event.target.value))}
            />
            <strong>{groupCount}</strong>
          </label>
        </div>

        <DistributionChart config={distributionConfig} groups={groups} colors={bandColors} />

        <div className="sliders">
          {boundaries.map((boundary, index) => (
            <label className="slider-card" key={`boundary-${index}`}>
              <span>{`Boundary ${index + 1}`}</span>
              <input
                aria-label={`Boundary ${index + 1}`}
                type="range"
                min={index === 0 ? distributionConfig.minIq + 1 : boundaries[index - 1] + 1}
                max={
                  index === boundaries.length - 1
                    ? distributionConfig.maxIq - 1
                    : boundaries[index + 1] - 1
                }
                step="1"
                value={boundary}
                onChange={(event) =>
                  setBoundaries((current) =>
                    updateBoundary(current, index, Number(event.target.value), distributionConfig),
                  )
                }
              />
              <strong>{boundary} IQ</strong>
            </label>
          ))}
        </div>
      </section>

      <section className="panel table-panel">
        <div className="panel-header">
          <div>
            <h2>Group assignments</h2>
            <p>Assign an integer category to each contiguous IQ band. Matching integers are analyzed together.</p>
          </div>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Group</th>
                <th>Range</th>
                <th>Population share</th>
                <th>Mean IQ</th>
                <th>Assigned integer</th>
              </tr>
            </thead>
            <tbody>
              {stats.groupSummaries.map((group, index) => (
                <tr key={group.id}>
                  <td>
                    <span
                      className="swatch"
                      style={{ backgroundColor: bandColors[index % bandColors.length] }}
                    />
                    {group.label}
                  </td>
                  <td>{`${group.minIq} - ${group.maxIq}`}</td>
                  <td>{(group.populationWeight * 100).toFixed(2)}%</td>
                  <td>{formatNumber(group.groupMeanIq)}</td>
                  <td>
                    <input
                      aria-label={`${group.label} assigned value`}
                      type="number"
                      inputMode="numeric"
                      step="1"
                      value={group.assignedValue}
                      onChange={(event) =>
                        handleAssignedValueChange(
                          index,
                          normalizeAssignedValue(Number(event.target.value)),
                        )
                      }
                      onBlur={(event) =>
                        handleAssignedValueChange(
                          index,
                          normalizeAssignedValue(Number(event.target.value)),
                        )
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel table-panel">
        <div className="panel-header">
          <div>
            <h2>Assigned integer summaries</h2>
            <p>Each row combines all IQ groups currently assigned the same integer value.</p>
          </div>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Integer value</th>
                <th>Contributing groups</th>
                <th>Population share</th>
                <th>Mean IQ</th>
                <th>Median IQ</th>
                <th>Modal IQs</th>
              </tr>
            </thead>
            <tbody>
              {stats.valueSummaries.map((summary) => (
                <tr key={`value-${summary.assignedValue}`}>
                  <td>{summary.assignedValue}</td>
                  <td>{summary.sourceGroupLabels.join(', ')}</td>
                  <td>{(summary.populationWeight * 100).toFixed(2)}%</td>
                  <td>{formatNumber(summary.meanIq)}</td>
                  <td>{formatNumber(summary.medianIq)}</td>
                  <td>{summary.modeIqs.map((iq) => formatNumber(iq)).join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

export default App;
