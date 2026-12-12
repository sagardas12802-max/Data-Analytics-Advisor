import React from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Cpu,
  Database,
  FileSearch,
  FileSpreadsheet,
  Languages,
  Target,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { SAMPLE_DATASETS, SampleDatasetDescriptor } from '../data/sampleDatasets';
import {
  AdvisoryReport,
  DatasetProfile,
  WorkspaceSection,
} from '../types/analytics';
import { formatFileSize } from '../utils/dataProfiler';

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  profile: DatasetProfile | null;
  report: AdvisoryReport | null;
  activeSection: WorkspaceSection;
  onSelectSection: (section: WorkspaceSection) => void;
  onTriggerUpload: () => void;
  onSelectSample: (sample: SampleDatasetDescriptor) => void;
  isParsing: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  profile,
  report,
  activeSection,
  onSelectSection,
  onTriggerUpload,
  onSelectSample,
  isParsing,
}) => {
  const navItems: {
    id: WorkspaceSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number | null;
  }[] = [
    {
      id: 'overview',
      label: 'Overview & Data Health',
      icon: Activity,
      badge: profile ? profile.totalColumns : null,
    },
    {
      id: 'cleanup',
      label: 'Data Cleanup Plan',
      icon: ClipboardCheck,
      badge: report ? report.dataQuality.length : null,
    },
    {
      id: 'goals',
      label: 'Goals & Variables',
      icon: Target,
      badge: report ? report.analyticalObjectives.length : null,
    },
    {
      id: 'models',
      label: 'ML Model Rankings',
      icon: Cpu,
      badge: report ? report.algorithmRecommendations.length : null,
    },
    {
      id: 'impact',
      label: 'Stats & Business Impact',
      icon: TrendingUp,
      badge: report ? report.statisticalTechniques.length : null,
    },
  ];

  const toolItems: {
    id: WorkspaceSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'documents',
      label: 'Analyze Docs & Files',
      icon: FileSearch,
    },
    {
      id: 'translate',
      label: 'Live Translation',
      icon: Languages,
    },
  ];

  const handleNavClick = (section: WorkspaceSection) => {
    if (!profile && section !== 'documents' && section !== 'translate') return;
    onSelectSection(section);
    onCloseMobile();
  };

  const sidebarContent = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="h-full flex flex-col bg-[#0F172A] text-slate-200 border-r border-slate-800 select-none">
        {/* Brand Header */}
        <div
          className={`h-14 flex items-center border-b border-slate-800/90 px-3.5 ${
            isCompact ? 'justify-center' : 'justify-between gap-2'
          }`}
        >
          {!isCompact && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="3" y="13" width="3.5" height="8" rx="1" fill="#94A3B8" />
                  <rect x="10.25" y="8" width="3.5" height="13" rx="1" fill="#FFFFFF" />
                  <rect x="17.5" y="3" width="3.5" height="18" rx="1" fill="#10B981" />
                </svg>
              </div>
              <span className="font-display font-bold text-sm text-white tracking-tight whitespace-nowrap truncate">
                DataPulse AI
              </span>
            </div>
          )}

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation sidebar"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Active Dataset Summary + Quick Upload */}
        <div className="p-3 border-b border-slate-800/90 space-y-2.5">
          {profile && !isCompact && (
            <div className="rounded-xl bg-slate-800/70 border border-slate-700/70 p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-white min-w-0">
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                <span className="font-mono truncate" title={profile.fileName}>
                  {profile.fileName}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400 tabular-nums">
                <span>{profile.totalRows.toLocaleString()} rows</span>
                <span aria-hidden="true">·</span>
                <span>{profile.totalColumns} cols</span>
                <span aria-hidden="true">·</span>
                <span>{formatFileSize(profile.fileSizeBytes)}</span>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={isParsing}
            onClick={() => {
              onTriggerUpload();
              onCloseMobile();
            }}
            title="Upload New Dataset"
            className={`w-full flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap ${
              isCompact ? 'p-2.5' : 'px-3 py-2'
            }`}
          >
            <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {!isCompact && <span>Upload New Dataset</span>}
          </button>
        </div>

        {/* Workspace Navigation Links with Live Count Badges */}
        <nav aria-label="Workspace sections" className="flex-1 overflow-y-auto p-3 space-y-1">
          {!isCompact && (
            <div className="px-2 pb-1.5 text-[11px] font-semibold text-slate-400">
              Analysis Workspace
            </div>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = Boolean(profile) && activeSection === item.id;
            const isDisabled = !profile;

            return (
              <button
                key={item.id}
                type="button"
                disabled={isDisabled}
                onClick={() => handleNavClick(item.id)}
                title={item.label}
                className={`w-full flex items-center rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  isCompact ? 'justify-center p-2.5' : 'justify-between gap-2 px-2.5 py-2'
                } ${
                  isActive
                    ? 'bg-slate-800 text-white border border-slate-700'
                    : isDisabled
                      ? 'text-slate-600 cursor-not-allowed'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-emerald-400' : isDisabled ? 'text-slate-600' : 'text-slate-400'
                    }`}
                  />
                  {!isCompact && <span className="truncate">{item.label}</span>}
                </span>

                {!isCompact && item.badge !== null && item.badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 text-[11px] rounded font-mono tabular-nums shrink-0 ${
                      isActive
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-slate-800/80 space-y-1">
            {!isCompact && (
              <div className="px-2 pb-1 text-[11px] font-semibold text-slate-400">
                Document &amp; Voice AI
              </div>
            )}

            {toolItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  title={item.label}
                  className={`w-full flex items-center rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    isCompact ? 'justify-center p-2.5' : 'gap-2.5 px-2.5 py-2'
                  } ${
                    isActive
                      ? 'bg-slate-800 text-white border border-slate-700'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  />
                  {!isCompact && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Demo Datasets Section */}
        <div className="p-3 border-t border-slate-800/90 space-y-1.5">
          {!isCompact && (
            <div className="px-2 pb-1 text-[11px] font-semibold text-slate-400">
              Demo Datasets
            </div>
          )}

          {SAMPLE_DATASETS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isParsing}
              onClick={() => {
                onSelectSample(sample);
                onCloseMobile();
              }}
              title={`Load ${sample.buttonLabel}`}
              className={`w-full flex items-center rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent hover:border-slate-700/80 transition-colors whitespace-nowrap ${
                isCompact ? 'justify-center p-2.5' : 'justify-between gap-2 px-2.5 py-2'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Database className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                {!isCompact && <span className="truncate">{sample.buttonLabel}</span>}
              </span>
              {!isCompact && (
                <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                  {sample.rowCountLabel}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 no-print ${
          collapsed ? 'w-[68px]' : 'w-[264px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-[272px] max-w-[85vw] h-full z-10">
            {sidebarContent(true)}
          </div>
        </div>
      )}
    </>
  );
};
