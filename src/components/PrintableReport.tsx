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
          DataPulse AI — Analytics Advisory Report
        </h1>
        <div className="mt-1.5 text-xs text-slate-600 tabular-nums">
          Dataset: <span className="font-mono font-semibold text-slate-900">{profile.fileName}</span>{' '}
          · Size: {formatFileSize(profile.fileSizeBytes)} · Generated: {timestamp}
        </div>
      </header>

      <section className="mt-6">
        <h2 className="text-base font-bold text-slate-900 pb-1.5 border-b border-slate-200">
          1. Overview &amp; Data Health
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
            <div className="text-[11px] text-slate-500">Completeness</div>
            <div className="text-lg font-bold">{profile.completenessPct}%</div>
          </div>
          <div className="border border-slate-200 rounded p-2.5">
            <div className="text-[11px] text-slate-500">Duplicate Rows</div>
            <div className="text-lg font-bold">
              {profile.duplicateRowCount.toLocaleString('en-US')}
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
                stats = `${formatNumber(col.numericStats.min)} – ${formatNumber(col.numericStats.max)} · Mean ${formatNumber(col.numericStats.mean)}`;
              } else if (col.topCategories?.length) {
                stats = col.topCategories
                  .slice(0, 2)
                  .map((c) => `${c.value} (${c.percentage}%)`)
                  .join(', ');
              } else if (col.dateStats) {
                stats = `${col.dateStats.minDate} → ${col.dateStats.maxDate}`;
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
              2. Data Cleanup Plan
            </h2>
            <p className="mt-2 text-xs text-slate-800">{report.datasetSummary}</p>
            <div className="mt-3 space-y-2">
              {report.dataQuality.map((item, idx) => (
                <div
                  key={idx}
                  className="border border-slate-200 rounded p-2.5 text-xs print-break-inside-avoid"
                >
                  <div className="font-bold text-slate-900">
                    [{item.severity}] <span className="font-mono">{item.affectedColumns.join(', ')}</span>
                  </div>
                  <p className="mt-0.5 text-slate-700">
                    <strong>Issue:</strong> {item.issue}
                  </p>
                  <p className="mt-0.5 text-slate-900">
                    <strong>Fix:</strong> {item.fixStep}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-6 print-break-before">
            <h2 className="text-base font-bold text-slate-900 pb-1.5 border-b border-slate-200">
              3. Goals &amp; ML Model Rankings
            </h2>
            <div className="mt-3 space-y-4">
              {report.analyticalObjectives.map((obj, idx) => {
                const rec = report.algorithmRecommendations[idx];
                const sorted = rec
                  ? [...rec.rankedAlgorithms].sort((a, b) => a.rank - b.rank)
                  : [];
                return (
                  <div key={idx} className="space-y-2">
                    <div className="print-break-inside-avoid">
                      <h3 className="text-sm font-bold text-slate-900">
                        Goal {idx + 1}: {obj.goalTitle} ({obj.problemType})
                      </h3>
                      <p className="text-xs text-slate-700 mt-0.5">{obj.businessQuestion}</p>
                      <div className="mt-1 text-xs text-slate-600">
                        <strong>Inputs:</strong>{' '}
                        <span className="font-mono">{obj.inputVariables.join(', ')}</span> →{' '}
                        <strong>Target:</strong>{' '}
                        <span className="font-mono">{obj.targetVariable}</span>
                      </div>
                    </div>

                    {sorted.map((algo) => (
                      <div
                        key={algo.rank}
                        className={`border rounded p-2.5 print-break-inside-avoid ${
                          algo.rank === 1 ? 'bg-emerald-50/70 border-emerald-400' : 'border-slate-200'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-900">
                          #{algo.rank}
                          {algo.rank === 1 ? ' Recommended' : ''}: {algo.algorithmName} ({algo.fitLabel})
                        </div>
                        <ul className="mt-1 list-disc pl-4 text-xs text-slate-800 space-y-0.5">
                          {algo.whyItFits.map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                        <p className="mt-1 text-[11px] text-slate-600">
                          <strong>Pros:</strong> {algo.pros} · <strong>Cons:</strong> {algo.cons}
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
              4. Stats &amp; Business Impact
            </h2>
            <div className="mt-3 space-y-2">
              {report.statisticalTechniques.map((t, idx) => (
                <div
                  key={idx}
                  className="border border-slate-200 rounded p-2.5 print-break-inside-avoid text-xs"
                >
                  <div className="font-bold text-slate-900">
                    {t.techniqueName} ({t.columnsToAnalyze.join(', ')})
                  </div>
                  <p className="mt-0.5 text-slate-700">{t.insightGained}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 text-xs space-y-2">
              <div className="font-bold text-slate-900">Real-World Applications</div>
              <ul className="list-disc pl-5 space-y-1">
                {report.businessImpactAndRisks.applications.map((a, idx) => (
                  <li key={idx}>{a}</li>
                ))}
              </ul>

              <div className="font-bold text-slate-900 pt-2">Expected Outcomes</div>
              <ul className="list-disc pl-5 space-y-1">
                {report.businessImpactAndRisks.expectedOutcomes.map((o, idx) => (
                  <li key={idx}>{o}</li>
                ))}
              </ul>

              <div className="font-bold text-slate-900 pt-2">Limitations &amp; Risks</div>
              <ul className="list-disc pl-5 space-y-1">
                {report.businessImpactAndRisks.limitationsAndRisks.map((r, idx) => (
                  <li key={idx}>{r}</li>
                ))}
              </ul>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
