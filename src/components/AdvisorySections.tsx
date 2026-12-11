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
    }, 1800);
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

          <div className="flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
            <span>Step {msgIndex + 1} of {LOADING_MESSAGES.length}</span>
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
}> = ({ message, onRetry }) => (
  <div
    role="alert"
    className="bg-white border border-red-200 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
  >
    <div className="flex items-start gap-3.5">
      <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          AI Strategy Analysis Was Interrupted
        </h2>
        <p className="mt-1 text-sm text-slate-600 leading-relaxed max-w-2xl">{message}</p>
        <p className="mt-2 text-xs text-slate-500">
          Your spreadsheet&apos;s Data Health summary is still available in Step 2.
        </p>
      </div>
    </div>
    <button
      type="button"
      onClick={onRetry}
      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0"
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
      {/* Executive Domain Overview */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            AI Analytics Strategy &amp; Recommendations
          </h1>
          <span className="text-xs font-medium text-blue-700">
            Detected Domain: {report.datasetSummary.inferredDomain}
          </span>
        </div>
        <p className="mt-2.5 text-sm sm:text-base text-slate-700 leading-relaxed max-w-4xl">
          {report.datasetSummary.executiveOverview}
        </p>
        <ul className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2">
          {report.datasetSummary.structuralHighlights.map((highlight, idx) => (
            <li key={idx} className="text-sm text-slate-600 flex items-start gap-2.5">
              <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5 tabular-nums">
                {String(idx + 1).padStart(2, '0')}.
              </span>
              <span>{highlight}</span>
            </li>
          ))}
        </ul>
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

      {/* Tab Content */}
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
  const {
    overallAssessment,
    issuesFoundSummary,
    simpleFixStepsSummary,
    detailedItems,
  } = report.dataCleanupPlan;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-slate-900">Overall Data Readiness</h2>
        <p className="mt-2 text-sm text-slate-700 leading-relaxed max-w-4xl">
          {overallAssessment}
        </p>

        {/* Two-column plain-English Issues Found vs Simple Fix Steps */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-xl bg-amber-50/60 border border-amber-200 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span>Issues Found</span>
            </div>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-800">
              {issuesFoundSummary.map((issue, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="text-amber-700 font-bold mt-0.5">•</span>
                  <span className="leading-relaxed">{issue}</span>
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
              {simpleFixStepsSummary.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-emerald-700 mt-1">
                    {idx + 1}.
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Column-by-Column Details */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">
            Column-by-Column Cleanup Guide
          </h3>
        </div>
        <div className="divide-y divide-slate-200">
          {detailedItems.map((item, idx) => (
            <div key={idx} className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-sm font-semibold text-slate-900">
                    {item.columnOrScope}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs font-medium text-slate-600">{item.issueType}</span>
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
                    What We Found
                  </span>
                  <p className="text-slate-700 leading-relaxed">{item.plainEnglishIssue}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold text-slate-500 block mb-1">
                    How to Fix It
                  </span>
                  <p className="text-slate-900 leading-relaxed">{item.simpleFixStep}</p>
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
            Recommended Business Goals &amp; Variable Mapping
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Practical questions your spreadsheet can answer, showing what to predict and which
            columns to feed into the model.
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
        {report.analyticalObjectives.map((goal, idx) => (
          <article
            key={goal.id || idx}
            className="bg-white border border-slate-200 rounded-2xl p-6"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-bold text-slate-900">
                Goal {idx + 1}: {goal.title}
              </h3>
              <span className="text-xs font-semibold text-blue-700">{goal.problemType}</span>
            </div>

            <p className="mt-2 text-sm text-slate-700 leading-relaxed max-w-4xl">
              {goal.plainEnglishGoal}
            </p>
            <p className="mt-1.5 text-xs text-slate-500">
              <strong className="text-slate-700">Key Question:</strong> {goal.businessQuestion}
            </p>

            {/* Clear Visual Tags for Target vs Key Input Factors */}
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
                  Key Factors to Use (Inputs — {goal.inputFeatures.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {goal.inputFeatures.map((feature) => (
                    <span
                      key={feature}
                      className="inline-block px-2.5 py-1 text-xs font-mono bg-slate-100 text-slate-800 border border-slate-200 rounded-md"
                    >
                      {feature}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-500">
              <strong className="text-slate-700">How Accuracy Is Measured:</strong>{' '}
              {goal.evaluationMetrics.join(' · ')}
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
  objective: AnalyticalObjective;
  index: number;
}> = ({ objective, index }) => {
  const sorted = useMemo(
    () => [...objective.rankedAlgorithms].sort((a, b) => a.rank - b.rank),
    [objective.rankedAlgorithms]
  );

  const topModel = sorted[0];
  const alternatives = sorted.slice(1);

  return (
    <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="p-6 border-b border-slate-200">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-bold text-slate-900">
            Goal {index + 1}: {objective.title}
          </h3>
          <span className="text-xs font-medium text-slate-500">
            Target: <span className="font-mono text-slate-800">{objective.targetVariable}</span>
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-600">{objective.plainEnglishGoal}</p>
      </div>

      <div className="p-6 space-y-5 bg-slate-50/50">
        {topModel && (
          <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold bg-blue-700 text-white rounded-lg">
                  <Award className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>#1 Best Choice</span>
                </span>
                <h4 className="text-lg font-bold text-slate-900">{topModel.name}</h4>
              </div>
              <span className="text-xs font-medium text-blue-800">{topModel.family}</span>
            </div>

            <div className="mt-2 text-xs font-semibold text-blue-900">
              {topModel.bestForSummary}
            </div>

            <p className="mt-3 text-sm text-slate-800 leading-relaxed">
              {topModel.plainEnglishWhy}
            </p>

            <div className="mt-4 p-3.5 rounded-xl bg-white/80 border border-blue-100 text-xs text-slate-700 leading-relaxed">
              <strong className="text-slate-900">For Data Analysts: </strong>
              {topModel.technicalJustification}
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <div className="font-semibold text-slate-800 mb-1">Strengths</div>
                <ul className="space-y-1 text-slate-700 list-disc pl-4">
                  {topModel.strengths.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-slate-800 mb-1">Things to Watch</div>
                <ul className="space-y-1 text-slate-700 list-disc pl-4">
                  {topModel.tradeoffs.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-slate-800 mb-1">Setup Tip</div>
                <p className="text-slate-700 leading-relaxed">{topModel.implementationNotes}</p>
              </div>
            </div>
          </div>
        )}

        {alternatives.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {alternatives.map((algo) => (
              <div
                key={`${algo.rank}-${algo.name}`}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2.5 py-0.5 text-xs font-bold bg-slate-100 text-slate-800 border border-slate-200 rounded-md tabular-nums">
                        #{algo.rank}
                      </span>
                      <h4 className="text-base font-bold text-slate-900">{algo.name}</h4>
                    </div>
                    <span className="text-xs text-slate-500">{algo.family}</span>
                  </div>

                  <div className="mt-1.5 text-xs font-medium text-blue-700">
                    {algo.bestForSummary}
                  </div>

                  <p className="mt-2.5 text-sm text-slate-700 leading-relaxed">
                    {algo.plainEnglishWhy}
                  </p>

                  <p className="mt-2.5 text-xs text-slate-500 leading-relaxed">
                    <strong className="text-slate-700">Analyst Note: </strong>
                    {algo.technicalJustification}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 text-xs space-y-1.5 text-slate-600">
                  <div>
                    <strong className="text-slate-800">Pros:</strong> {algo.strengths.join(' · ')}
                  </div>
                  <div>
                    <strong className="text-slate-800">Tradeoffs:</strong>{' '}
                    {algo.tradeoffs.join(' · ')}
                  </div>
                  <div>
                    <strong className="text-slate-800">Setup:</strong> {algo.implementationNotes}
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

  const goalsToShow = useMemo(() => {
    if (selectedGoalIdx === 'all') {
      return report.analyticalObjectives.map((obj, idx) => ({ obj, idx }));
    }
    const target = report.analyticalObjectives[selectedGoalIdx];
    return target ? [{ obj: target, idx: selectedGoalIdx }] : [];
  }, [report.analyticalObjectives, selectedGoalIdx]);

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
            All Goals ({report.analyticalObjectives.length})
          </button>
          {report.analyticalObjectives.map((obj, idx) => (
            <button
              key={obj.id || idx}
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
        {goalsToShow.map(({ obj, idx }) => (
          <ObjectiveModelSection key={obj.id || idx} objective={obj} index={idx} />
        ))}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Tab 4: Statistical Checks & Business Impact                                */
/* -------------------------------------------------------------------------- */
const TabStatisticalImpact: React.FC<{ report: AdvisoryReport }> = ({ report }) => {
  const { statisticalTechniques, businessImpactAndLimitations } = report;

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
          Quick checks to verify real patterns in your spreadsheet before trusting a model.
        </p>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          {statisticalTechniques.map((tech, idx) => (
            <article
              key={idx}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-5 flex flex-col justify-between"
            >
              <div>
                <div className="text-xs font-medium text-blue-700">{tech.category}</div>
                <h3 className="mt-1 text-base font-bold text-slate-900">{tech.techniqueName}</h3>
                <div className="mt-2 text-xs text-slate-500">
                  Columns:{' '}
                  <span className="font-mono text-slate-800">
                    {tech.applicableColumns.join(', ')}
                  </span>
                </div>
                <p className="mt-3 text-sm text-slate-800 leading-relaxed">
                  {tech.plainEnglishPurpose}
                </p>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                  <strong className="text-slate-700">Analyst Detail: </strong>
                  {tech.analystDetails}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-200/80 text-xs text-slate-700">
                <strong className="text-slate-900">How to Read It: </strong>
                {tech.interpretationGuide}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Real-World Business Impact & Expected KPIs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Real-World Business Applications
          </h2>
          <ol className="mt-4 space-y-3">
            {businessImpactAndLimitations.realWorldApplications.map((app, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                <span className="font-mono text-xs font-semibold text-blue-700 mt-1">
                  {idx + 1}.
                </span>
                <span className="leading-relaxed">{app}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-6 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Expected KPIs &amp; Outcomes</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-5">Metric</th>
                  <th className="py-3 px-5">Goal</th>
                  <th className="py-3 px-5">How to Measure</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {businessImpactAndLimitations.expectedKpis.map((kpi, idx) => (
                  <tr key={idx}>
                    <td className="py-3.5 px-5 font-semibold text-slate-900 align-top">
                      {kpi.metricName}
                    </td>
                    <td className="py-3.5 px-5 text-slate-700 align-top">{kpi.targetDirection}</td>
                    <td className="py-3.5 px-5 text-xs text-slate-600 align-top">
                      {kpi.measurementApproach}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Limitations & Risks */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Watch-Outs, Risks &amp; Limitations
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Important caveats such as sample size, imbalanced classes, or potential data leakage.
          </p>
        </div>
        <div className="divide-y divide-slate-200">
          {businessImpactAndLimitations.limitationsAndRisks.map((risk, idx) => (
            <div key={idx} className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">{risk.riskTitle}</h3>
                <span
                  className={`inline-block px-2.5 py-0.5 text-xs font-medium border rounded-md ${SEVERITY_BADGE_CLASS[risk.severity]}`}
                >
                  {risk.severity} Risk
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-700 leading-relaxed">{risk.description}</p>
              <p className="mt-2 text-xs text-slate-600">
                <strong className="text-slate-900">How to Protect Against This: </strong>
                {risk.mitigation}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
