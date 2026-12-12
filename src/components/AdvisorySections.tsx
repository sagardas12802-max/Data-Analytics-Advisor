import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Loader2,
  RefreshCw,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  AdvisoryReport,
  AdvisoryTab,
  AnalyticalObjective,
  ObjectiveAlgorithms,
  SeverityLevel,
} from '../types/analytics';

const SEVERITY_BADGE_CLASS: Record<SeverityLevel, string> = {
  High: 'bg-red-50 text-red-700 border-red-200',
  Medium: 'bg-amber-50 text-amber-800 border-amber-200',
  Low: 'bg-slate-100 text-slate-700 border-slate-200',
};

const LOADING_MESSAGES = [
  'Scanning columns...',
  'Checking for missing values...',
  'Identifying practical business goals...',
  'Selecting best ML models...',
];

export const AdvisoryLoadingState: React.FC = () => {
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1500);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div aria-busy="true" aria-label="AI is analyzing your spreadsheet" className="space-y-6">
      <div className="bg-white border border-blue-200 rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-700 shrink-0">
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {LOADING_MESSAGES[msgIndex]}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Building your plain-English cleanup plan, business goals, and ranked ML models.
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-500 tabular-nums">
            Step {msgIndex + 1} of {LOADING_MESSAGES.length}
          </div>
        </div>

        <div className="mt-5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-700 rounded-full transition-all duration-500"
            style={{ width: `${((msgIndex + 1) / LOADING_MESSAGES.length) * 100}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <div className="h-4 w-44 bg-slate-200 rounded skeleton-pulse" />
            <div className="h-3.5 w-full bg-slate-100 rounded skeleton-pulse" />
            <div className="h-3.5 w-11/12 bg-slate-100 rounded skeleton-pulse" />
            <div className="h-3.5 w-3/4 bg-slate-100 rounded skeleton-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdvisoryErrorState: React.FC<{
  message: string;
  onRetry: () => void;
  compact?: boolean;
}> = ({ message, onRetry, compact = false }) => (
  <div
    role="alert"
    className={`bg-red-50/60 border border-red-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
      compact ? 'px-5 py-4' : 'p-6 sm:p-8'
    }`}
  >
    <div className="flex items-start gap-3.5">
      <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
      <div>
        <h2 className="text-sm sm:text-base font-semibold text-slate-900">
          AI Strategy Analysis Was Interrupted
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-slate-700 leading-relaxed max-w-2xl">
          {message}
        </p>
        {!compact && (
          <p className="mt-1.5 text-xs text-slate-500">
            Your uploaded dataset profile is preserved in Step 2.
          </p>
        )}
      </div>
    </div>
    <button
      type="button"
      onClick={onRetry}
      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
    >
      <RefreshCw className="w-4 h-4" aria-hidden="true" />
      <span>Retry AI Analysis</span>
    </button>
  </div>
);

interface AdvisoryDashboardProps {
  report: AdvisoryReport;
  activeTab: AdvisoryTab;
  onTabChange: (tab: AdvisoryTab) => void;
}

const TABS: {
  id: AdvisoryTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'cleanup', label: 'Data Cleanup & Prep', icon: ClipboardCheck },
  { id: 'goals', label: 'Business Goals & Variables', icon: Target },
  { id: 'models', label: 'Best ML Models (Ranked)', icon: Cpu },
  { id: 'impact', label: 'Statistical Checks & Impact', icon: TrendingUp },
];

export const AdvisoryDashboard: React.FC<AdvisoryDashboardProps> = ({
  report,
  activeTab,
  onTabChange,
}) => {
  return (
    <div className="space-y-6">
      {/* Executive Plain-English Dataset Summary */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
          AI Analytics Strategy &amp; Recommendations
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-slate-700 leading-relaxed max-w-4xl">
          {report.datasetSummary}
        </p>
      </section>

      {/* 4 Clean Clickable Tabs with Icons */}
      <div
        role="tablist"
        aria-label="AI strategy sections"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.id)}
              className={`flex items-center justify-center sm:justify-start gap-2.5 px-4 py-3.5 rounded-xl border text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                isActive
                  ? 'bg-blue-700 text-white border-blue-700 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-blue-700'}`}
              />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab Panel */}
      <div>
        {activeTab === 'cleanup' && <TabDataCleanup report={report} />}
        {activeTab === 'goals' && (
          <TabBusinessGoals
            report={report}
            onJumpToModels={() => onTabChange('models')}
          />
        )}
        {activeTab === 'models' && <TabRankedModels report={report} />}
        {activeTab === 'impact' && <TabStatisticalImpact report={report} />}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Tab 1: Data Cleanup & Prep                                                 */
/* -------------------------------------------------------------------------- */
const TabDataCleanup: React.FC<{ report: AdvisoryReport }> = ({ report }) => {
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
      {/* Issues Found vs Simple Fix Steps Summary */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-slate-900">Data Cleanup &amp; Prep Checklist</h2>
        <p className="mt-1 text-sm text-slate-600">
          Side-by-side view of spreadsheet issues found and the exact steps to clean them up.
        </p>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-xl bg-amber-50/60 border border-amber-200 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span>Issues Found</span>
            </div>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-800">
              {report.dataQuality.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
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
            <ul className="mt-3 space-y-2.5 text-sm text-slate-800">
              {report.dataQuality.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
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

      {/* Filterable Action Cards */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-slate-900">
            Detailed Column Actions ({filteredIssues.length})
          </h3>

          <div
            role="group"
            aria-label="Filter cleanup issues by priority"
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
                    Simple Fix Step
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
/* Tab 2: Business Goals & Variables                                          */
/* -------------------------------------------------------------------------- */
const TabBusinessGoals: React.FC<{
  report: AdvisoryReport;
  onJumpToModels: () => void;
}> = ({ report, onJumpToModels }) => {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Business Goals &amp; Variable Mapping
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Practical goals tailored to your spreadsheet, clearly showing what to predict and which
            columns to use.
          </p>
        </div>
        <button
          type="button"
          onClick={onJumpToModels}
          className="px-4 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Compare Best ML Models →
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {report.analyticalObjectives.map((goal: AnalyticalObjective, idx: number) => (
          <article key={idx} className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-bold text-slate-900">
                Goal {idx + 1}: {goal.goalTitle}
              </h3>
              <span className="text-xs font-semibold text-blue-700">{goal.problemType}</span>
            </div>

            <p className="mt-2 text-sm text-slate-700 leading-relaxed max-w-4xl">
              {goal.businessQuestion}
            </p>

            {/* Visual Tags for Target vs Key Input Variables */}
            <div className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4">
                <div className="text-xs font-semibold text-slate-500 mb-2">
                  What to Predict (Target)
                </div>
                <span className="inline-block px-3 py-1.5 text-xs font-mono font-semibold bg-blue-50 text-blue-800 border border-blue-200 rounded-lg">
                  {goal.targetVariable}
                </span>
              </div>

              <div className="lg:col-span-8">
                <div className="text-xs font-semibold text-slate-500 mb-2">
                  Key Factors to Use (Inputs — {goal.inputVariables.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {goal.inputVariables.map((col) => (
                    <span
                      key={col}
                      className="inline-block px-2.5 py-1 text-xs font-mono bg-slate-100 text-slate-800 border border-slate-200 rounded-md"
                    >
                      {col}
                    </span>
                  ))}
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
/* Tab 3: Best ML Models (Ranked)                                             */
/* -------------------------------------------------------------------------- */
const ObjectiveModelSection: React.FC<{
  rec: ObjectiveAlgorithms;
  objective?: AnalyticalObjective;
  index: number;
}> = ({ rec, objective, index }) => {
  const sorted = useMemo(
    () => [...rec.rankedAlgorithms].sort((a, b) => a.rank - b.rank),
    [rec.rankedAlgorithms]
  );

  const topModel = sorted[0];
  const alternatives = sorted.slice(1);

  return (
    <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="p-6 border-b border-slate-200">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-bold text-slate-900">
            Goal {index + 1}: {rec.objectiveTitle}
          </h3>
          {objective && (
            <span className="text-xs font-medium text-slate-500">
              Target: <span className="font-mono text-slate-800">{objective.targetVariable}</span>
            </span>
          )}
        </div>
        {objective && (
          <p className="mt-1 text-sm text-slate-600">{objective.businessQuestion}</p>
        )}
      </div>

      <div className="p-6 space-y-5 bg-slate-50/50">
        {topModel && (
          <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-6">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold bg-blue-700 text-white rounded-lg">
                <Award className="w-3.5 h-3.5" aria-hidden="true" />
                <span>#1 Best Choice</span>
              </span>
              <h4 className="text-lg font-bold text-slate-900">{topModel.algorithmName}</h4>
            </div>

            <p className="mt-3 text-sm text-slate-800 leading-relaxed">{topModel.whyItFits}</p>

            <div className="mt-4 pt-4 border-t border-blue-200/70 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-white/80 border border-blue-100 rounded-xl p-3.5">
                <div className="font-semibold text-emerald-800 mb-1">Strengths (Pros)</div>
                <p className="text-slate-700 leading-relaxed">{topModel.pros}</p>
              </div>
              <div className="bg-white/80 border border-blue-100 rounded-xl p-3.5">
                <div className="font-semibold text-amber-800 mb-1">Tradeoffs (Cons)</div>
                <p className="text-slate-700 leading-relaxed">{topModel.cons}</p>
              </div>
            </div>
          </div>
        )}

        {alternatives.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {alternatives.map((algo) => (
              <div
                key={`${algo.rank}-${algo.algorithmName}`}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="px-2.5 py-0.5 text-xs font-bold bg-slate-100 text-slate-800 border border-slate-200 rounded-md tabular-nums">
                      #{algo.rank}
                    </span>
                    <h4 className="text-base font-bold text-slate-900">{algo.algorithmName}</h4>
                  </div>

                  <p className="mt-2.5 text-sm text-slate-700 leading-relaxed">{algo.whyItFits}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 text-xs space-y-1.5 text-slate-600">
                  <div>
                    <strong className="text-emerald-800">Pros:</strong> {algo.pros}
                  </div>
                  <div>
                    <strong className="text-amber-800">Cons:</strong> {algo.cons}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

const TabRankedModels: React.FC<{ report: AdvisoryReport }> = ({ report }) => {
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
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Top 3 Recommended Algorithms per Goal
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Ranked from #1 Best Choice to #3 based on your row count, column mix, and missing data.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter models by business goal"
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
            All Goals ({report.algorithmRecommendations.length})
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

      <div className="space-y-6">
        {itemsToShow.map(({ rec, objective, idx }) => (
          <ObjectiveModelSection
            key={idx}
            rec={rec}
            objective={objective}
            index={idx}
          />
        ))}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Tab 4: Statistical Checks & Business Impact                                */
/* -------------------------------------------------------------------------- */
const TabStatisticalImpact: React.FC<{ report: AdvisoryReport }> = ({ report }) => {
  const { statisticalTechniques, businessImpactAndRisks } = report;

  return (
    <div className="space-y-6">
      {/* Statistical & Exploratory Checks */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="w-5 h-5 text-blue-700 shrink-0" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-slate-900">
            Recommended Statistical &amp; Exploratory Checks
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Targeted tests and correlation checks to validate patterns before training models.
        </p>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          {statisticalTechniques.map((tech, idx) => (
            <article
              key={idx}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-5 flex flex-col justify-between"
            >
              <div>
                <h3 className="text-base font-bold text-slate-900">{tech.techniqueName}</h3>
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
                <p className="mt-3 text-sm text-slate-700 leading-relaxed">{tech.insightGained}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Applications & Expected Outcomes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-2xl p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Real-World Business Applications
          </h2>
          <ol className="mt-4 space-y-3">
            {businessImpactAndRisks.applications.map((app, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                <span className="font-mono text-xs font-semibold text-blue-700 mt-1">
                  {idx + 1}.
                </span>
                <span className="leading-relaxed">{app}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-white border border-slate-200 rounded-2xl p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Expected Outcomes &amp; KPIs
          </h2>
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

      {/* Limitations & Risks */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">
            Watch-Outs, Risks &amp; Limitations
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Dataset-specific caveats such as sample size, imbalanced classes, or potential data leakage.
        </p>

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
