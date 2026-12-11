import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Eye,
  Loader2,
  Search,
} from 'lucide-react';
import {
  ColumnProfile,
  DatasetProfile,
  InferredDataType,
} from '../types/analytics';
import { formatNumber } from '../utils/dataProfiler';

interface DataProfileViewProps {
  profile: DatasetProfile;
  isAnalyzing: boolean;
  hasReport: boolean;
  onGoToStrategy: () => void;
}

const FRIENDLY_TYPE_META: Record<
  InferredDataType,
  { label: string; badgeClass: string }
> = {
  Numeric: {
    label: 'Number',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  Categorical: {
    label: 'Category',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  'Date/Time': {
    label: 'Date',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  Boolean: {
    label: 'Yes/No',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  Text: {
    label: 'Text',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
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
    return {
      text: `Needs cleanup: ${col.missingPct}% missing`,
      tone: 'alert',
    };
  }
  if (col.missingPct > 0) {
    return {
      text: `Needs cleanup: ${col.missingPct}% missing`,
      tone: 'warn',
    };
  }
  if (
    col.numericStats &&
    col.numericStats.outlierCount > 0 &&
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
    return { text: 'Unique ID column (exclude from predictions)', tone: 'good' };
  }
  if (col.uniqueCount === 1) {
    return { text: 'Single constant value across all rows', tone: 'warn' };
  }
  return { text: 'Ready to use', tone: 'good' };
}

function renderStatsSummary(col: ColumnProfile) {
  if (col.numericStats) {
    return (
      <span className="text-xs text-slate-600 tabular-nums">
        Range {formatNumber(col.numericStats.min)} to{' '}
        {formatNumber(col.numericStats.max)} · Avg{' '}
        {formatNumber(col.numericStats.mean)}
      </span>
    );
  }
  if (col.topCategories && col.topCategories.length > 0) {
    return (
      <span className="text-xs text-slate-600 tabular-nums">
        Top:{' '}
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
        {col.dateStats.minDate} to {col.dateStats.maxDate}
      </span>
    );
  }
  if (col.textStats) {
    return (
      <span className="text-xs text-slate-600 tabular-nums">
        Avg {col.textStats.avgLength} characters
      </span>
    );
  }
  return <span className="text-xs text-slate-400">—</span>;
}

export const DataProfileView: React.FC<DataProfileViewProps> = ({
  profile,
  isAnalyzing,
  hasReport,
  onGoToStrategy,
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

  const healthLabel =
    profile.dataHealthScore >= 90
      ? 'Great condition'
      : profile.dataHealthScore >= 75
        ? 'Good · minor cleanup needed'
        : 'Needs cleanup before modeling';

  const healthColor =
    profile.dataHealthScore >= 90
      ? 'text-emerald-700'
      : profile.dataHealthScore >= 75
        ? 'text-blue-700'
        : 'text-amber-700';

  return (
    <div className="space-y-6">
      {/* Top Banner + Next Step Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Data Health &amp; Column Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Instant check of your spreadsheet&apos;s structure, missing data, and readiness for AI
            modeling.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToStrategy}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>AI Strategy Generating...</span>
            </>
          ) : (
            <>
              <span>{hasReport ? 'View AI Strategy & Models' : 'Open AI Strategy & Models'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </button>
      </div>

      {/* 4 Friendly KPI Summary Cards */}
      <section
        aria-label="Spreadsheet health summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500">Total Rows</div>
          <div className="mt-1.5 text-3xl font-bold text-slate-900 tabular-nums">
            {profile.totalRows.toLocaleString('en-US')}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {profile.duplicateRowCount > 0
              ? `${profile.duplicateRowCount} exact duplicate rows`
              : 'No duplicate rows found'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500">Total Columns</div>
          <div className="mt-1.5 text-3xl font-bold text-slate-900 tabular-nums">
            {profile.totalColumns}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {typeCounts.Numeric ?? 0} numbers · {typeCounts.Categorical ?? 0} categories
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500">Data Health Score</div>
          <div className={`mt-1.5 text-3xl font-bold tabular-nums ${healthColor}`}>
            {profile.dataHealthScore}%
          </div>
          <div className="mt-1.5 text-xs text-slate-600">{healthLabel}</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500">Missing Cells</div>
          <div
            className={`mt-1.5 text-3xl font-bold tabular-nums ${
              profile.totalMissingCells > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {profile.totalMissingCells.toLocaleString('en-US')}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {profile.completenessPct}% of all cells filled
          </div>
        </div>
      </section>

      {/* Column Explorer Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Column Explorer</h2>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              Showing {filteredColumns.length} of {profile.columns.length} columns with plain-English
              health notes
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
                className="w-full sm:w-52 pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-700"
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
                    typeOption === 'All' ? 'All' : FRIENDLY_TYPE_META[typeOption].label;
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

        <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
              <tr className="text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Column Name</th>
                <th className="py-3 px-4 whitespace-nowrap">Data Type</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Missing %</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Unique Values</th>
                <th className="py-3 px-4 whitespace-nowrap">Quick Summary</th>
                <th className="py-3 px-4 whitespace-nowrap">Health Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredColumns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center text-sm text-slate-500">
                    No columns match your current search or filter.
                  </td>
                </tr>
              ) : (
                filteredColumns.map((col) => {
                  const typeMeta = FRIENDLY_TYPE_META[col.inferredType];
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
                      <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                        {col.name}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 text-xs font-medium border rounded-md ${typeMeta.badgeClass}`}
                        >
                          {typeMeta.label}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-4 text-right text-xs tabular-nums whitespace-nowrap ${missingColor}`}
                      >
                        {col.missingPct}%
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {col.uniqueCount.toLocaleString('en-US')}
                      </td>
                      <td className="py-3 px-4 min-w-[210px]">{renderStatsSummary(col)}</td>
                      <td className={`py-3 px-4 text-xs whitespace-nowrap ${noteColor}`}>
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

      {/* Collapsible "Preview First 5 Rows" Toggle */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowPreviewRows((prev) => !prev)}
          aria-expanded={showPreviewRows}
          className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        >
          <div className="flex items-center gap-3">
            <Eye className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            <div>
              <span className="text-sm font-semibold text-slate-900">Preview First 5 Rows</span>
              <span className="ml-2 text-xs text-slate-500">
                ({showPreviewRows ? 'Click to collapse' : 'Click to inspect sample records'})
              </span>
            </div>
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
                  <tr key={rowIdx} className="hover:bg-slate-50/75 transition-colors">
                    <td className="py-2.5 px-3.5 text-right font-mono text-slate-400 tabular-nums">
                      {rowIdx + 1}
                    </td>
                    {profile.columns.map((col) => {
                      const value = row[col.name];
                      const isNum = col.inferredType === 'Numeric';
                      return (
                        <td
                          key={col.name}
                          className={`py-2.5 px-3.5 max-w-[220px] truncate ${
                            isNum
                              ? 'font-mono tabular-nums text-right text-slate-800'
                              : 'text-slate-700'
                          }`}
                          title={value || 'Missing'}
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
