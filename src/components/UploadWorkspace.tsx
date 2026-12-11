import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  FileSpreadsheet,
  Layers,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import { SAMPLE_DATASETS, SampleDatasetDescriptor } from '../data/sampleDatasets';

interface UploadWorkspaceProps {
  onFileSelected: (file: File) => void;
  onSampleSelected: (sample: SampleDatasetDescriptor) => void;
  isParsing: boolean;
  parseError: string | null;
  onDismissError: () => void;
  hasExistingDataset?: boolean;
  onBackToAnalysis?: () => void;
}

export const UploadWorkspace: React.FC<UploadWorkspaceProps> = ({
  onFileSelected,
  onSampleSelected,
  isParsing,
  parseError,
  onDismissError,
  hasExistingDataset = false,
  onBackToAnalysis,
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
    <main className="max-w-[1040px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
      {/* Welcoming Hero Banner */}
      <section className="text-center max-w-3xl mx-auto">
        {hasExistingDataset && onBackToAnalysis && (
          <div className="mb-5">
            <button
              type="button"
              onClick={onBackToAnalysis}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 underline underline-offset-4"
            >
              <span>Return to your current dataset analysis</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.15] text-balance">
          Turn your spreadsheet into a clear analytics &amp; AI strategy.
        </h1>
        <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed text-balance">
          Upload your spreadsheet, and let AI uncover data issues, business goals, and the best
          machine learning models for you.
        </p>
      </section>

      {/* Large Friendly Drag-and-Drop Upload Box */}
      <section id="upload-box" className="mt-8 sm:mt-10">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={handleInputChange}
          className="sr-only"
          aria-label="Upload CSV or Excel spreadsheet"
        />

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed transition-colors bg-white p-8 sm:p-12 text-center ${
            isDragging
              ? 'border-blue-700 bg-blue-50/40'
              : 'border-slate-300 hover:border-blue-400'
          }`}
        >
          <div className="mx-auto w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-700">
            <UploadCloud className="w-7 h-7" aria-hidden="true" />
          </div>

          <h2 className="mt-4 text-lg sm:text-xl font-semibold text-slate-900">
            {isParsing
              ? 'Reading your spreadsheet...'
              : 'Drag and drop your spreadsheet here'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 max-w-lg mx-auto">
            Works with <span className="font-mono text-slate-700">.csv</span>,{' '}
            <span className="font-mono text-slate-700">.xlsx</span>, and{' '}
            <span className="font-mono text-slate-700">.xls</span> files up to 50 MB. Your full
            spreadsheet stays safely in your browser.
          </p>

          <div className="mt-6 flex justify-center">
            <button
              type="button"
              disabled={isParsing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              <span>{isParsing ? 'Analyzing File...' : 'Choose Spreadsheet from Computer'}</span>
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
                <span className="font-semibold">Couldn&apos;t read that file: </span>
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

      {/* 2 One-Click "Try Sample Data" Buttons Right Below Upload Box */}
      <section id="sample-data" className="mt-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                No spreadsheet handy? Try Sample Data in one click
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Test the instant health check and AI recommendations with realistic business data.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SAMPLE_DATASETS.map((sample) => (
              <div
                key={sample.id}
                className="rounded-xl border border-slate-200 bg-slate-50/50 p-5 flex flex-col justify-between gap-4 hover:border-blue-300 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-blue-700">{sample.domain}</span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {sample.rowCountLabel} · {sample.columnCountLabel}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold text-slate-900">{sample.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    {sample.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isParsing}
                  onClick={() => onSampleSelected(sample)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-blue-700 hover:text-white hover:border-blue-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                >
                  <span>Try {sample.buttonLabel}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* What You Get Overview Strip */}
      <section id="what-you-get" className="mt-12 pt-8 border-t border-slate-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Instant Data Health Check</h3>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                See row counts, data types, missing values, and plain-English cleanup notes the
                moment your file loads.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shrink-0">
              <Layers className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Clear Goals &amp; Variables</h3>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Discover practical questions your spreadsheet can answer, showing exact target
                columns and input factors.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5">
            <div className="w-9 h-9 rounded-lg bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-700 shrink-0">
              <BarChart3 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Ranked ML Recommendations</h3>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Compare the Top 3 machine learning algorithms for each goal, explained in both plain
                English and analyst detail.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
