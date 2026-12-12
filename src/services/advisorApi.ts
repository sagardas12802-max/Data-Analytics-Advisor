import {
  AdvisoryReport,
  DatasetProfilePayload,
  DocQaMessage,
  DocumentAnalysisResult,
} from '../types/analytics';

const CACHE_PREFIX = 'datapulse_ai_cache_v2';

function normalizeAdvisoryReport(raw: unknown): AdvisoryReport | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<AdvisoryReport>;
  if (!obj.datasetSummary && !Array.isArray(obj.analyticalObjectives)) {
    return null;
  }

  return {
    datasetSummary: String(obj.datasetSummary ?? ''),
    dataQuality: Array.isArray(obj.dataQuality)
      ? obj.dataQuality.map((item) => ({
          issue: String(item?.issue ?? ''),
          affectedColumns: Array.isArray(item?.affectedColumns) ? item.affectedColumns : [],
          severity:
            item?.severity === 'High' || item?.severity === 'Medium' || item?.severity === 'Low'
              ? item.severity
              : 'Medium',
          fixStep: String(item?.fixStep ?? ''),
        }))
      : [],
    analyticalObjectives: Array.isArray(obj.analyticalObjectives)
      ? obj.analyticalObjectives.map((goal) => ({
          goalTitle: String(goal?.goalTitle ?? ''),
          problemType: String(goal?.problemType ?? ''),
          targetVariable: String(goal?.targetVariable ?? ''),
          inputVariables: Array.isArray(goal?.inputVariables) ? goal.inputVariables : [],
          businessQuestion: String(goal?.businessQuestion ?? ''),
        }))
      : [],
    algorithmRecommendations: Array.isArray(obj.algorithmRecommendations)
      ? obj.algorithmRecommendations.map((rec) => ({
          objectiveTitle: String(rec?.objectiveTitle ?? ''),
          rankedAlgorithms: Array.isArray(rec?.rankedAlgorithms)
            ? rec.rankedAlgorithms.map((algo, idx) => ({
                rank:
                  algo?.rank === 1 || algo?.rank === 2 || algo?.rank === 3
                    ? algo.rank
                    : ((idx + 1) as 1 | 2 | 3),
                algorithmName: String(algo?.algorithmName ?? ''),
                fitLabel: String(algo?.fitLabel ?? ''),
                whyItFits: Array.isArray(algo?.whyItFits) ? algo.whyItFits : [],
                pros: String(algo?.pros ?? ''),
                cons: String(algo?.cons ?? ''),
              }))
            : [],
        }))
      : [],
    statisticalTechniques: Array.isArray(obj.statisticalTechniques)
      ? obj.statisticalTechniques.map((tech) => ({
          techniqueName: String(tech?.techniqueName ?? ''),
          columnsToAnalyze: Array.isArray(tech?.columnsToAnalyze) ? tech.columnsToAnalyze : [],
          insightGained: String(tech?.insightGained ?? ''),
        }))
      : [],
    businessImpactAndRisks: {
      applications: Array.isArray(obj.businessImpactAndRisks?.applications)
        ? obj.businessImpactAndRisks.applications
        : [],
      expectedOutcomes: Array.isArray(obj.businessImpactAndRisks?.expectedOutcomes)
        ? obj.businessImpactAndRisks.expectedOutcomes
        : [],
      limitationsAndRisks: Array.isArray(obj.businessImpactAndRisks?.limitationsAndRisks)
        ? obj.businessImpactAndRisks.limitationsAndRisks
        : [],
    },
    generatedAt: String(obj.generatedAt ?? new Date().toISOString()),
    modelUsed: String(obj.modelUsed ?? 'gemini-3.5-flash-lite'),
    analysisDurationMs: obj.analysisDurationMs,
    fromCache: Boolean(obj.fromCache),
  };
}

export function buildCacheKey(
  fileName: string,
  totalRows: number,
  customFocus?: string,
  sheetName?: string
): string {
  const focusPart = customFocus?.trim().toLowerCase() || 'default';
  const sheetPart = sheetName?.trim() || 'default';
  return `${CACHE_PREFIX}:${fileName}:${sheetPart}:${totalRows}:${focusPart}`;
}

export function getCachedAdvisoryReport(
  fileName: string,
  totalRows: number,
  customFocus?: string,
  sheetName?: string
): AdvisoryReport | null {
  try {
    const raw = sessionStorage.getItem(
      buildCacheKey(fileName, totalRows, customFocus, sheetName)
    );
    if (!raw) return null;
    const normalized = normalizeAdvisoryReport(JSON.parse(raw));
    if (!normalized) return null;
    return {
      ...normalized,
      fromCache: true,
    };
  } catch {
    return null;
  }
}

export function saveAdvisoryReportToCache(
  fileName: string,
  totalRows: number,
  report: AdvisoryReport,
  customFocus?: string,
  sheetName?: string
): void {
  try {
    const key = buildCacheKey(fileName, totalRows, customFocus, sheetName);
    sessionStorage.setItem(key, JSON.stringify({ ...report, fromCache: false }));
  } catch {
    // Ignore sessionStorage quota issues
  }
}

export async function requestAdvisoryReport(
  payload: DatasetProfilePayload,
  options?: { signal?: AbortSignal; bypassCache?: boolean }
): Promise<AdvisoryReport> {
  if (!options?.bypassCache) {
    const cached = getCachedAdvisoryReport(
      payload.fileName,
      payload.totalRows,
      payload.customFocus,
      payload.sheetName
    );
    if (cached) {
      return cached;
    }
  }

  const clientStart = performance.now();
  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: options?.signal,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : { error: await response.text() };

  if (!response.ok) {
    throw new Error(
      data?.error || `Analysis request failed with status ${response.status}.`
    );
  }

  const clientElapsedMs = Math.round(performance.now() - clientStart);
  const normalized = normalizeAdvisoryReport(data);
  if (!normalized) {
    throw new Error('The AI advisor returned an incomplete response. Please click Retry.');
  }

  const report: AdvisoryReport = {
    ...normalized,
    analysisDurationMs: normalized.analysisDurationMs ?? clientElapsedMs,
    fromCache: false,
  };

  saveAdvisoryReportToCache(
    payload.fileName,
    payload.totalRows,
    report,
    payload.customFocus,
    payload.sheetName
  );

  return report;
}

export async function analyzeDocumentFile(params: {
  fileName: string;
  mimeType: string;
  dataBase64: string;
}): Promise<DocumentAnalysisResult> {
  const response = await fetch('/api/analyze-doc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : { error: await response.text() };

  if (!response.ok) {
    throw new Error(data?.error || 'Failed to analyze document.');
  }

  return data as DocumentAnalysisResult;
}

export async function askDocumentQuestion(params: {
  fileName: string;
  mimeType: string;
  dataBase64: string;
  question: string;
  history: DocQaMessage[];
}): Promise<{ answer: string; citations: string[] }> {
  const response = await fetch('/api/ask-doc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : { error: await response.text() };

  if (!response.ok) {
    throw new Error(data?.error || 'Failed to answer document question.');
  }

  return data as { answer: string; citations: string[] };
}
