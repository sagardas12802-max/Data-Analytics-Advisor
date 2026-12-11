import React from 'react';
import { Check, Loader2 } from 'lucide-react';
import { AppStep } from '../types/analytics';

interface StepProgressBarProps {
  currentStep: AppStep;
  hasDataset: boolean;
  isAnalyzing: boolean;
  hasReport: boolean;
  onSelectStep: (step: AppStep) => void;
}

const STEPS: { id: AppStep; label: string; subtitle: string }[] = [
  { id: 1, label: 'Step 1: Upload Data', subtitle: 'CSV or Excel file' },
  { id: 2, label: 'Step 2: Review Data Health', subtitle: 'Instant summary & columns' },
  { id: 3, label: 'Step 3: AI Strategy & Models', subtitle: 'Cleanup, goals & ML picks' },
];

export const StepProgressBar: React.FC<StepProgressBarProps> = ({
  currentStep,
  hasDataset,
  isAnalyzing,
  hasReport,
  onSelectStep,
}) => {
  return (
    <div className="bg-white border-b border-slate-200 no-print">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-3.5">
        <nav aria-label="Workflow progress">
          <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
            {STEPS.map((step) => {
              const isCurrent = currentStep === step.id;
              const isCompleted =
                (step.id === 1 && hasDataset && currentStep > 1) ||
                (step.id === 2 && hasDataset && currentStep === 3) ||
                (step.id === 3 && hasReport && currentStep === 3);

              const isClickable = step.id === 1 || hasDataset;

              return (
                <li key={step.id}>
                  <button
                    type="button"
                    disabled={!isClickable}
                    onClick={() => isClickable && onSelectStep(step.id)}
                    aria-current={isCurrent ? 'step' : undefined}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
                      isCurrent
                        ? 'bg-blue-50/70 border-blue-200 text-slate-900'
                        : isCompleted
                          ? 'bg-emerald-50/40 border-emerald-200/80 text-slate-800 hover:bg-emerald-50/80'
                          : isClickable
                            ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            : 'bg-slate-50/70 border-slate-200/70 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 tabular-nums ${
                        isCurrent
                          ? 'bg-blue-700 text-white'
                          : isCompleted
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {step.id === 3 && isAnalyzing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : isCompleted ? (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        step.id
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-semibold truncate">
                        {step.label}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {step.id === 3 && isAnalyzing
                          ? 'AI is analyzing your spreadsheet...'
                          : step.subtitle}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
    </div>
  );
};
