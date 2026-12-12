import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Cpu,
  FileSpreadsheet,
  ShieldCheck,
  Target,
  UploadCloud,
} from 'lucide-react';
import { SAMPLE_DATASETS, SampleDatasetDescriptor } from '../data/sampleDatasets';

interface UploadWorkspaceProps {
  onFileSelected: (file: File) => void;
  onSampleSelected: (sample: SampleDatasetDescriptor) => void;
  isParsing: boolean;
  parseError: string | null;
  onDismissError: () => void;
}

export const UploadWorkspace: React.FC<UploadWorkspaceProps> = ({
  onFileSelected,
  onSampleSelected,
  isParsing,
  parseError,
  onDismissError,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  return (
    <div className="max-w-[960px] mx-auto py-6 sm:py-10 space-y-8">
      <section className="max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 leading-tight text-balance">
          Upload your spreadsheet to unlock instant health checks and ML recommendations.
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
          Drop any CSV or Excel workbook below—or launch a demo dataset from the sidebar—to
          profile every column locally and generate sub-2-second AI modeling guidance.
        </p>
      </section>

      {/* Drag & Drop Upload Box */}
      <section>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={handleInputChange}
          className="sr-only"
          aria-label="Upload CSV or Excel dataset"
        />

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed transition-colors bg-white p-8 sm:p-12 text-center ${
            isDragging
              ? 'border-emerald-600 bg-emerald-50/30'
              : 'border-slate-300 hover:border-slate-400'
          }`}
        >
          <div className="mx-auto w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center">
            <UploadCloud className="w-6 h-6" aria-hidden="true" />
          </div>

          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            {isParsing ? 'Profiling spreadsheet locally...' : 'Drop your CSV or Excel file here'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            Supports <span className="font-mono text-slate-700">.csv</span>,{' '}
            <span className="font-mono text-slate-700">.xlsx</span>, and{' '}
            <span className="font-mono text-slate-700">.xls</span> up to 50 MB.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={isParsing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              <span>{isParsing ? 'Reading File...' : 'Choose Spreadsheet'}</span>
            </button>
          </div>
        </div>

        {parseError && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3.5 flex items-start justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm text-red-800">
                <span className="font-semibold">Unable to read file: </span>
                {parseError}
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              className="text-xs font-medium text-red-700 hover:text-red-900 whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* One-Click Demo Datasets */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SAMPLE_DATASETS.map((sample) => (
          <div
            key={sample.id}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-emerald-700">{sample.domain}</span>
                <span className="text-slate-500 tabular-nums">
                  {sample.rowCountLabel} · {sample.columnCountLabel}
                </span>
              </div>
              <h3 className="mt-1.5 text-base font-bold text-slate-900">{sample.title}</h3>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">{sample.description}</p>
            </div>

            <button
              type="button"
              disabled={isParsing}
              onClick={() => onSampleSelected(sample)}
              className="inline-flex items-center justify-between px-3.5 py-2 text-xs font-semibold text-slate-900 bg-slate-50 hover:bg-slate-900 hover:text-white border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <span>Load {sample.buttonLabel} Demo</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </section>

      {/* Capabilities Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-2">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="text-xs font-semibold text-slate-900">Instant Client-Side Profile</h3>
            <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
              Completeness bar, duplicate check, and per-column stats computed locally.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Target className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="text-xs font-semibold text-slate-900">Visual Input → Target Flow</h3>
            <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
              Clearly maps predictor columns to business goals and target variables.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Cpu className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="text-xs font-semibold text-slate-900">Side-by-Side ML Rankings</h3>
            <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">
              Compares top 3 algorithms with session caching for instant switching.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
