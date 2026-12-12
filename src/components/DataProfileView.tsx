import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Search,
  Table2,
} from 'lucide-react';
import {
  AdvisoryReport,
  ColumnProfile,
  DatasetProfile,
  InferredDataType,
} from '../types/analytics';
import { formatFileSize, formatNumber } from '../utils/dataProfiler';

interface DataProfileViewProps {
  profile: DatasetProfile;
  report: AdvisoryReport | null;
  isAnalyzing: boolean;
  onNavigateToCleanup: () => void;
  onSelectSheet?: (sheetName: string) => void;
  sheetError?: string | null;
  onDismissSheetError?: () => void;
}

const TYPE_META: Record<
  InferredDataType,
  { chipLabel: string; chipClass: string; barColor: string }
> = {
  Numeric: {
    chipLabel: 'Numeric',
    chipClass: 'bg-blue-50 text-blue-700 border-blue-200',
    barColor: 'bg-blue-500',
  },
  Categorical: {
    chipLabel: 'Categorical',
    chipClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    barColor: 'bg-emerald-500',
  },
  'Date/Time': {
    chipLabel: 'Date/Time',
    chipClass: 'bg-purple-50 text-purple-700 border-purple-200',
    barColor: 'bg-purple-500',
  },
  Boolean: {
    chipLabel: 'Boolean',
    chipClass: 'bg-amber-50 text-amber-800 border-amber-200',
    barColor: 'bg-amber-500',
  },
  'Free Text': {
    chipLabel: 'Free Text',
    chipClass: 'bg-slate-100 text-slate-700 border-slate-200',
    barColor: 'bg-slate-400',
  },
};

const TYPE_ORDER: InferredDataType[] = [
  'Numeric',
  'Categorical',
  'Date/Time',
  'Boolean',
  'Free Text',
];

const TYPE_FILTER_OPTIONS: Array<'All' | InferredDataType> = ['All', ...TYPE_ORDER];

function renderTypeSpecificStats(col: ColumnProfile) {
  if (col.numericStats) {
    const { min, max, mean, median, stdDev, outlierCount } = col.numericStats;
    return (
      <div className="space-y-1 text-xs tabular-nums min-w-[260px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-slate-700">
          <span>
            <span className="text-slate-400">Min</span>{' '}
            <span className="font-mono font-medium text-slate-900">{formatNumber(min)}</span>
          </span>
          <span>
            <span className="text-slate-400">Max</span>{' '}
            <span className="font-mono font-medium text-slate-900">{formatNumber(max)}</span>
          </span>
          <span>
            <span className="text-slate-400">Mean</span>{' '}
            <span className="font-mono font-medium text-slate-900">{formatNumber(mean)}</span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-slate-600">
          <span>
            <span className="text-slate-400">Median</span>{' '}
            <span className="font-mono">{formatNumber(median)}</span>
          </span>
          <span>
            <span className="text-slate-400">Std</span>{' '}
            <span className="font-mono">{formatNumber(stdDev)}</span>
          </span>
          <span
            className={outlierCount > 0 ? 'text-amber-700 font-medium' : 'text-slate-500'}
          >
            {outlierCount} IQR {outlierCount === 1 ? 'outlier' : 'outliers'}
          </span>
        </div>
      </div>
    );
  }

  if (col.topCategories && col.topCategories.length > 0) {
    return (
      <div className="space-y-0.5 text-xs tabular-nums min-w-[220px]">
        {col.topCategories.slice(0, 3).map((cat, idx) => (
          <div key={idx} className="flex items-center justify-between gap-3">
            <span className="text-slate-800 font-medium truncate max-w-[140px]" title={cat.value}>
              {cat.value}
            </span>
            <span className="font-mono text-slate-500 whitespace-nowrap shrink-0">
              {cat.count.toLocaleString('en-US')} ({cat.percentage}%)
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (col.dateStats) {
    return (
      <div className="space-y-0.5 text-xs tabular-nums min-w-[200px]">
        <div className="font-mono text-slate-800">
          {col.dateStats.minDate} <span className="text-slate-400">→</span> {col.dateStats.maxDate}
        </div>
        <div className="text-slate-500">
          Span: <span className="font-medium text-slate-700">{col.dateStats.spanLabel}</span>
        </div>
      </div>
    );
  }

  if (col.textStats) {
    return (
      <div className="text-xs text-slate-600 tabular-nums min-w-[160px]">
        Avg <span className="font-mono font-medium text-slate-800">{col.textStats.avgLength}</span>{' '}
        chars · Max <span className="font-mono">{col.textStats.maxLength}</span> chars
      </div>
    );
  }

  return <span className="text-xs text-slate-400">All values missing</span>;
}

export const DataProfileView: React.FC<DataProfileViewProps> = ({
  profile,
  report,
  isAnalyzing,
  onNavigateToCleanup,
  onSelectSheet,
  sheetError,
  onDismissSheetError,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | InferredDataType>('All');
  const [showPreviewRows, setShowPreviewRows] = useState(true);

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
        col.inferredType.toLowerCase().includes(q) ||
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

  const hasMultipleSheets = Boolean(
    profile.availableSheets && profile.availableSheets.length > 1 && onSelectSheet
  );

  const typeSummaryText = TYPE_ORDER.filter((t) => (typeCounts[t] ?? 0) > 0)
    .map((t) => `${typeCounts[t]} ${TYPE_META[t].chipLabel}`)
    .join(' · ');

  return (
    <div className="space-y-6">
      {/* Multi-Sheet Excel Selector Banner */}
      {hasMultipleSheets && profile.availableSheets && (
        <section
          aria-label="Excel worksheet selector"
          className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900">
                Multi-Sheet Excel Workbook Detected ({profile.availableSheets.length} sheets)
              </div>
              <div className="text-xs text-slate-500 truncate">
                Switch worksheets to re-profile columns and regenerate AI advice instantly.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <label
              htmlFor="excel-sheet-selector"
              className="text-xs font-medium text-slate-600 whitespace-nowrap"
            >
              Active Sheet:
            </label>
            <select
              id="excel-sheet-selector"
              value={profile.sheetName ?? profile.availableSheets[0]}
              onChange={(e) => onSelectSheet?.(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 max-w-[240px]"
            >
              {profile.availableSheets.map((sheet, idx) => (
                <option key={sheet} value={sheet}>
                  {idx + 1}. {sheet}
                </option>
              ))}
            </select>
          </div>
        </section>
      )}

      {sheetError && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center justify-between gap-4 text-sm text-red-800"
        >
          <span>
            <strong className="font-semibold">Worksheet unavailable: </strong>
            {sheetError}
          </span>
          {onDismissSheetError && (
            <button
              type="button"
              onClick={onDismissSheetError}
              className="text-xs font-medium text-red-700 hover:text-red-900 whitespace-nowrap"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Visual Data Health & Type Distribution Banner */}
      <section
        aria-label="Visual data health banner"
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-sm font-semibold text-slate-900">
                  Overall Data Completeness
                </h2>
                <span className="text-sm font-bold font-mono text-slate-900 tabular-nums">
                  {profile.completenessPct}%
                </span>
                <span className="text-xs text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs text-slate-500 tabular-nums">
                  Health Score{' '}
                  <strong
                    className={
                      profile.dataHealthScore >= 90
                        ? 'text-emerald-700'
                        : profile.dataHealthScore >= 75
                          ? 'text-blue-700'
                          : 'text-amber-700'
                    }
                  >
                    {profile.dataHealthScore}%
                  </strong>
                </span>
                <span className="text-xs text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  Profiled in {profile.profilingDurationMs}ms
                </span>
              </div>

              {profile.duplicateRowCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 tabular-nums">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                  <span>
                    {profile.duplicateRowCount.toLocaleString()} duplicate{' '}
                    {profile.duplicateRowCount === 1 ? 'row' : 'rows'} ({profile.duplicateRowPct}%)
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span>0 duplicate rows</span>
                </span>
              )}
            </div>

            {/* Completeness Progress Bar */}
            <div
              role="progressbar"
              aria-valuenow={Math.round(profile.completenessPct)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Dataset completeness percentage"
              className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${completenessBarColor}`}
                style={{ width: `${Math.min(100, Math.max(0, profile.completenessPct))}%` }}
              />
            </div>
          </div>
        </div>

        {/* Compact Column Type Distribution Bar */}
        <div className="pt-4 border-t border-slate-100 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className="font-semibold text-slate-700">Column Type Distribution:</span>
              <span className="text-slate-600 font-medium tabular-nums">{typeSummaryText}</span>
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

          <div
            className="h-2 w-full rounded-full overflow-hidden bg-slate-100 flex"
            aria-label="Column type distribution bar"
          >
            {TYPE_ORDER.map((typeKey) => {
              const count = typeCounts[typeKey] ?? 0;
              if (count === 0) return null;
              const pct = (count / profile.totalColumns) * 100;
              return (
                <div
                  key={typeKey}
                  title={`${TYPE_META[typeKey].chipLabel}: ${count}`}
                  className={`${TYPE_META[typeKey].barColor} h-full border-r border-white last:border-r-0`}
                  style={{ width: `${pct}%` }}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* 4 Crisp Dataset-Level KPI Cards */}
      <section aria-label="Dataset metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Total Rows</div>
          <div className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {profile.totalRows.toLocaleString('en-US')}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {(profile.totalRows * profile.totalColumns).toLocaleString('en-US')} total cells
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Total Columns</div>
          <div className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {profile.totalColumns}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            File size: {formatFileSize(profile.fileSizeBytes)} ({profile.fileFormat})
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Duplicate Rows</div>
          <div
            className={`mt-1 text-2xl sm:text-3xl font-bold tabular-nums ${
              profile.duplicateRowCount > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {profile.duplicateRowCount.toLocaleString('en-US')}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {profile.duplicateRowPct}% exact row matches
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Completeness Score</div>
          <div
            className={`mt-1 text-2xl sm:text-3xl font-bold tabular-nums ${
              profile.completenessPct >= 95
                ? 'text-emerald-700'
                : profile.completenessPct >= 85
                  ? 'text-blue-700'
                  : 'text-amber-700'
            }`}
          >
            {profile.completenessPct}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {profile.totalMissingCells.toLocaleString('en-US')} missing cells (
            {(100 - profile.completenessPct).toFixed(1)}%)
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

      {/* Deep Column-by-Column Profiler Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Deep Column-by-Column Profiler
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              Showing {filteredColumns.length} of {profile.columns.length} columns · Missingness,
              cardinality, IQR outliers, and sample values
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
                placeholder="Search columns or samples..."
                aria-label="Search columns"
                className="w-full sm:w-56 pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-slate-900"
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

        <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
              <tr className="text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Column</th>
                <th className="py-3 px-4 whitespace-nowrap">Type</th>
                <th className="py-3 px-4 whitespace-nowrap">Missing Values</th>
                <th className="py-3 px-4 whitespace-nowrap">Cardinality</th>
                <th className="py-3 px-4 whitespace-nowrap">Summary Statistics</th>
                <th className="py-3 px-4 whitespace-nowrap">Sample Values</th>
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
                  const missingBarTone =
                    col.missingPct >= 15
                      ? 'bg-red-500'
                      : col.missingPct > 0
                        ? 'bg-amber-500'
                        : 'bg-emerald-500';
                  const missingTextTone =
                    col.missingPct >= 15
                      ? 'text-red-700 font-semibold'
                      : col.missingPct > 0
                        ? 'text-amber-700 font-medium'
                        : 'text-emerald-700 font-medium';

                  return (
                    <tr key={col.name} className="hover:bg-slate-50/75 transition-colors align-top">
                      {/* Column Name + Cardinality Flag */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {col.name}
                        </div>
                        {col.cardinalityFlag === 'id' && (
                          <div className="mt-0.5 text-[11px] font-medium text-indigo-700">
                            Potential ID · 100% unique
                          </div>
                        )}
                        {col.cardinalityFlag === 'constant' && (
                          <div className="mt-0.5 text-[11px] font-medium text-amber-700">
                            Constant · 1 unique value
                          </div>
                        )}
                      </td>

                      {/* Semantic Type */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-medium border rounded-md ${typeMeta.chipClass}`}
                        >
                          {typeMeta.chipLabel}
                        </span>
                      </td>

                      {/* Missing Values Count + % + Mini Progress Bar */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className={`text-xs font-mono tabular-nums ${missingTextTone}`}>
                          {col.missingCount.toLocaleString('en-US')} ({col.missingPct}%)
                        </div>
                        <div
                          className={`mt-1.5 h-1.5 w-24 rounded-full overflow-hidden ${
                            col.missingPct === 0 ? 'bg-emerald-100' : 'bg-slate-100'
                          }`}
                          title={`${col.missingPct}% missing`}
                        >
                          <div
                            className={`h-full rounded-full ${missingBarTone}`}
                            style={{
                              width:
                                col.missingPct === 0
                                  ? '100%'
                                  : `${Math.max(8, Math.min(100, col.missingPct))}%`,
                            }}
                          />
                        </div>
                      </td>

                      {/* Cardinality */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-xs font-mono font-medium text-slate-900 tabular-nums">
                          {col.uniqueCount.toLocaleString('en-US')} unique
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                          {col.uniquePct}% uniqueness
                        </div>
                      </td>

                      {/* Type-Specific Summary Stats */}
                      <td className="py-3 px-4">{renderTypeSpecificStats(col)}</td>

                      {/* 3 Clean Sample Values */}
                      <td className="py-3 px-4 min-w-[190px] max-w-[260px]">
                        {col.sampleValues.length > 0 ? (
                          <div className="flex flex-col gap-0.5 text-xs font-mono text-slate-600">
                            {col.sampleValues.slice(0, 3).map((sample, sIdx) => (
                              <span key={sIdx} className="truncate" title={sample}>
                                {sample}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">No non-null samples</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* First 10 Rows Data Preview Table with Highlighted NULL / Empty Cells */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowPreviewRows((prev) => !prev)}
          aria-expanded={showPreviewRows}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-slate-50/80 transition-colors"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Table2 className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold text-slate-900">
              First {profile.previewRows.length} Rows Data Preview
            </span>
            <span className="text-xs text-slate-500">
              {profile.totalMissingCells > 0
                ? 'Empty / NULL cells are highlighted in red'
                : 'Horizontal scroll enabled across all columns'}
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
                  <th className="py-2.5 px-3.5 text-right text-slate-400 font-mono w-10 sticky left-0 bg-slate-50 border-r border-slate-200">
                    #
                  </th>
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
                    <td className="py-2 px-3.5 text-right font-mono text-slate-400 tabular-nums sticky left-0 bg-white border-r border-slate-100">
                      {rowIdx + 1}
                    </td>
                    {profile.columns.map((col) => {
                      const value = row[col.name];
                      const isNum = col.inferredType === 'Numeric';
                      const isMissing = !value || value.length === 0;
                      return (
                        <td
                          key={col.name}
                          className={`py-2 px-3.5 max-w-[220px] truncate ${
                            isMissing
                              ? 'bg-red-50/90 text-red-700 font-mono font-semibold text-[11px]'
                              : isNum
                                ? 'font-mono tabular-nums text-right text-slate-800'
                                : 'text-slate-700'
                          }`}
                          title={isMissing ? 'NULL / Empty cell' : value}
                        >
                          {isMissing ? 'NULL' : value}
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
