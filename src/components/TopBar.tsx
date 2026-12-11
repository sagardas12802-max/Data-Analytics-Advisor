import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileCode2, FileText, Printer } from 'lucide-react';
import { AppStep } from '../types/analytics';

interface TopBarProps {
  hasDataset: boolean;
  currentStep: AppStep;
  onSelectStep: (step: AppStep) => void;
  onLoadDefaultSample: () => void;
  onPrintReport: () => void;
  onDownloadMarkdown: () => void;
  onDownloadHtml: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  hasDataset,
  currentStep,
  onSelectStep,
  onLoadDefaultSample,
  onPrintReport,
  onDownloadMarkdown,
  onDownloadHtml,
}) => {
  const [exportOpen, setExportOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setExportOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExportOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 no-print">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectStep(1)}
          className="flex items-center gap-2.5 text-left text-slate-900 font-display font-bold text-base sm:text-lg tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded-md py-1"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="2" y="2" width="20" height="20" rx="5" fill="#1D4ED8" />
            <rect x="6.5" y="13" width="2.5" height="5" rx="0.75" fill="#BFDBFE" />
            <rect x="10.75" y="9.5" width="2.5" height="8.5" rx="0.75" fill="#FFFFFF" />
            <rect x="15" y="6" width="2.5" height="12" rx="0.75" fill="#93C5FD" />
          </svg>
          <span>AI-Powered Data Analytics Advisor</span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        {hasDataset ? (
          <nav
            aria-label="Workspace navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => onSelectStep(1)}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                currentStep === 1 ? 'text-blue-700 font-semibold' : 'text-slate-600'
              }`}
            >
              Upload New
            </button>
            <button
              type="button"
              onClick={() => onSelectStep(2)}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                currentStep === 2 ? 'text-blue-700 font-semibold' : 'text-slate-600'
              }`}
            >
              Data Health
            </button>
            <button
              type="button"
              onClick={() => onSelectStep(3)}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
                currentStep === 3 ? 'text-blue-700 font-semibold' : 'text-slate-600'
              }`}
            >
              AI Strategy &amp; Models
            </button>
          </nav>
        ) : (
          <nav
            aria-label="Home navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#upload-box"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Upload Spreadsheet
            </a>
            <a
              href="#sample-data"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Try Sample Data
            </a>
            <a
              href="#what-you-get"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              What You Get
            </a>
          </nav>
        )}

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          {hasDataset ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setExportOpen((prev) => !prev)}
                aria-expanded={exportOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Export Report</span>
                <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
              </button>

              {exportOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportOpen(false);
                      onPrintReport();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-start gap-2.5 transition-colors"
                  >
                    <Printer className="w-4 h-4 mt-0.5 text-slate-500 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-medium text-slate-900">Print / Save as PDF</div>
                      <div className="text-xs text-slate-500">Clean executive report</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportOpen(false);
                      onDownloadMarkdown();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-start gap-2.5 transition-colors"
                  >
                    <FileText className="w-4 h-4 mt-0.5 text-slate-500 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-medium text-slate-900">Download Markdown (.md)</div>
                      <div className="text-xs text-slate-500">Great for Notion &amp; docs</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setExportOpen(false);
                      onDownloadHtml();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-start gap-2.5 transition-colors"
                  >
                    <FileCode2 className="w-4 h-4 mt-0.5 text-slate-500 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-medium text-slate-900">Download HTML Report</div>
                      <div className="text-xs text-slate-500">Shareable web summary</div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onLoadDefaultSample}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              Try Sample Data
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
