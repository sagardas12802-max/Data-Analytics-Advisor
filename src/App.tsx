import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileCode2,
  FileText,
  Menu,
  Printer,
  RefreshCw,
} from 'lucide-react';
import {
  AdvisoryErrorState,
  AdvisoryLoadingState,
  DataCleanupView,
  GoalsVariablesView,
  ModelRankingsView,
  StatsImpactView,
} from './components/AdvisorySections';
import { DataProfileView } from './components/DataProfileView';
import { DocumentAnalyzerView } from './components/DocumentAnalyzerView';
import { LiveTranslationView } from './components/LiveTranslationView';
import { PrintableReport } from './components/PrintableReport';
import { Sidebar } from './components/Sidebar';
import { UploadWorkspace } from './components/UploadWorkspace';
import { requestAdvisoryReport } from './services/geminiService';
import {
  AdvisoryReport,
  DatasetProfile,
  WorkspaceSection,
} from './types/analytics';
import {
  createAiPayload,
  parseExcelSheetProfile,
  ParsedWorkbookSession,
  parseUploadedFile,
} from './utils/dataProfiler';
import {
  downloadHtmlReport,
  downloadMarkdownReport,
} from './utils/reportExporter';

const SECTION_TITLES: Record<WorkspaceSection, string> = {
  overview: 'Overview & Data Health',
  cleanup: 'Data Cleanup Plan',
  goals: 'Goals & Variables',
  models: 'ML Model Rankings',
  impact: 'Stats & Business Impact',
  documents: 'Analyze Docs & Files',
  translate: 'Live Speech-to-Speech Translation',
};

export default function App() {
  const [profile, setProfile] = useState<DatasetProfile | null>(null);
  const [workbookSession, setWorkbookSession] = useState<ParsedWorkbookSession | null>(null);
  const [report, setReport] = useState<AdvisoryReport | null>(null);
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('overview');

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [moreExportOpen, setMoreExportOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const quickUploadInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setMoreExportOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreExportOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const runGeminiAnalysis = useCallback(
    async (targetProfile: DatasetProfile, bypassCache = false) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsAnalyzing(true);
      setAnalysisError(null);
      setReport(null);

      try {
        const payload = createAiPayload(targetProfile);
        const result = await requestAdvisoryReport(payload, {
          signal: controller.signal,
          bypassCache,
        });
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
      setActiveSection('overview');
      setParseError(null);
      setSheetError(null);
      void runGeminiAnalysis(newProfile, false);
    },
    [runGeminiAnalysis]
  );

  const handleFileSelected = useCallback(
    async (file: File) => {
      setIsParsing(true);
      setParseError(null);
      setSheetError(null);
      try {
        const result = await parseUploadedFile(file);
        setWorkbookSession(result.workbookSession);
        activateProfile(result.profile);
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

  const handleSelectSheet = useCallback(
    (sheetName: string) => {
      if (!workbookSession) return;
      setSheetError(null);
      try {
        const nextProfile = parseExcelSheetProfile(workbookSession, sheetName);
        activateProfile(nextProfile);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : `Unable to profile worksheet "${sheetName}".`;
        setSheetError(msg);
      }
    },
    [workbookSession, activateProfile]
  );

  const handleQuickUploadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
    e.target.value = '';
  };

  const isStandaloneTool = activeSection === 'documents' || activeSection === 'translate';

  const responseBadgeText = report
    ? report.fromCache
      ? 'Cached · Instant'
      : report.analysisDurationMs
        ? `Analyzed in ${(report.analysisDurationMs / 1000).toFixed(1)}s`
        : 'Analysis complete'
    : isAnalyzing
      ? 'Analyzing...'
      : null;

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      {/* Hidden input for sidebar quick dataset upload */}
      <input
        ref={quickUploadInputRef}
        type="file"
        accept=".csv,.xlsx,.xls"
        onChange={handleQuickUploadChange}
        className="sr-only"
        aria-label="Upload new CSV or Excel dataset"
      />

      {/* Left Collapsible Dark Slate Sidebar */}
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileSidebarOpen}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        profile={profile}
        report={report}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onTriggerUpload={() => quickUploadInputRef.current?.click()}
        isParsing={isParsing}
      />

      {/* Main Content Canvas */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Sticky Action Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open navigation sidebar"
              className="lg:hidden p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
              {profile || isStandaloneTool
                ? SECTION_TITLES[activeSection]
                : 'AI-Powered Data Analytics Advisor'}
            </h1>

            {profile && !isStandaloneTool && responseBadgeText && (
              <span
                className={`hidden sm:inline-flex items-center px-2.5 py-0.5 text-[11px] font-medium rounded-full border tabular-nums shrink-0 ${
                  report
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {responseBadgeText}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {profile && !isStandaloneTool && (
              <>
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => runGeminiAnalysis(profile, true)}
                  title="Refresh AI recommendations"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Refresh</span>
                </button>

                {/* Primary Export PDF Report Split Action */}
                <div className="relative inline-flex" ref={exportMenuRef}>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-l-lg transition-colors whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Export PDF Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMoreExportOpen((prev) => !prev)}
                    aria-label="More export formats"
                    aria-expanded={moreExportOpen}
                    className="px-2 py-1.5 text-white bg-slate-900 hover:bg-slate-800 border-l border-slate-700 rounded-r-lg transition-colors"
                  >
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  {moreExportOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 top-full mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreExportOpen(false);
                          window.print();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                      >
                        <Download className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                        <span className="font-medium text-slate-900">Print / Save as PDF</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreExportOpen(false);
                          downloadMarkdownReport(profile, report);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                      >
                        <FileText className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                        <span className="font-medium text-slate-900">Download Markdown (.md)</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreExportOpen(false);
                          downloadHtmlReport(profile, report);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                      >
                        <FileCode2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                        <span className="font-medium text-slate-900">Download HTML Report</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </header>

        {/* Main Scrollable Viewport */}
        <main className="flex-1 px-4 sm:px-6 py-6 sm:py-8 max-w-[1200px] w-full mx-auto no-print">
          {parseError && profile && (
            <div
              role="alert"
              className="mb-6 rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center justify-between gap-4 text-sm text-red-800"
            >
              <span>
                <strong className="font-semibold">Upload failed: </strong>
                {parseError}
              </span>
              <button
                type="button"
                onClick={() => setParseError(null)}
                className="text-xs font-medium text-red-700 hover:text-red-900 whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeSection === 'documents' ? (
            <DocumentAnalyzerView />
          ) : activeSection === 'translate' ? (
            <LiveTranslationView />
          ) : !profile ? (
            <UploadWorkspace
              onFileSelected={handleFileSelected}
              isParsing={isParsing}
              parseError={parseError}
              onDismissError={() => setParseError(null)}
            />
          ) : (
            <div className="space-y-6">
              {analysisError && activeSection === 'overview' && (
                <AdvisoryErrorState
                  compact
                  message={analysisError}
                  onRetry={() => runGeminiAnalysis(profile, true)}
                />
              )}

              {activeSection === 'overview' && (
                <DataProfileView
                  key={`${profile.fileName}:${profile.sheetName ?? 'default'}:${profile.parsedAt}`}
                  profile={profile}
                  report={report}
                  isAnalyzing={isAnalyzing}
                  onNavigateToCleanup={() => setActiveSection('cleanup')}
                  onSelectSheet={workbookSession ? handleSelectSheet : undefined}
                  sheetError={sheetError}
                  onDismissSheetError={() => setSheetError(null)}
                />
              )}

              {activeSection === 'cleanup' &&
                (isAnalyzing ? (
                  <AdvisoryLoadingState sectionLabel="Data Cleanup Plan" />
                ) : analysisError ? (
                  <AdvisoryErrorState
                    message={analysisError}
                    onRetry={() => runGeminiAnalysis(profile, true)}
                  />
                ) : report ? (
                  <DataCleanupView report={report} />
                ) : null)}

              {activeSection === 'goals' &&
                (isAnalyzing ? (
                  <AdvisoryLoadingState sectionLabel="Goals & Variables" />
                ) : analysisError ? (
                  <AdvisoryErrorState
                    message={analysisError}
                    onRetry={() => runGeminiAnalysis(profile, true)}
                  />
                ) : report ? (
                  <GoalsVariablesView
                    report={report}
                    onJumpToModels={() => setActiveSection('models')}
                  />
                ) : null)}

              {activeSection === 'models' &&
                (isAnalyzing ? (
                  <AdvisoryLoadingState sectionLabel="ML Model Rankings" />
                ) : analysisError ? (
                  <AdvisoryErrorState
                    message={analysisError}
                    onRetry={() => runGeminiAnalysis(profile, true)}
                  />
                ) : report ? (
                  <ModelRankingsView report={report} />
                ) : null)}

              {activeSection === 'impact' &&
                (isAnalyzing ? (
                  <AdvisoryLoadingState sectionLabel="Stats & Business Impact" />
                ) : analysisError ? (
                  <AdvisoryErrorState
                    message={analysisError}
                    onRetry={() => runGeminiAnalysis(profile, true)}
                  />
                ) : report ? (
                  <StatsImpactView report={report} />
                ) : null)}
            </div>
          )}
        </main>

        {profile && !isStandaloneTool && <PrintableReport profile={profile} report={report} />}
      </div>
    </div>
  );
}
