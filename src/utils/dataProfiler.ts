import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import {
  CardinalityFlag,
  ColumnProfile,
  CompactColumnProfile,
  DatasetProfile,
  DatasetProfilePayload,
  InferredDataType,
  NumericStats,
  RawRow,
} from '../types/analytics';

export interface ParsedWorkbookSession {
  fileName: string;
  fileSizeBytes: number;
  fileFormat: 'XLSX' | 'XLS';
  workbook: XLSX.WorkBook;
  sheetNames: string[];
}

export interface ParsedUploadResult {
  profile: DatasetProfile;
  workbookSession: ParsedWorkbookSession | null;
}

const STRICT_BOOLEAN_TOKENS = new Set(['true', 'false', 'yes', 'no']);
const BINARY_BOOLEAN_TOKENS = new Set(['true', 'false', 'yes', 'no', 'y', 'n', 't', 'f', '0', '1']);
const MISSING_TOKENS = new Set(['', 'null', 'na', 'n/a', 'nan', 'none', 'undefined']);

const DATE_PATTERNS = [
  /^\d{4}-\d{1,2}-\d{1,2}(?:[T\s]\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/,
  /^\d{1,2}\/\d{1,2}\/\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/,
  /^\d{1,2}-\d{1,2}-\d{2,4}$/,
  /^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4}$/i,
];

function isMissingValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'number') return !Number.isFinite(value);
  if (typeof value === 'boolean') return false;
  if (value instanceof Date) return Number.isNaN(value.getTime());
  const trimmed = String(value).trim();
  if (trimmed === '') return true;
  return MISSING_TOKENS.has(trimmed.toLowerCase());
}

function parseNumericValue(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'boolean' || value instanceof Date) return null;
  const raw = String(value).trim();
  if (raw === '') return null;
  const cleaned = raw.replace(/^[$€£¥]/, '').replace(/,/g, '').replace(/%$/, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseDateTimestamp(value: unknown): number | null {
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length < 6 || trimmed.length > 35) return null;
  if (/^\d+(\.\d+)?$/.test(trimmed)) return null;
  const matchesPattern = DATE_PATTERNS.some((pattern) => pattern.test(trimmed));
  if (!matchesPattern) return null;
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

function formatDateSpanLabel(spanDays: number): string {
  if (spanDays <= 0) return 'Same day';
  if (spanDays === 1) return '1 day';
  if (spanDays < 60) return `${spanDays} days`;
  if (spanDays < 730) return `${(spanDays / 30.44).toFixed(1)} mos`;
  return `${(spanDays / 365.25).toFixed(1)} yrs`;
}

function computeNumericStats(values: number[]): NumericStats {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const min = sorted[0];
  const max = sorted[n - 1];

  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += sorted[i];
  }
  const mean = sum / n;
  const median =
    n % 2 === 0
      ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2
      : sorted[Math.floor(n / 2)];

  let sqDiffSum = 0;
  for (let i = 0; i < n; i++) {
    const d = sorted[i] - mean;
    sqDiffSum += d * d;
  }
  const variance = n > 1 ? sqDiffSum / (n - 1) : 0;
  const stdDev = Math.sqrt(variance);

  let skewness = 0;
  if (n > 2 && stdDev > 0) {
    let m3Sum = 0;
    for (let i = 0; i < n; i++) {
      const z = (sorted[i] - mean) / stdDev;
      m3Sum += z * z * z;
    }
    skewness = m3Sum / n;
  }

  // IQR-based outlier detection (Tukey 1.5x IQR fences)
  const q1 = sorted[Math.floor((n - 1) * 0.25)];
  const q3 = sorted[Math.floor((n - 1) * 0.75)];
  const iqr = q3 - q1;
  let outlierCount = 0;
  if (iqr > 0) {
    const lowerFence = q1 - 1.5 * iqr;
    const upperFence = q3 + 1.5 * iqr;
    for (let i = 0; i < n; i++) {
      if (sorted[i] < lowerFence || sorted[i] > upperFence) {
        outlierCount++;
      }
    }
  }

  return {
    min: Number(min.toFixed(4)),
    max: Number(max.toFixed(4)),
    mean: Number(mean.toFixed(4)),
    median: Number(median.toFixed(4)),
    stdDev: Number(stdDev.toFixed(4)),
    skewness: Number(skewness.toFixed(3)),
    outlierCount,
  };
}

function inferColumnProfile(
  columnName: string,
  rawValues: unknown[],
  totalRows: number
): ColumnProfile {
  const nonNullStrings: string[] = [];
  const parsedNumbers: number[] = [];
  const parsedTimestamps: number[] = [];

  let missingCount = 0;
  let nativeBoolCount = 0;
  let strictBoolCount = 0;
  let binaryBoolCount = 0;
  let dateMatches = 0;
  let lengthSum = 0;
  let maxLength = 0;
  let longSpaceCount = 0;

  for (let i = 0; i < rawValues.length; i++) {
    const val = rawValues[i];
    if (isMissingValue(val)) {
      missingCount++;
      continue;
    }

    let strVal: string;
    if (val instanceof Date) {
      strVal = val.toISOString().slice(0, 10);
      dateMatches++;
      parsedTimestamps.push(val.getTime());
    } else if (typeof val === 'boolean') {
      strVal = val ? 'True' : 'False';
      nativeBoolCount++;
      strictBoolCount++;
      binaryBoolCount++;
    } else if (typeof val === 'number') {
      strVal = String(val);
      parsedNumbers.push(val);
      if (val === 0 || val === 1) {
        binaryBoolCount++;
      }
    } else {
      strVal = String(val).trim();
      const lower = strVal.toLowerCase();
      if (STRICT_BOOLEAN_TOKENS.has(lower)) strictBoolCount++;
      if (BINARY_BOOLEAN_TOKENS.has(lower)) binaryBoolCount++;

      const ts = parseDateTimestamp(strVal);
      if (ts !== null) {
        dateMatches++;
        parsedTimestamps.push(ts);
      } else {
        const num = parseNumericValue(strVal);
        if (num !== null) {
          parsedNumbers.push(num);
        }
      }
    }

    nonNullStrings.push(strVal);
    const len = strVal.length;
    lengthSum += len;
    if (len > maxLength) maxLength = len;
    if (len > 22 && strVal.includes(' ')) longSpaceCount++;
  }

  const nonNullCount = nonNullStrings.length;
  const missingPct = totalRows > 0 ? Number(((missingCount / totalRows) * 100).toFixed(2)) : 0;

  const frequencyMap = new Map<string, number>();
  for (let i = 0; i < nonNullCount; i++) {
    const s = nonNullStrings[i];
    frequencyMap.set(s, (frequencyMap.get(s) ?? 0) + 1);
  }
  const uniqueCount = frequencyMap.size;
  const uniquePct = nonNullCount > 0 ? Number(((uniqueCount / nonNullCount) * 100).toFixed(2)) : 0;

  // 3 clean sample values
  const sampleValues: string[] = [];
  for (const key of frequencyMap.keys()) {
    sampleValues.push(key.length > 44 ? `${key.slice(0, 41)}...` : key);
    if (sampleValues.length >= 3) break;
  }

  if (nonNullCount === 0) {
    return {
      name: columnName,
      inferredType: 'Free Text',
      nonNullCount: 0,
      missingCount,
      missingPct,
      uniqueCount: 0,
      uniquePct: 0,
      cardinalityFlag: null,
      sampleValues: [],
    };
  }

  const isBoolean =
    uniqueCount <= 2 &&
    (nativeBoolCount / nonNullCount >= 0.95 ||
      strictBoolCount / nonNullCount >= 0.95 ||
      (binaryBoolCount / nonNullCount >= 0.98 &&
        /(^is_|^has_|flag|active|enabled|churn|returned|bool|survived|default)/i.test(columnName)));

  const isDate = !isBoolean && dateMatches / nonNullCount >= 0.85;
  const isNumeric = !isBoolean && !isDate && parsedNumbers.length / nonNullCount >= 0.88;

  const avgLength = lengthSum / nonNullCount;

  let inferredType: InferredDataType;
  if (isBoolean) {
    inferredType = 'Boolean';
  } else if (isDate) {
    inferredType = 'Date/Time';
  } else if (isNumeric) {
    inferredType = 'Numeric';
  } else if (
    avgLength > 34 ||
    (longSpaceCount / nonNullCount > 0.45 && uniquePct > 50) ||
    (uniqueCount > 40 && uniquePct > 75 && avgLength > 14)
  ) {
    inferredType = 'Free Text';
  } else if (uniqueCount <= 35 || uniquePct <= 38) {
    inferredType = 'Categorical';
  } else {
    inferredType = 'Free Text';
  }

  let cardinalityFlag: CardinalityFlag = null;
  if (nonNullCount >= 2 && uniqueCount === 1) {
    cardinalityFlag = 'constant';
  } else if (nonNullCount >= 2 && uniqueCount === nonNullCount) {
    const looksLikeIdName = /(^id$|_id$|id$|^uuid|key|code|serial|account|order_no|invoice)/i.test(
      columnName
    );
    const allIntegers =
      inferredType === 'Numeric' &&
      parsedNumbers.length === nonNullCount &&
      parsedNumbers.every((n) => Number.isInteger(n));
    if (inferredType !== 'Numeric' || allIntegers || looksLikeIdName) {
      cardinalityFlag = 'id';
    }
  }

  const profile: ColumnProfile = {
    name: columnName,
    inferredType,
    nonNullCount,
    missingCount,
    missingPct,
    uniqueCount,
    uniquePct,
    cardinalityFlag,
    sampleValues,
  };

  if (inferredType === 'Numeric' && parsedNumbers.length > 0) {
    profile.numericStats = computeNumericStats(parsedNumbers);
  } else if (inferredType === 'Categorical' || inferredType === 'Boolean') {
    profile.topCategories = Array.from(frequencyMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([value, count]) => ({
        value,
        count,
        percentage: Number(((count / nonNullCount) * 100).toFixed(1)),
      }));
  } else if (inferredType === 'Date/Time' && parsedTimestamps.length > 0) {
    let minTs = parsedTimestamps[0];
    let maxTs = parsedTimestamps[0];
    for (let i = 1; i < parsedTimestamps.length; i++) {
      if (parsedTimestamps[i] < minTs) minTs = parsedTimestamps[i];
      if (parsedTimestamps[i] > maxTs) maxTs = parsedTimestamps[i];
    }
    const spanDays = Math.max(0, Math.round((maxTs - minTs) / 86400000));
    profile.dateStats = {
      minDate: new Date(minTs).toISOString().slice(0, 10),
      maxDate: new Date(maxTs).toISOString().slice(0, 10),
      spanDays,
      spanLabel: formatDateSpanLabel(spanDays),
    };
  } else if (inferredType === 'Free Text') {
    profile.textStats = {
      avgLength: Math.round(avgLength),
      maxLength,
    };
  }

  return profile;
}

function normalizeRowToStrings(
  row: RawRow,
  headers: string[],
  maxCellLen = 160
): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < headers.length; i++) {
    const h = headers[i];
    const val = row[h];
    if (isMissingValue(val)) {
      out[h] = '';
    } else if (val instanceof Date) {
      out[h] = val.toISOString().slice(0, 10);
    } else if (typeof val === 'boolean') {
      out[h] = val ? 'True' : 'False';
    } else {
      const str = String(val).trim();
      out[h] = str.length > maxCellLen ? `${str.slice(0, maxCellLen - 3)}...` : str;
    }
  }
  return out;
}

export function buildDatasetProfile(params: {
  rows: RawRow[];
  explicitHeaders?: string[];
  fileName: string;
  fileSizeBytes: number;
  fileFormat: 'CSV' | 'XLSX' | 'XLS';
  sheetName?: string;
  availableSheets?: string[];
}): DatasetProfile {
  const startMs = performance.now();
  const {
    rows,
    explicitHeaders,
    fileName,
    fileSizeBytes,
    fileFormat,
    sheetName,
    availableSheets,
  } = params;

  if (!rows || rows.length === 0) {
    throw new Error(
      'The uploaded file contains no data rows. Please ensure it includes headers and at least 2 rows of data.'
    );
  }

  // Collect ordered non-empty headers
  const headerSet = new Set<string>();
  if (explicitHeaders && explicitHeaders.length > 0) {
    for (const key of explicitHeaders) {
      const trimmedKey = key.trim();
      if (trimmedKey && trimmedKey !== '__parsed_extra' && !trimmedKey.startsWith('__EMPTY')) {
        headerSet.add(key);
      }
    }
  } else {
    for (const row of rows.slice(0, 50)) {
      for (const key of Object.keys(row)) {
        const trimmedKey = key.trim();
        if (trimmedKey && trimmedKey !== '__parsed_extra' && !trimmedKey.startsWith('__EMPTY')) {
          headerSet.add(key);
        }
      }
    }
  }

  const headers = Array.from(headerSet);
  if (headers.length === 0) {
    throw new Error(
      'No column headers were detected in the first row. Please ensure row 1 contains valid column names.'
    );
  }

  // Filter completely blank rows
  const validRows: RawRow[] = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    let hasValue = false;
    for (let c = 0; c < headers.length; c++) {
      if (!isMissingValue(row[headers[c]])) {
        hasValue = true;
        break;
      }
    }
    if (hasValue) {
      validRows.push(row);
    }
  }

  if (validRows.length === 0) {
    throw new Error('All rows in the uploaded dataset appear to be empty.');
  }

  if (validRows.length < 2) {
    throw new Error(
      `The dataset${sheetName ? ` (worksheet "${sheetName}")` : ''} contains only ${validRows.length} data row. At least 2 data rows are required for profiling and modeling.`
    );
  }

  const totalRows = validRows.length;
  const totalColumns = headers.length;

  // Single-pass duplicate detection + column slice extraction
  const columnSlices: unknown[][] = headers.map(() => new Array(totalRows));
  const seenSignatures = new Set<string>();
  let duplicateRowCount = 0;

  for (let r = 0; r < totalRows; r++) {
    const row = validRows[r];
    const sigParts = new Array<string>(totalColumns);

    for (let c = 0; c < totalColumns; c++) {
      const val = row[headers[c]];
      columnSlices[c][r] = val;
      if (isMissingValue(val)) {
        sigParts[c] = '\u0000';
      } else if (val instanceof Date) {
        sigParts[c] = val.toISOString();
      } else {
        sigParts[c] = String(val).trim();
      }
    }

    const sig = sigParts.join('\u001f');
    if (seenSignatures.has(sig)) {
      duplicateRowCount++;
    } else {
      seenSignatures.add(sig);
    }
  }

  const duplicateRowPct = Number(((duplicateRowCount / totalRows) * 100).toFixed(2));

  // Deep Column-by-Column Profiler
  const columns: ColumnProfile[] = new Array(totalColumns);
  let totalMissingCells = 0;

  for (let c = 0; c < totalColumns; c++) {
    const colProfile = inferColumnProfile(headers[c], columnSlices[c], totalRows);
    columns[c] = colProfile;
    totalMissingCells += colProfile.missingCount;
  }

  const totalCells = totalRows * totalColumns;
  const completenessPct =
    totalCells > 0
      ? Number((((totalCells - totalMissingCells) / totalCells) * 100).toFixed(2))
      : 100;

  // Transparent Data Health Score (0-100)
  const duplicatePenalty = Math.min(20, duplicateRowPct * 1.5);
  const highMissingColumns = columns.filter((c) => c.missingPct >= 15).length;
  const emptyColumns = columns.filter((c) => c.nonNullCount === 0).length;
  const outlierCols = columns.filter(
    (c) => c.numericStats && c.numericStats.outlierCount > Math.max(2, totalRows * 0.05)
  ).length;
  const rawHealth =
    completenessPct - duplicatePenalty - highMissingColumns * 2.5 - emptyColumns * 6 - outlierCols * 1.5;
  const dataHealthScore = Math.max(0, Math.min(100, Math.round(rawHealth)));

  // First 10 rows for visual preview table
  const previewRows = validRows.slice(0, 10).map((r) => normalizeRowToStrings(r, headers, 160));
  const sampleRowsForAI = validRows.slice(0, 10).map((r) => normalizeRowToStrings(r, headers, 100));

  const profilingDurationMs = Math.max(1, Math.round(performance.now() - startMs));

  return {
    fileName,
    fileSizeBytes,
    fileFormat,
    sheetName,
    availableSheets,
    totalRows,
    totalColumns,
    duplicateRowCount,
    duplicateRowPct,
    totalMissingCells,
    completenessPct,
    dataHealthScore,
    profilingDurationMs,
    columns,
    previewRows,
    sampleRowsForAI,
    parsedAt: new Date().toISOString(),
  };
}

export function createAiPayload(
  profile: DatasetProfile,
  customFocus?: string
): DatasetProfilePayload {
  const compactColumns: CompactColumnProfile[] = profile.columns.map((col) => ({
    name: col.name,
    type: col.inferredType,
    missingPct: col.missingPct,
    uniqueCount: col.uniqueCount,
  }));

  const leanSampleRows = profile.sampleRowsForAI.slice(0, 3).map((row) => {
    const trimmed: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) {
      trimmed[k] = v.length > 48 ? `${v.slice(0, 45)}...` : v;
    }
    return trimmed;
  });

  return {
    fileName: profile.fileName,
    sheetName: profile.sheetName,
    totalRows: profile.totalRows,
    totalColumns: profile.totalColumns,
    duplicateRowCount: profile.duplicateRowCount,
    columns: compactColumns,
    sampleRows: leanSampleRows,
    customFocus: customFocus?.trim() || undefined,
  };
}

export function parseExcelSheetProfile(
  session: ParsedWorkbookSession,
  sheetName: string
): DatasetProfile {
  const worksheet = session.workbook.Sheets[sheetName];
  if (!worksheet || !worksheet['!ref']) {
    throw new Error(`Worksheet "${sheetName}" is empty and contains no cells.`);
  }

  // Extract raw row matrix first to verify row 1 contains real headers
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: null,
    raw: true,
  });

  if (!matrix || matrix.length === 0) {
    throw new Error(`Worksheet "${sheetName}" contains no rows.`);
  }

  const headerRow = matrix[0] ?? [];
  const hasAnyHeader = headerRow.some((cell) => !isMissingValue(cell));
  if (!hasAnyHeader) {
    throw new Error(
      `No column headers were found in row 1 of worksheet "${sheetName}". Please add column titles to the first row.`
    );
  }

  const rawRows = XLSX.utils.sheet_to_json<RawRow>(worksheet, {
    defval: null,
    raw: true,
  });

  // Normalize trimmed header keys across Excel rows
  const sanitizedRows: RawRow[] = rawRows.map((row) => {
    const clean: RawRow = {};
    for (const [k, v] of Object.entries(row)) {
      const trimmedKey = k.trim();
      if (trimmedKey && !trimmedKey.startsWith('__EMPTY')) {
        clean[trimmedKey] = v;
      }
    }
    return clean;
  });

  return buildDatasetProfile({
    rows: sanitizedRows,
    fileName: session.fileName,
    fileSizeBytes: session.fileSizeBytes,
    fileFormat: session.fileFormat,
    sheetName,
    availableSheets: session.sheetNames,
  });
}

export async function parseUploadedFile(file: File): Promise<ParsedUploadResult> {
  const lowerName = file.name.toLowerCase();
  const isCsv = lowerName.endsWith('.csv');
  const isXlsx = lowerName.endsWith('.xlsx');
  const isXls = lowerName.endsWith('.xls');

  if (!isCsv && !isXlsx && !isXls) {
    throw new Error(
      `Unsupported file format ("${file.name}"). Only .csv, .xlsx, and .xls files are supported.`
    );
  }

  if (file.size === 0) {
    throw new Error('The uploaded file is empty (0 bytes). Please choose a valid dataset.');
  }

  if (file.size > 50 * 1024 * 1024) {
    throw new Error(
      'File exceeds the 50 MB client-side profiling limit. Please upload a smaller extract.'
    );
  }

  if (isCsv) {
    const headSample = await file.slice(0, 2048).text();
    if (!headSample.trim()) {
      throw new Error('The uploaded CSV file contains only whitespace and no data.');
    }
    if (headSample.includes('\u0000')) {
      throw new Error(
        'This file appears to contain binary content rather than valid CSV text.'
      );
    }

    return new Promise<ParsedUploadResult>((resolve, reject) => {
      Papa.parse<RawRow>(file, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: true,
        transformHeader: (header: string) => header.replace(/^\uFEFF/, '').trim(),
        complete: (results) => {
          const fields = results.meta?.fields ?? [];
          const validHeaders = fields.filter((f) => f && f.trim().length > 0);

          if (validHeaders.length === 0) {
            reject(
              new Error(
                'No column headers were detected in row 1 of this CSV file. Please verify your header row.'
              )
            );
            return;
          }

          if (results.errors.length > 0 && (!results.data || results.data.length === 0)) {
            reject(
              new Error(
                `Unable to parse CSV: ${results.errors[0].message || 'Malformed CSV structure.'}`
              )
            );
            return;
          }

          if (!results.data || results.data.length < 2) {
            reject(
              new Error(
                `This CSV file has ${results.data?.length ?? 0} data row(s). At least 2 data rows are required for profiling.`
              )
            );
            return;
          }

          try {
            const profile = buildDatasetProfile({
              rows: results.data,
              explicitHeaders: validHeaders,
              fileName: file.name,
              fileSizeBytes: file.size,
              fileFormat: 'CSV',
            });
            resolve({ profile, workbookSession: null });
          } catch (err) {
            reject(err);
          }
        },
        error: (error) => {
          reject(new Error(`Unable to read CSV file: ${error.message}`));
        },
      });
    });
  }

  // Excel (.xlsx / .xls) via SheetJS
  const buffer = await file.arrayBuffer();
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  } catch {
    throw new Error(
      'Unable to parse Excel workbook. Please verify the file is not corrupted or password-protected.'
    );
  }

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('The Excel workbook does not contain any worksheets.');
  }

  const session: ParsedWorkbookSession = {
    fileName: file.name,
    fileSizeBytes: file.size,
    fileFormat: isXlsx ? 'XLSX' : 'XLS',
    workbook,
    sheetNames: workbook.SheetNames,
  };

  const firstSheetName = workbook.SheetNames[0];
  const profile = parseExcelSheetProfile(session, firstSheetName);

  return {
    profile,
    workbookSession: session,
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatNumber(val: number): string {
  if (!Number.isFinite(val)) return '—';
  if (Math.abs(val) >= 10000) {
    return val.toLocaleString('en-US', { maximumFractionDigits: 1 });
  }
  if (Number.isInteger(val)) {
    return val.toLocaleString('en-US');
  }
  return val.toLocaleString('en-US', { maximumFractionDigits: 2 });
}
