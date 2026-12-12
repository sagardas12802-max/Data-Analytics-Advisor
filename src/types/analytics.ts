export type InferredDataType =
  | 'Numeric'
  | 'Categorical'
  | 'Date/Time'
  | 'Boolean'
  | 'Free Text';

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
  spanDays: number;
  spanLabel: string;
}

export interface TextLengthStats {
  avgLength: number;
  maxLength: number;
}

export type CardinalityFlag = 'id' | 'constant' | null;

export interface ColumnProfile {
  name: string;
  inferredType: InferredDataType;
  nonNullCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  uniquePct: number;
  cardinalityFlag: CardinalityFlag;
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
  fileFormat: 'CSV' | 'XLSX' | 'XLS';
  sheetName?: string;
  availableSheets?: string[];
  totalRows: number;
  totalColumns: number;
  duplicateRowCount: number;
  duplicateRowPct: number;
  totalMissingCells: number;
  completenessPct: number;
  dataHealthScore: number;
  profilingDurationMs: number;
  columns: ColumnProfile[];
  previewRows: Record<string, string>[];
  sampleRowsForAI: Record<string, string>[];
  parsedAt: string;
}

export interface CompactColumnProfile {
  name: string;
  type: InferredDataType;
  missingPct: number;
  uniqueCount: number;
}

export interface DatasetProfilePayload {
  fileName: string;
  sheetName?: string;
  totalRows: number;
  totalColumns: number;
  duplicateRowCount: number;
  columns: CompactColumnProfile[];
  sampleRows: Record<string, string>[];
  customFocus?: string;
}

export type SeverityLevel = 'High' | 'Medium' | 'Low';

export interface DataQualityIssue {
  issue: string;
  affectedColumns: string[];
  severity: SeverityLevel;
  fixStep: string;
}

export interface AnalyticalObjective {
  goalTitle: string;
  problemType: string;
  targetVariable: string;
  inputVariables: string[];
  businessQuestion: string;
}

export interface RankedAlgorithmItem {
  rank: 1 | 2 | 3;
  algorithmName: string;
  fitLabel: string;
  whyItFits: string[];
  pros: string;
  cons: string;
}

export interface ObjectiveAlgorithms {
  objectiveTitle: string;
  rankedAlgorithms: RankedAlgorithmItem[];
}

export interface StatisticalTechnique {
  techniqueName: string;
  columnsToAnalyze: string[];
  insightGained: string;
}

export interface BusinessImpactAndRisks {
  applications: string[];
  expectedOutcomes: string[];
  limitationsAndRisks: string[];
}

export interface AdvisoryReport {
  datasetSummary: string;
  dataQuality: DataQualityIssue[];
  analyticalObjectives: AnalyticalObjective[];
  algorithmRecommendations: ObjectiveAlgorithms[];
  statisticalTechniques: StatisticalTechnique[];
  businessImpactAndRisks: BusinessImpactAndRisks;
  generatedAt: string;
  modelUsed: string;
  analysisDurationMs?: number;
  fromCache?: boolean;
}

export type WorkspaceSection =
  | 'overview'
  | 'cleanup'
  | 'goals'
  | 'models'
  | 'impact'
  | 'documents'
  | 'translate';

export interface DocumentExtractedItem {
  label: string;
  value: string;
  context: string;
}

export interface DocumentAnalysisResult {
  fileName: string;
  mimeType: string;
  documentTypeLabel: string;
  documentOverview: string;
  keyPoints: string[];
  extractedData: DocumentExtractedItem[];
  recommendedQuestions: string[];
  analysisDurationMs: number;
  modelUsed: string;
}

export interface DocQaMessage {
  role: 'user' | 'assistant';
  text: string;
  citations?: string[];
}
