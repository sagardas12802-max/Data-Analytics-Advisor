import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, SlidersHorizontal, Upload } from 'lucide-react';
import {
  AdvisoryDashboard,
  AdvisoryErrorState,
  AdvisoryLoadingState,
} from './components/AdvisorySections';
import { DataProfileView } from './components/DataProfileView';
import { PrintableReport } from './components/PrintableReport';
import { StepProgressBar } from './components/StepProgressBar';
import { TopBar } from './components/TopBar';
import { UploadWorkspace } from './components/UploadWorkspace';
import { SAMPLE_DATASETS, SampleDatasetDescriptor } from './data/sampleDatasets';
import { requestAdvisoryReport } from './services/advisorApi';
import {
  AdvisoryReport,
  AdvisoryTab,
  AppStep,
  DatasetProfile,
} from './types/analytics';
import {
  buildDatasetProfile,
  createAiPayload,
  formatFileSize,
  parseUploadedFile,
} from './utils/dataProfiler';
import {
  downloadHtmlReport,
  downloadMarkdownReport,
} from './utils/reportExporter';

export default function App() {
  const [profile, setProfile] = useState<DatasetProfile | null>(null);
  const [report, setReport] = useState<AdvisoryReport | null>(null);
  const [currentStep, setCurrentStep] = useState<AppStep>(1);
  const [activeTab, setActiveTab] = useState<AdvisoryTab>('cleanup');

  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [showFocusPanel, setShowFocusPanel] = useState(false);
  const [customFocusInput, setCustomFocusInput] = useState('');

  const abortControllerRef = useRef<AbortController | null>(null);
  const quickUploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const runGeminiAnalysis = useCallback(
    async (targetProfile: DatasetProfile, focus?: string) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsAnalyzing(true);
      setAnalysisError(null);
      setReport(null);

      try {
        const payload = createAiPayload(targetProfile, focus);
        const result = await requestAdvisoryReport(payload, controller.signal);
        if (!controller.signal.aborted) {
          setReport(result);
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        const message =
          err instanceof Error
            ? err.message
            : 'An unexpected error occurred while generating recommendations.';
        setAnalysisError(message);
      } finally {
        if (!controller.signal.aborted) {
          setIsAnalyzing(false);
        }
      }
    },
    []
  );

  const activateProfile = useCallback(
    (newProfile: DatasetProfile) => {
      setProfile(newProfile);
      setCurrentStep(2);
      setActiveTab('cleanup');
      setParseError(null);
      setCustomFocusInput('');
      setShowFocusPanel(false);
      void runGeminiAnalysis(newProfile);
    },
    [runGeminiAnalysis]
  );

  const handleFileSelected = useCallback(
    async (file: File) => {
      setIsParsing(true);
      setParseError(null);
      try {
        const parsedProfile = await parseUploadedFile(file);
        activateProfile(parsedProfile);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Failed to read the uploaded file. Please verify its format.';
        setParseError(msg);
      } finally {
        setIsParsing(false);
      }
    },
    [activateProfile]
  );

  const handleSampleSelected = useCallback(
    (sample: SampleDatasetDescriptor) => {
      setIsParsing(true);
      setParseError(null);
      try {
        const rows = sample.generateRows();
        const estimatedBytes = JSON.stringify(rows).length;
        const parsedProfile = buildDatasetProfile({
          rows,
          fileName: sample.fileName,
          fileSizeBytes: estimatedBytes,
          fileFormat: 'SAMPLE',
        });
        activateProfile(parsedProfile);
      } catch (err) {
        setParseError(
          err instanceof Error ? err.message : 'Unable to initialize sample dataset.'
        );
      } finally {
        setIsParsing(false);
      }
    },
    [activateProfile]
  );

  const handleSelectStep = (step: AppStep) => {
    if (step === 1) {
      setCurrentStep(1);
      setShowFocusPanel(false);
      return;
    }
    if (profile) {
      setCurrentStep(step);
    }
  };

  const handleQuickUploadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
    e.target.value = '';
  };

  const handleFocusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setShowFocusPanel(false);
    setCurrentStep(3);
    void runGeminiAnalysis(profile, customFocusInput);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        hasDataset={Boolean(profile)}
        currentStep={currentStep}
        onSelectStep={handleSelectStep}
        onLoadDefaultSample={() => handleSampleSelected(SAMPLE_DATASETS[0])}
        onPrintReport={() => window.print()}
        onDownloadMarkdown={() => profile && downloadMarkdownReport(profile, report)}
        onDownloadHtml={() => profile && downloadHtmlReport(profile, report)}
      />

      {/* Step-by-Step Guided 3-Step Progress Bar */}
      <StepProgressBar
        currentStep={currentStep}
        hasDataset={Boolean(profile)}
        isAnalyzing={isAnalyzing}
        hasReport={Boolean(report)}
        onSelectStep={handleSelectStep}
      />

      {/* Hidden input for quick replacement upload */}
      <input
        ref={quickUploadInputRef}
        type="file"
        accept=".csv,.xlsx,.xls"
        onChange={handleQuickUploadChange}
        className="sr-only"
        aria-label="Upload a new spreadsheet"
      />

      {currentStep === 1 || !profile ? (
        <UploadWorkspace
          onFileSelected={handleFileSelected}
          onSampleSelected={handleSampleSelected}
          isParsing={isParsing}
          parseError={parseError}
          onDismissError={() => setParseError(null)}
          hasExistingDataset={Boolean(profile)}
          onBackToAnalysis={() => setCurrentStep(2)}
        />
      ) : (
        <>
          <div className="flex-1 no-print">
            {/* Active File Context Bar */}
            <div className="bg-white border-b border-slate-200">
              <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                  <span className="text-xs font-medium text-slate-500">Active File:</span>
                  <span className="font-mono text-xs sm:text-sm font-semibold text-slate-900 truncate max-w-[320px]">
                    {profile.fileName}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {profile.totalRows.toLocaleString('en-US')} rows · {profile.totalColumns} columns ·{' '}
                    {formatFileSize(profile.fileSizeBytes)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowFocusPanel((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ask Specific Goal</span>
                  </button>

                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => {
                      setCurrentStep(3);
                      void runGeminiAnalysis(profile, customFocusInput);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>Re-Run AI</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => quickUploadInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Upload New File</span>
                  </button>
                </div>
              </div>

              {showFocusPanel && (
                <div className="border-t border-slate-100 bg-slate-50">
                  <form
                    onSubmit={handleFocusSubmit}
                    className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
                  >
                    <label
                      htmlFor="custom-focus-input"
                      className="text-xs font-medium text-slate-700 shrink-0"
                    >
                      Custom Business Goal:
                    </label>
                    <input
                      id="custom-focus-input"
                      type="text"
                      value={customFocusInput}
                      onChange={(e) => setCustomFocusInput(e.target.value)}
                      placeholder="e.g., Focus on predicting cancellations early or finding top revenue drivers..."
                      className="flex-1 px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="submit"
                        disabled={isAnalyzing}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        Update AI Strategy
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowFocusPanel(false)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>

            {/* Step 2 or Step 3 Viewport */}
            <main className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
              {currentStep === 2 && (
                <div className="space-y-6">
                  {analysisError && (
                    <AdvisoryErrorState
                      compact
                      message={analysisError}
                      onRetry={() => runGeminiAnalysis(profile, customFocusInput)}
                    />
                  )}
                  <DataProfileView
                    profile={profile}
                    isAnalyzing={isAnalyzing}
                    hasReport={Boolean(report)}
                    onGoToStrategy={() => setCurrentStep(3)}
                  />
                </div>
              )}

              {currentStep === 3 &&
                (isAnalyzing ? (
                  <AdvisoryLoadingState />
                ) : analysisError ? (
                  <AdvisoryErrorState
                    message={analysisError}
                    onRetry={() => runGeminiAnalysis(profile, customFocusInput)}
                  />
                ) : report ? (
                  <AdvisoryDashboard
                    report={report}
                    activeTab={activeTab}
                    onTabChange={setActiveTab}
                  />
                ) : null)}
            </main>
          </div>

          <PrintableReport profile={profile} report={report} />
        </>
      )}

      <footer className="mt-auto border-t border-slate-200 bg-white no-print">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>AI-Powered Data Analytics Advisor</span>
          <span>Built for business leaders and data analysts</span>
        </div>
      </footer>
    </div>
  );
}
