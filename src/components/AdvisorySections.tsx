import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  AdvisoryReport,
  AnalyticalObjective,
  ObjectiveAlgorithms,
  RankedAlgorithmItem,
  SeverityLevel,
} from '../types/analytics';

const SEVERITY_BADGE_CLASS: Record<SeverityLevel, string> = {
  High: 'bg-red-50 text-red-700 border-red-200',
  Medium: 'bg-amber-50 text-amber-800 border-amber-200',
  Low: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const AdvisoryLoadingState: React.FC<{ sectionLabel: string }> = ({
  sectionLabel,
}) => (
  <div aria-busy="true" aria-label={`Loading ${sectionLabel}`} className="space-y-6">
    <div className="bg-white border border-slate-200 rounded-xl p-6 flex items-center gap-3.5">
      <Loader2 className="w-5 h-5 text-emerald-600 animate-spin shrink-0" aria-hidden="true" />
      <div>
        <h2 className="text-sm font-semibold text-slate-900">
          Generating {sectionLabel}...
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Running ultra-fast schema analysis via Gemini Flash Lite.
        </p>
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      {[0, 1, 2].map((idx) => (
        <div key={idx} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="h-4 w-32 bg-slate-200 rounded skeleton-pulse" />
          <div className="h-3.5 w-full bg-slate-100 rounded skeleton-pulse" />
          <div className="h-3.5 w-4/5 bg-slate-100 rounded skeleton-pulse" />
        </div>
      ))}
    </div>
  </div>
);

export const AdvisoryErrorState: React.FC<{
  message: string;
  onRetry: () => void;
  compact?: boolean;
}> = ({ message, onRetry, compact = false }) => (
  <div
    role="alert"
    className={`bg-red-50/70 border border-red-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
      compact ? 'px-5 py-3.5' : 'p-6'
    }`}
  >
    <div className="flex items-start gap-3">
      <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
      <div>
        <h2 className="text-sm font-semibold text-slate-900">
          AI Analysis Interrupted
        </h2>
        <p className="mt-0.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
          {message}
        </p>
      </div>
    </div>
    <button
      type="button"
      onClick={onRetry}
      className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
    >
      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Retry AI Analysis</span>
    </button>
  </div>
);

/* -------------------------------------------------------------------------- */
/* Section 2: Data Cleanup Plan                                               */
/* -------------------------------------------------------------------------- */
export const DataCleanupView: React.FC<{ report: AdvisoryReport }> = ({ report }) => {
  const [severityFilter, setSeverityFilter] = useState<'All' | SeverityLevel>('All');

  const counts = useMemo(() => {
    const map: Record<string, number> = {
      All: report.dataQuality.length,
      High: 0,
      Medium: 0,
      Low: 0,
    };
    for (const item of report.dataQuality) {
      map[item.severity] = (map[item.severity] ?? 0) + 1;
    }
    return map;
  }, [report.dataQuality]);

  const filteredIssues = useMemo(() => {
    if (severityFilter === 'All') return report.dataQuality;
    return report.dataQuality.filter((i) => i.severity === severityFilter);
  }, [report.dataQuality, severityFilter]);

  return (
    <div className="space-y-6">
      {/* Side-by-Side Issues Found vs Simple Fix Steps */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <p className="text-sm text-slate-700 leading-relaxed max-w-4xl">
          {report.datasetSummary}
        </p>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-xl bg-amber-50/60 border border-amber-200 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span>Issues Found</span>
            </div>
            <ul className="mt-3 space-y-2 text-sm text-slate-800">
              {report.dataQuality.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-amber-700 font-bold mt-0.5">•</span>
                  <span className="leading-relaxed">
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      [{item.affectedColumns.join(', ')}]
                    </span>{' '}
                    {item.issue}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>Simple Fix Steps</span>
            </div>
            <ul className="mt-3 space-y-2 text-sm text-slate-800">
              {report.dataQuality.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono text-xs font-semibold text-emerald-700 mt-1">
                    {idx + 1}.
                  </span>
                  <span className="leading-relaxed">{item.fixStep}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Filterable Action List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            Column Cleanup Actions ({filteredIssues.length})
          </h2>

          <div
            role="group"
            aria-label="Filter cleanup actions by priority"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
          >
            {(['All', 'High', 'Medium', 'Low'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setSeverityFilter(level)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  severityFilter === level
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {level} ({counts[level] ?? 0})
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-200">
          {filteredIssues.map((item, idx) => (
            <div key={idx} className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {item.affectedColumns.map((col) => (
                    <span
                      key={col}
                      className="px-2 py-0.5 text-xs font-mono font-semibold bg-slate-100 text-slate-900 border border-slate-200 rounded"
                    >
                      {col}
                    </span>
                  ))}
                </div>
                <span
                  className={`inline-block px-2.5 py-0.5 text-xs font-medium border rounded-md ${SEVERITY_BADGE_CLASS[item.severity]}`}
                >
                  {item.severity} Priority
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-xs font-semibold text-slate-500 block mb-1">
                    Issue Found
                  </span>
                  <p className="text-slate-700 leading-relaxed">{item.issue}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 block mb-1">
                    Recommended Fix
                  </span>
                  <p className="text-slate-900 leading-relaxed">{item.fixStep}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Section 3: Goals & Variables (Visual Input -> Target Flow)                 */
/* -------------------------------------------------------------------------- */
export const GoalsVariablesView: React.FC<{
  report: AdvisoryReport;
  onJumpToModels: () => void;
}> = ({ report, onJumpToModels }) => {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Analytical Goals &amp; Visual Input → Target Flow
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            See exactly which spreadsheet columns feed into each prediction target.
          </p>
        </div>
        <button
          type="button"
          onClick={onJumpToModels}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <span>Compare ML Model Rankings</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-5">
        {report.analyticalObjectives.map((goal: AnalyticalObjective, idx: number) => (
          <article key={idx} className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-bold text-slate-900">
                {String(idx + 1).padStart(2, '0')}. {goal.goalTitle}
              </h3>
              <span className="px-2.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 rounded-md">
                {goal.problemType}
              </span>
            </div>

            <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-4xl">
              {goal.businessQuestion}
            </p>

            {/* Visual Input Features -> Target Variable Flow */}
            <div className="mt-5 pt-5 border-t border-slate-100">
              <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                {/* Left: Input Features */}
                <div className="flex-1 rounded-xl bg-slate-50 border border-slate-200 p-4">
                  <div className="text-[11px] font-semibold text-slate-500 mb-2">
                    Input Features ({goal.inputVariables.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {goal.inputVariables.map((col) => (
                      <span
                        key={col}
                        className="inline-block px-2.5 py-1 text-xs font-mono bg-white text-slate-800 border border-slate-200 rounded-md"
                      >
                        {col}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Arrow Connector */}
                <div className="flex items-center justify-center shrink-0 py-1 lg:py-0">
                  <div className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center rotate-90 lg:rotate-0">
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </div>
                </div>

                {/* Right: Target Variable */}
                <div className="lg:w-[280px] shrink-0 rounded-xl bg-emerald-50 border border-emerald-300 p-4">
                  <div className="text-[11px] font-semibold text-emerald-800 mb-1.5">
                    Target Variable (Predict)
                  </div>
                  <div className="inline-block px-3 py-1.5 text-xs font-mono font-bold bg-white text-emerald-900 border border-emerald-200 rounded-lg break-all">
                    {goal.targetVariable}
                  </div>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Section 4: Interactive Side-by-Side ML Model Comparison Cards              */
/* -------------------------------------------------------------------------- */
const ModelComparisonCard: React.FC<{ algo: RankedAlgorithmItem }> = ({ algo }) => {
  const [showProsCons, setShowProsCons] = useState(algo.rank === 1);
  const isWinner = algo.rank === 1;

  return (
    <div
      className={`rounded-xl p-5 flex flex-col justify-between transition-colors ${
        isWinner
          ? 'bg-gradient-to-b from-emerald-50/70 to-white border-2 border-emerald-500 ring-1 ring-amber-400/40'
          : 'bg-white border border-slate-200'
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-md tabular-nums ${
              isWinner
                ? 'bg-emerald-700 text-white'
                : 'bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            {isWinner && <Award className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />}
            <span>{isWinner ? '#1 Recommended' : `#${algo.rank} Alternative`}</span>
          </span>

          <span className="text-[11px] font-medium text-slate-600 truncate">
            {algo.fitLabel}
          </span>
        </div>

        <h4 className="mt-3 text-base font-bold text-slate-900">{algo.algorithmName}</h4>

        {/* Bulleted Why It Fits */}
        <div className="mt-3">
          <div className="text-[11px] font-semibold text-slate-500 mb-1.5">Why It Fits</div>
          <ul className="space-y-1.5 text-xs text-slate-700">
            {algo.whyItFits.map((bullet, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span
                  className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${
                    isWinner ? 'bg-emerald-600' : 'bg-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="leading-relaxed">{bullet}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Collapsible Pros & Cons */}
      <div className="mt-4 pt-3 border-t border-slate-200/80">
        <button
          type="button"
          onClick={() => setShowProsCons((prev) => !prev)}
          aria-expanded={showProsCons}
          className="w-full flex items-center justify-between text-xs font-semibold text-slate-700 hover:text-slate-900 py-1"
        >
          <span>{showProsCons ? 'Hide Pros & Cons' : 'Show Pros & Cons'}</span>
          {showProsCons ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          )}
        </button>

        {showProsCons && (
          <div className="mt-2.5 space-y-2 text-xs">
            <div className="rounded-lg bg-emerald-50/70 border border-emerald-200/70 p-2.5">
              <span className="font-semibold text-emerald-900 block">Pros</span>
              <span className="text-slate-700 leading-relaxed">{algo.pros}</span>
            </div>
            <div className="rounded-lg bg-amber-50/70 border border-amber-200/70 p-2.5">
              <span className="font-semibold text-amber-900 block">Cons</span>
              <span className="text-slate-700 leading-relaxed">{algo.cons}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const ModelRankingsView: React.FC<{ report: AdvisoryReport }> = ({ report }) => {
  const [selectedGoalIdx, setSelectedGoalIdx] = useState<'all' | number>('all');

  const itemsToShow = useMemo(() => {
    if (selectedGoalIdx === 'all') {
      return report.algorithmRecommendations.map((rec, idx) => ({
        rec,
        objective: report.analyticalObjectives[idx],
        idx,
      }));
    }
    const target = report.algorithmRecommendations[selectedGoalIdx];
    return target
      ? [
          {
            rec: target,
            objective: report.analyticalObjectives[selectedGoalIdx],
            idx: selectedGoalIdx,
          },
        ]
      : [];
  }, [report.algorithmRecommendations, report.analyticalObjectives, selectedGoalIdx]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Side-by-Side ML Model Comparison
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Top 3 recommended algorithms per objective. #1 Best Fit is highlighted in emerald/gold.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter models by objective"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => setSelectedGoalIdx('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              selectedGoalIdx === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Objectives ({report.algorithmRecommendations.length})
          </button>
          {report.algorithmRecommendations.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedGoalIdx(idx)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedGoalIdx === idx
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Goal {idx + 1}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-8">
        {itemsToShow.map(({ rec, objective, idx }) => {
          const sorted = [...rec.rankedAlgorithms].sort((a, b) => a.rank - b.rank);
          return (
            <section
              key={idx}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {String(idx + 1).padStart(2, '0')}. {rec.objectiveTitle}
                  </h3>
                  {objective && (
                    <p className="text-xs text-slate-500 mt-0.5">{objective.businessQuestion}</p>
                  )}
                </div>
                {objective && (
                  <span className="px-2.5 py-1 text-xs font-mono font-medium bg-slate-100 text-slate-800 border border-slate-200 rounded-md">
                    Target: {objective.targetVariable}
                  </span>
                )}
              </div>

              <div className="p-5 bg-slate-50/50 grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
                {sorted.map((algo: RankedAlgorithmItem) => (
                  <ModelComparisonCard key={`${algo.rank}-${algo.algorithmName}`} algo={algo} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Section 5: Stats & Business Impact                                         */
/* -------------------------------------------------------------------------- */
export const StatsImpactView: React.FC<{ report: AdvisoryReport }> = ({ report }) => {
  const { statisticalTechniques, businessImpactAndRisks } = report;

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-slate-800 shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Statistical &amp; Exploratory Techniques
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {statisticalTechniques.map((tech, idx) => (
            <article
              key={idx}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-5"
            >
              <h3 className="text-sm font-bold text-slate-900">{tech.techniqueName}</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tech.columnsToAnalyze.map((col) => (
                  <span
                    key={col}
                    className="px-2 py-0.5 text-xs font-mono bg-white text-slate-800 border border-slate-200 rounded"
                  >
                    {col}
                  </span>
                ))}
              </div>
              <p className="mt-2.5 text-sm text-slate-700 leading-relaxed">{tech.insightGained}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Real-World Business Applications
          </h2>
          <ol className="mt-4 space-y-3">
            {businessImpactAndRisks.applications.map((app, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                <span className="font-mono text-xs font-semibold text-slate-900 mt-1">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <span className="leading-relaxed">{app}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900">Expected Outcomes &amp; KPIs</h2>
          <ul className="mt-4 space-y-3">
            {businessImpactAndRisks.expectedOutcomes.map((outcome, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                <CheckCircle2
                  className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span className="leading-relaxed">{outcome}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Key Limitations &amp; Analytical Risks
          </h2>
        </div>

        <ul className="mt-4 divide-y divide-slate-100">
          {businessImpactAndRisks.limitationsAndRisks.map((risk, idx) => (
            <li key={idx} className="py-3 first:pt-0 last:pb-0 text-sm text-slate-700 leading-relaxed">
              {risk}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
