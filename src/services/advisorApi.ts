import {
  AdvisoryReport,
  DatasetProfilePayload,
  DocQaMessage,
  DocumentAnalysisResult,
} from '../types/analytics';

const CACHE_PREFIX = 'datapulse_ai_cache_v1';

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
    const parsed = JSON.parse(raw) as AdvisoryReport;
    if (!parsed || !parsed.datasetSummary || !Array.isArray(parsed.analyticalObjectives)) {
      return null;
    }
    return {
      ...parsed,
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
  const report: AdvisoryReport = {
    ...(data as AdvisoryReport),
    analysisDurationMs: (data as AdvisoryReport).analysisDurationMs ?? clientElapsedMs,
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
