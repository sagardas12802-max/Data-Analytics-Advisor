export type InferredDataType =
  | 'Numeric'
  | 'Categorical'
  | 'Date/Time'
  | 'Boolean'
  | 'Text';

export interface NumericStats {
  min: number;
  max: number;
  mean: number;
  median: number;
  stdDev: number;
  skewness: number;
  outlierCount: number;
}

export interface CategoricalTopValue {
  value: string;
  count: number;
  percentage: number;
}

export interface DateRangeStats {
  minDate: string;
  maxDate: string;
}

export interface TextLengthStats {
  avgLength: number;
  maxLength: number;
}

export interface ColumnProfile {
  name: string;
  inferredType: InferredDataType;
  nonNullCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  uniquePct: number;
  sampleValues: string[];
  numericStats?: NumericStats;
  topCategories?: CategoricalTopValue[];
  dateStats?: DateRangeStats;
  textStats?: TextLengthStats;
}

export type RawRow = Record<string, string | number | boolean | Date | null | undefined>;

export interface DatasetProfile {
  fileName: string;
  fileSizeBytes: number;
  fileFormat: 'CSV' | 'XLSX' | 'XLS' | 'SAMPLE';
  sheetName?: string;
  totalRows: number;
  totalColumns: number;
  duplicateRowCount: number;
  duplicateRowPct: number;
  totalMissingCells: number;
  completenessPct: number;
  dataHealthScore: number;
  columns: ColumnProfile[];
  previewRows: Record<string, string>[];
  sampleRowsForAI: Record<string, string>[];
  parsedAt: string;
}

export interface DatasetProfilePayload {
  fileName: string;
  totalRows: number;
  totalColumns: number;
  duplicateRowCount: number;
  completenessPct: number;
  dataHealthScore: number;
  columns: ColumnProfile[];
  sampleRows: Record<string, string>[];
  customFocus?: string;
}

export type SeverityLevel = 'High' | 'Medium' | 'Low';

export interface DataCleanupIssue {
  columnOrScope: string;
  issueType: string;
  severity: SeverityLevel;
  plainEnglishIssue: string;
  simpleFixStep: string;
}

export interface RankedAlgorithm {
  rank: number;
  name: string;
  family: string;
  bestForSummary: string;
  plainEnglishWhy: string;
  technicalJustification: string;
  strengths: string[];
  tradeoffs: string[];
  implementationNotes: string;
}

export interface AnalyticalObjective {
  id: string;
  title: string;
  problemType: string;
  plainEnglishGoal: string;
  businessQuestion: string;
  targetVariable: string;
  inputFeatures: string[];
  evaluationMetrics: string[];
  rankedAlgorithms: RankedAlgorithm[];
}

export interface StatisticalTechnique {
  techniqueName: string;
  category: string;
  applicableColumns: string[];
  plainEnglishPurpose: string;
  analystDetails: string;
  interpretationGuide: string;
}

export interface ExpectedKpi {
  metricName: string;
  targetDirection: string;
  measurementApproach: string;
}

export interface RiskLimitation {
  riskTitle: string;
  severity: SeverityLevel;
  description: string;
  mitigation: string;
}

export interface AdvisoryReport {
  datasetSummary: {
    inferredDomain: string;
    executiveOverview: string;
    structuralHighlights: string[];
  };
  dataCleanupPlan: {
    overallAssessment: string;
    issuesFoundSummary: string[];
    simpleFixStepsSummary: string[];
    detailedItems: DataCleanupIssue[];
  };
  analyticalObjectives: AnalyticalObjective[];
  statisticalTechniques: StatisticalTechnique[];
  businessImpactAndLimitations: {
    realWorldApplications: string[];
    expectedKpis: ExpectedKpi[];
    limitationsAndRisks: RiskLimitation[];
  };
  generatedAt: string;
  modelUsed: string;
}

export type AppStep = 1 | 2 | 3;
export type AdvisoryTab = 'cleanup' | 'goals' | 'models' | 'impact';
