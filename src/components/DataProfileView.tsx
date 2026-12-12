import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Search,
} from 'lucide-react';
import {
  AdvisoryReport,
  ColumnProfile,
  DatasetProfile,
  InferredDataType,
} from '../types/analytics';
import { formatNumber } from '../utils/dataProfiler';

interface DataProfileViewProps {
  profile: DatasetProfile;
  report: AdvisoryReport | null;
  isAnalyzing: boolean;
  onNavigateToCleanup: () => void;
}

const TYPE_META: Record<
  InferredDataType,
  { chipLabel: string; chipClass: string }
> = {
  Numeric: {
    chipLabel: 'Numeric',
    chipClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  Categorical: {
    chipLabel: 'Categorical',
    chipClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  'Date/Time': {
    chipLabel: 'Date',
    chipClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  Boolean: {
    chipLabel: 'Boolean',
    chipClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  Text: {
    chipLabel: 'Text',
    chipClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

const TYPE_FILTER_OPTIONS: Array<'All' | InferredDataType> = [
  'All',
  'Numeric',
  'Categorical',
  'Date/Time',
  'Boolean',
  'Text',
];

function getPlainEnglishNote(
  col: ColumnProfile,
  totalRows: number
): { text: string; tone: 'good' | 'warn' | 'alert' } {
  if (col.nonNullCount === 0) {
    return { text: 'Empty column (100% missing)', tone: 'alert' };
  }
  if (col.missingPct >= 15) {
    return { text: `Needs cleanup: ${col.missingPct}% missing`, tone: 'alert' };
  }
  if (col.missingPct > 0) {
    return { text: `Needs cleanup: ${col.missingPct}% missing`, tone: 'warn' };
  }
  if (
    col.numericStats &&
    col.numericStats.outlierCount >= Math.max(2, Math.round(totalRows * 0.02))
  ) {
    return {
      text: `Check ${col.numericStats.outlierCount} unusual outliers`,
      tone: 'warn',
    };
  }
  if (
    col.uniqueCount === col.nonNullCount &&
    totalRows >= 20 &&
    col.inferredType !== 'Numeric'
  ) {
    return { text: 'Unique ID column', tone: 'good' };
  }
  if (col.uniqueCount === 1) {
    return { text: 'Constant value across rows', tone: 'warn' };
  }
  return { text: 'Ready to use', tone: 'good' };
}

function renderStatsSummary(col: ColumnProfile) {
  if (col.numericStats) {
    return (
      <span className="text-xs text-slate-600 tabular-nums">
        {formatNumber(col.numericStats.min)} – {formatNumber(col.numericStats.max)} · Mean{' '}
        {formatNumber(col.numericStats.mean)}
      </span>
    );
  }
  if (col.topCategories && col.topCategories.length > 0) {
    return (
      <span className="text-xs text-slate-600 tabular-nums">
        {col.topCategories
          .slice(0, 2)
          .map((c) => `${c.value} (${c.percentage}%)`)
          .join(', ')}
      </span>
    );
  }
  if (col.dateStats) {
    return (
      <span className="text-xs font-mono text-slate-600 tabular-nums">
        {col.dateStats.minDate} → {col.dateStats.maxDate}
      </span>
    );
  }
  if (col.textStats) {
    return (
      <span className="text-xs text-slate-600 tabular-nums">
        Avg {col.textStats.avgLength} chars
      </span>
    );
  }
  return <span className="text-xs text-slate-400">—</span>;
}

export const DataProfileView: React.FC<DataProfileViewProps> = ({
  profile,
  report,
  isAnalyzing,
  onNavigateToCleanup,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | InferredDataType>('All');
  const [showPreviewRows, setShowPreviewRows] = useState(false);

  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = { All: profile.columns.length };
    for (const col of profile.columns) {
      counts[col.inferredType] = (counts[col.inferredType] ?? 0) + 1;
    }
    return counts;
  }, [profile.columns]);

  const filteredColumns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profile.columns.filter((col) => {
      const matchesType = typeFilter === 'All' || col.inferredType === typeFilter;
      const matchesSearch =
        !q ||
        col.name.toLowerCase().includes(q) ||
        col.sampleValues.some((v) => v.toLowerCase().includes(q));
      return matchesType && matchesSearch;
    });
  }, [profile.columns, searchQuery, typeFilter]);

  const completenessBarColor =
    profile.completenessPct >= 95
      ? 'bg-emerald-600'
      : profile.completenessPct >= 85
        ? 'bg-blue-600'
        : 'bg-amber-500';

  return (
    <div className="space-y-6">
      {/* Visual Data Health Banner */}
      <section
        aria-label="Visual data health banner"
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-semibold text-slate-900">
                  Overall Data Completeness
                </h2>
                <span className="text-sm font-bold font-mono text-slate-900 tabular-nums">
                  {profile.completenessPct}%
                </span>
              </div>

              {profile.duplicateRowCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded-full tabular-nums">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                  <span>
                    {profile.duplicateRowCount.toLocaleString()} duplicate{' '}
                    {profile.duplicateRowCount === 1 ? 'row' : 'rows'} ({profile.duplicateRowPct}%)
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>0 duplicate rows</span>
                </span>
              )}
            </div>

            {/* Horizontal Progress Bar */}
            <div
              role="progressbar"
              aria-valuenow={Math.round(profile.completenessPct)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Dataset completeness percentage"
              className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden"
            >
              <div
                className={`h-full rounded-full transition-all duration-500 ${completenessBarColor}`}
                style={{ width: `${Math.min(100, Math.max(0, profile.completenessPct))}%` }}
              />
            </div>
          </div>
        </div>

        {/* Color-Coded Column Type Chips */}
        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 mr-1">Column Mix:</span>
            {(['Numeric', 'Categorical', 'Date/Time', 'Boolean', 'Text'] as InferredDataType[]).map(
              (typeKey) => {
                const count = typeCounts[typeKey] ?? 0;
                if (count === 0) return null;
                const meta = TYPE_META[typeKey];
                return (
                  <span
                    key={typeKey}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border rounded-md tabular-nums ${meta.chipClass}`}
                  >
                    <span>{meta.chipLabel}</span>
                    <span className="font-mono font-semibold">{count}</span>
                  </span>
                );
              }
            )}
          </div>

          <button
            type="button"
            onClick={onNavigateToCleanup}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>View Data Cleanup Plan</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* 4 Crisp KPI Summary Cards */}
      <section aria-label="Dataset metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Total Rows</div>
          <div className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {profile.totalRows.toLocaleString('en-US')}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {(profile.totalRows * profile.totalColumns).toLocaleString('en-US')} cells
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Total Columns</div>
          <div className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {profile.totalColumns}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {typeCounts.Numeric ?? 0} numeric · {typeCounts.Categorical ?? 0} categorical
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Data Health Score</div>
          <div
            className={`mt-1 text-2xl sm:text-3xl font-bold tabular-nums ${
              profile.dataHealthScore >= 90
                ? 'text-emerald-700'
                : profile.dataHealthScore >= 75
                  ? 'text-blue-700'
                  : 'text-amber-700'
            }`}
          >
            {profile.dataHealthScore}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {profile.dataHealthScore >= 90
              ? 'Great condition'
              : profile.dataHealthScore >= 75
                ? 'Minor cleanup needed'
                : 'Needs preprocessing'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Missing Cells</div>
          <div
            className={`mt-1 text-2xl sm:text-3xl font-bold tabular-nums ${
              profile.totalMissingCells > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {profile.totalMissingCells.toLocaleString('en-US')}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {(100 - profile.completenessPct).toFixed(1)}% missing overall
          </div>
        </div>
      </section>

      {/* AI Dataset Summary Card */}
      {isAnalyzing && !report ? (
        <section
          aria-busy="true"
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5"
        >
          <div className="h-4 w-40 bg-slate-200 rounded skeleton-pulse" />
          <div className="h-4 w-full bg-slate-100 rounded skeleton-pulse" />
          <div className="h-4 w-3/4 bg-slate-100 rounded skeleton-pulse" />
        </section>
      ) : report ? (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-slate-900">AI Executive Summary</h2>
          <p className="mt-2 text-sm text-slate-700 leading-relaxed max-w-4xl">
            {report.datasetSummary}
          </p>
        </section>
      ) : null}

      {/* Column Explorer Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Column Explorer</h2>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              Showing {filteredColumns.length} of {profile.columns.length} columns
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search columns..."
                aria-label="Search columns"
                className="w-full sm:w-52 pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-900"
              />
            </div>

            <div
              role="group"
              aria-label="Filter columns by data type"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
            >
              {TYPE_FILTER_OPTIONS.filter((t) => t === 'All' || (typeCounts[t] ?? 0) > 0).map(
                (typeOption) => {
                  const active = typeFilter === typeOption;
                  const label =
                    typeOption === 'All' ? 'All' : TYPE_META[typeOption].chipLabel;
                  return (
                    <button
                      key={typeOption}
                      type="button"
                      onClick={() => setTypeFilter(typeOption)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label} ({typeCounts[typeOption] ?? 0})
                    </button>
                  );
                }
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
              <tr className="text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Column Name</th>
                <th className="py-3 px-4 whitespace-nowrap">Type</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Missing %</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Unique</th>
                <th className="py-3 px-4 whitespace-nowrap">Summary</th>
                <th className="py-3 px-4 whitespace-nowrap">Health Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredColumns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center text-sm text-slate-500">
                    No columns match your search or filter.
                  </td>
                </tr>
              ) : (
                filteredColumns.map((col) => {
                  const typeMeta = TYPE_META[col.inferredType];
                  const note = getPlainEnglishNote(col, profile.totalRows);
                  const noteColor =
                    note.tone === 'alert'
                      ? 'text-red-700 font-medium'
                      : note.tone === 'warn'
                        ? 'text-amber-700 font-medium'
                        : 'text-emerald-700';
                  const missingColor =
                    col.missingPct >= 15
                      ? 'text-red-700 font-semibold'
                      : col.missingPct > 0
                        ? 'text-amber-700 font-medium'
                        : 'text-slate-500';

                  return (
                    <tr key={col.name} className="hover:bg-slate-50/75 transition-colors">
                      <td className="py-2.5 px-4 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                        {col.name}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-medium border rounded-md ${typeMeta.chipClass}`}
                        >
                          {typeMeta.chipLabel}
                        </span>
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right text-xs tabular-nums whitespace-nowrap ${missingColor}`}
                      >
                        {col.missingPct}%
                      </td>
                      <td className="py-2.5 px-4 text-right text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {col.uniqueCount.toLocaleString('en-US')}
                      </td>
                      <td className="py-2.5 px-4 min-w-[200px]">{renderStatsSummary(col)}</td>
                      <td className={`py-2.5 px-4 text-xs whitespace-nowrap ${noteColor}`}>
                        {note.text}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Collapsible Preview First 5 Rows Toggle */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowPreviewRows((prev) => !prev)}
          aria-expanded={showPreviewRows}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-slate-50/80 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <Eye className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold text-slate-900">Preview First 5 Rows</span>
            <span className="text-xs text-slate-500">
              {showPreviewRows ? 'Click to collapse' : 'Click to inspect sample records'}
            </span>
          </div>
          {showPreviewRows ? (
            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          )}
        </button>

        {showPreviewRows && (
          <div className="border-t border-slate-200 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-3.5 text-right text-slate-400 font-mono w-10">#</th>
                  {profile.columns.map((col) => (
                    <th key={col.name} className="py-2.5 px-3.5 font-mono whitespace-nowrap">
                      {col.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {profile.previewRows.map((row, rowIdx) => (
                  <tr key={rowIdx} className="hover:bg-slate-50/75">
                    <td className="py-2 px-3.5 text-right font-mono text-slate-400 tabular-nums">
                      {rowIdx + 1}
                    </td>
                    {profile.columns.map((col) => {
                      const value = row[col.name];
                      const isNum = col.inferredType === 'Numeric';
                      return (
                        <td
                          key={col.name}
                          className={`py-2 px-3.5 max-w-[200px] truncate ${
                            isNum
                              ? 'font-mono tabular-nums text-right text-slate-800'
                              : 'text-slate-700'
                          }`}
                          title={value || 'Empty'}
                        >
                          {value ? value : <span className="text-slate-300 italic">empty</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
