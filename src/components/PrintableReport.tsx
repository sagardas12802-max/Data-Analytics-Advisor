import React from 'react';
import { AdvisoryReport, DatasetProfile } from '../types/analytics';
import { formatFileSize, formatNumber } from '../utils/dataProfiler';

interface PrintableReportProps {
  profile: DatasetProfile;
  report: AdvisoryReport | null;
}

export const PrintableReport: React.FC<PrintableReportProps> = ({ profile, report }) => {
  const timestamp = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <div className="hidden print-only bg-white text-slate-900 text-sm leading-relaxed">
      <header className="pb-4 border-b-2 border-slate-900">
        <h1 className="text-2xl font-bold text-slate-900">
          AI-Powered Data Analytics Advisory Report
        </h1>
        <div className="mt-1.5 text-xs text-slate-600 tabular-nums">
          Dataset: <span className="font-mono font-semibold text-slate-900">{profile.fileName}</span>{' '}
          · Size: {formatFileSize(profile.fileSizeBytes)} · Generated: {timestamp}
        </div>
        {report?.datasetSummary?.inferredDomain && (
          <div className="mt-1 text-xs text-slate-600">
            Detected Domain:{' '}
            <strong className="text-slate-900">{report.datasetSummary.inferredDomain}</strong>
          </div>
        )}
      </header>

      {/* Section 1: Data Health Summary */}
      <section className="mt-6">
        <h2 className="text-base font-bold text-slate-900 pb-1.5 border-b border-slate-200">
          1. Data Health Summary
        </h2>
        <div className="mt-3 grid grid-cols-4 gap-3 tabular-nums">
          <div className="border border-slate-200 rounded p-2.5">
            <div className="text-[11px] text-slate-500">Total Rows</div>
            <div className="text-lg font-bold">{profile.totalRows.toLocaleString('en-US')}</div>
          </div>
          <div className="border border-slate-200 rounded p-2.5">
            <div className="text-[11px] text-slate-500">Total Columns</div>
            <div className="text-lg font-bold">{profile.totalColumns}</div>
          </div>
          <div className="border border-slate-200 rounded p-2.5">
            <div className="text-[11px] text-slate-500">Data Health Score</div>
            <div className="text-lg font-bold">{profile.dataHealthScore}%</div>
          </div>
          <div className="border border-slate-200 rounded p-2.5">
            <div className="text-[11px] text-slate-500">Missing Cells</div>
            <div className="text-lg font-bold">
              {profile.totalMissingCells.toLocaleString('en-US')}
            </div>
          </div>
        </div>

        <table className="w-full mt-4 border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 text-left">
              <th className="py-1.5 px-2">Column</th>
              <th className="py-1.5 px-2">Type</th>
              <th className="py-1.5 px-2 text-right">Missing %</th>
              <th className="py-1.5 px-2 text-right">Unique</th>
              <th className="py-1.5 px-2">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {profile.columns.map((col) => {
              let stats = '—';
              if (col.numericStats) {
                stats = `Range ${formatNumber(col.numericStats.min)} to ${formatNumber(col.numericStats.max)} · Avg ${formatNumber(col.numericStats.mean)}`;
              } else if (col.topCategories?.length) {
                stats = col.topCategories
                  .slice(0, 2)
                  .map((c) => `${c.value} (${c.percentage}%)`)
                  .join(', ');
              } else if (col.dateStats) {
                stats = `${col.dateStats.minDate} to ${col.dateStats.maxDate}`;
              } else if (col.textStats) {
                stats = `Avg ${col.textStats.avgLength} chars`;
              }
              return (
                <tr key={col.name}>
                  <td className="py-1.5 px-2 font-mono font-medium">{col.name}</td>
                  <td className="py-1.5 px-2">{col.inferredType}</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{col.missingPct}%</td>
                  <td className="py-1.5 px-2 text-right tabular-nums">{col.uniqueCount}</td>
                  <td className="py-1.5 px-2">{stats}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {report && (
        <>
          <section className="mt-6 print-break-before">
            <h2 className="text-base font-bold text-slate-900 pb-1.5 border-b border-slate-200">
              2. Data Cleanup &amp; Prep
            </h2>
            <p className="mt-2 text-xs text-slate-800">{report.dataCleanupPlan.overallAssessment}</p>
            <div className="mt-3 grid grid-cols-2 gap-4 text-xs">
              <div className="border border-slate-200 rounded p-3">
                <div className="font-bold text-slate-900 mb-1">Issues Found</div>
                <ul className="list-disc pl-4 space-y-1">
                  {report.dataCleanupPlan.issuesFoundSummary.map((i, idx) => (
                    <li key={idx}>{i}</li>
                  ))}
                </ul>
              </div>
              <div className="border border-slate-200 rounded p-3">
                <div className="font-bold text-slate-900 mb-1">Simple Fix Steps</div>
                <ul className="list-disc pl-4 space-y-1">
                  {report.dataCleanupPlan.simpleFixStepsSummary.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <section className="mt-6 print-break-before">
            <h2 className="text-base font-bold text-slate-900 pb-1.5 border-b border-slate-200">
              3. Business Goals &amp; Ranked ML Models
            </h2>
            <div className="mt-3 space-y-4">
              {report.analyticalObjectives.map((obj, idx) => {
                const sorted = [...obj.rankedAlgorithms].sort((a, b) => a.rank - b.rank);
                return (
                  <div key={obj.id || idx} className="space-y-2">
                    <div className="print-break-inside-avoid">
                      <h3 className="text-sm font-bold text-slate-900">
                        Goal {idx + 1}: {obj.title} ({obj.problemType})
                      </h3>
                      <p className="text-xs text-slate-700 mt-0.5">{obj.plainEnglishGoal}</p>
                      <div className="mt-1 text-xs text-slate-600">
                        <strong>Target:</strong>{' '}
                        <span className="font-mono">{obj.targetVariable}</span> ·{' '}
                        <strong>Key Factors:</strong>{' '}
                        <span className="font-mono">{obj.inputFeatures.join(', ')}</span>
                      </div>
                    </div>

                    {sorted.map((algo) => (
                      <div
                        key={algo.rank}
                        className={`border rounded p-2.5 print-break-inside-avoid ${
                          algo.rank === 1 ? 'bg-blue-50/70 border-blue-300' : 'border-slate-200'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-900">
                          #{algo.rank}
                          {algo.rank === 1 ? ' Best Choice' : ''}: {algo.name} ({algo.family})
                        </div>
                        <p className="mt-1 text-xs text-slate-800">{algo.plainEnglishWhy}</p>
                        <p className="mt-0.5 text-[11px] text-slate-600">
                          {algo.technicalJustification}
                        </p>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="mt-6 print-break-before">
            <h2 className="text-base font-bold text-slate-900 pb-1.5 border-b border-slate-200">
              4. Statistical Checks &amp; Business Impact
            </h2>
            <div className="mt-3 space-y-2">
              {report.statisticalTechniques.map((t, idx) => (
                <div
                  key={idx}
                  className="border border-slate-200 rounded p-2.5 print-break-inside-avoid text-xs"
                >
                  <div className="font-bold text-slate-900">
                    {t.techniqueName} ({t.category})
                  </div>
                  <p className="mt-0.5 text-slate-700">{t.plainEnglishPurpose}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 text-xs space-y-2">
              <div className="font-bold text-slate-900">Expected KPIs</div>
              <ul className="list-disc pl-5 space-y-1">
                {report.businessImpactAndLimitations.expectedKpis.map((k, idx) => (
                  <li key={idx}>
                    <strong>{k.metricName}:</strong> {k.targetDirection} ({k.measurementApproach})
                  </li>
                ))}
              </ul>

              <div className="font-bold text-slate-900 pt-2">Watch-Outs &amp; Risks</div>
              <ul className="list-disc pl-5 space-y-1">
                {report.businessImpactAndLimitations.limitationsAndRisks.map((r, idx) => (
                  <li key={idx}>
                    <strong>
                      [{r.severity}] {r.riskTitle}:
                    </strong>{' '}
                    {r.description} <em>Mitigation:</em> {r.mitigation}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
