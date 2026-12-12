import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import {
  ColumnProfile,
  CompactColumnProfile,
  DatasetProfile,
  DatasetProfilePayload,
  InferredDataType,
  NumericStats,
  RawRow,
} from '../types/analytics';

const BOOLEAN_TOKENS = new Set([
  'true',
  'false',
  'yes',
  'no',
  'y',
  'n',
  't',
  'f',
  '0',
  '1',
]);

const STRICT_BOOLEAN_TOKENS = new Set(['true', 'false', 'yes', 'no']);

const DATE_PATTERNS = [
  /^\d{4}-\d{1,2}-\d{1,2}(?:[T\s]\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/,
  /^\d{1,2}\/\d{1,2}\/\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/,
  /^\d{1,2}-\d{1,2}-\d{2,4}$/,
  /^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4}$/i,
];

function isMissingValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'number' && Number.isNaN(value)) return true;
  const trimmed = String(value).trim();
  if (trimmed === '') return true;
  const lower = trimmed.toLowerCase();
  return lower === 'null' || lower === 'na' || lower === 'n/a' || lower === 'nan' || lower === 'none';
}

function parseNumericToken(raw: string): number | null {
  const cleaned = raw.trim().replace(/^[$€£¥]/, '').replace(/,/g, '').replace(/%$/, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function isLikelyDateString(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 6 || trimmed.length > 35) return false;
  if (/^\d+(\.\d+)?$/.test(trimmed)) return false;
  const matchesPattern = DATE_PATTERNS.some((pattern) => pattern.test(trimmed));
  if (!matchesPattern) return false;
  const parsed = Date.parse(trimmed);
  return !Number.isNaN(parsed);
}

function computeNumericStats(values: number[]): NumericStats {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const min = sorted[0];
  const max = sorted[n - 1];
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const median =
    n % 2 === 0
      ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2
      : sorted[Math.floor(n / 2)];

  const variance =
    n > 1
      ? sorted.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (n - 1)
      : 0;
  const stdDev = Math.sqrt(variance);

  let skewness = 0;
  if (n > 2 && stdDev > 0) {
    const m3 = sorted.reduce((acc, v) => acc + Math.pow((v - mean) / stdDev, 3), 0);
    skewness = m3 / n;
  }

  // IQR-based outlier detection
  const q1Index = Math.floor(n * 0.25);
  const q3Index = Math.floor(n * 0.75);
  const q1 = sorted[q1Index];
  const q3 = sorted[q3Index];
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const outlierCount =
    iqr > 0
      ? sorted.filter((v) => v < lowerFence || v > upperFence).length
      : 0;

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

function inferColumnProfile(columnName: string, rawValues: unknown[], totalRows: number): ColumnProfile {
  const nonNullStrings: string[] = [];
  let missingCount = 0;

  for (const val of rawValues) {
    if (isMissingValue(val)) {
      missingCount++;
    } else if (val instanceof Date && !Number.isNaN(val.getTime())) {
      nonNullStrings.push(val.toISOString().slice(0, 10));
    } else {
      nonNullStrings.push(String(val).trim());
    }
  }

  const nonNullCount = nonNullStrings.length;
  const missingPct = totalRows > 0 ? Number(((missingCount / totalRows) * 100).toFixed(2)) : 0;

  const frequencyMap = new Map<string, number>();
  for (const s of nonNullStrings) {
    frequencyMap.set(s, (frequencyMap.get(s) ?? 0) + 1);
  }
  const uniqueCount = frequencyMap.size;
  const uniquePct = nonNullCount > 0 ? Number(((uniqueCount / nonNullCount) * 100).toFixed(2)) : 0;

  // Sample values: up to 4 distinct representative values
  const sampleValues: string[] = [];
  for (const key of frequencyMap.keys()) {
    sampleValues.push(key.length > 48 ? `${key.slice(0, 45)}...` : key);
    if (sampleValues.length >= 4) break;
  }

  if (nonNullCount === 0) {
    return {
      name: columnName,
      inferredType: 'Text',
      nonNullCount: 0,
      missingCount,
      missingPct,
      uniqueCount: 0,
      uniquePct: 0,
      sampleValues: [],
    };
  }

  // Test Boolean
  let strictBoolCount = 0;
  let looseBoolCount = 0;
  for (const s of nonNullStrings) {
    const lower = s.toLowerCase();
    if (STRICT_BOOLEAN_TOKENS.has(lower)) strictBoolCount++;
    if (BOOLEAN_TOKENS.has(lower)) looseBoolCount++;
  }

  const isBoolean =
    uniqueCount <= 2 &&
    (strictBoolCount / nonNullCount >= 0.95 ||
      (looseBoolCount / nonNullCount >= 0.98 &&
        /(^is_|^has_|flag|active|enabled|churn|returned|bool)/i.test(columnName)));

  // Test Date/Time
  let dateMatches = 0;
  const parsedTimestamps: number[] = [];
  for (const s of nonNullStrings) {
    if (isLikelyDateString(s)) {
      dateMatches++;
      parsedTimestamps.push(Date.parse(s));
    }
  }
  const isDate = dateMatches / nonNullCount >= 0.85;

  // Test Numeric
  const parsedNumbers: number[] = [];
  for (const s of nonNullStrings) {
    const num = parseNumericToken(s);
    if (num !== null) parsedNumbers.push(num);
  }
  const isNumeric = !isBoolean && !isDate && parsedNumbers.length / nonNullCount >= 0.88;

  // Distinguish Categorical vs Text
  const lengths = nonNullStrings.map((s) => s.length);
  const avgLength = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const maxLength = Math.max(...lengths);
  const hasSpacesCount = nonNullStrings.filter((s) => s.includes(' ') && s.length > 22).length;

  let inferredType: InferredDataType;
  if (isBoolean) {
    inferredType = 'Boolean';
  } else if (isDate) {
    inferredType = 'Date/Time';
  } else if (isNumeric) {
    inferredType = 'Numeric';
  } else if (
    avgLength > 34 ||
    (hasSpacesCount / nonNullCount > 0.45 && uniquePct > 50) ||
    (uniqueCount > 40 && uniquePct > 75 && avgLength > 14)
  ) {
    inferredType = 'Text';
  } else if (uniqueCount <= 30 || uniquePct <= 35) {
    inferredType = 'Categorical';
  } else {
    inferredType = 'Text';
  }

  const profile: ColumnProfile = {
    name: columnName,
    inferredType,
    nonNullCount,
    missingCount,
    missingPct,
    uniqueCount,
    uniquePct,
    sampleValues,
  };

  if (inferredType === 'Numeric' && parsedNumbers.length > 0) {
    profile.numericStats = computeNumericStats(parsedNumbers);
  } else if (inferredType === 'Categorical' || inferredType === 'Boolean') {
    profile.topCategories = Array.from(frequencyMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([value, count]) => ({
        value,
        count,
        percentage: Number(((count / nonNullCount) * 100).toFixed(1)),
      }));
  } else if (inferredType === 'Date/Time' && parsedTimestamps.length > 0) {
    const minTs = Math.min(...parsedTimestamps);
    const maxTs = Math.max(...parsedTimestamps);
    profile.dateStats = {
      minDate: new Date(minTs).toISOString().slice(0, 10),
      maxDate: new Date(maxTs).toISOString().slice(0, 10),
    };
  } else if (inferredType === 'Text') {
    profile.textStats = {
      avgLength: Math.round(avgLength),
      maxLength,
    };
  }

  return profile;
}

function normalizeRowToStrings(row: RawRow, headers: string[], maxCellLen = 140): Record<string, string> {
  const out: Record<string, string> = {};
  for (const h of headers) {
    const val = row[h];
    if (isMissingValue(val)) {
      out[h] = '';
    } else if (val instanceof Date && !Number.isNaN(val.getTime())) {
      out[h] = val.toISOString().slice(0, 10);
    } else {
      const str = String(val).trim();
      out[h] = str.length > maxCellLen ? `${str.slice(0, maxCellLen - 3)}...` : str;
    }
  }
  return out;
}

export function buildDatasetProfile(params: {
  rows: RawRow[];
  fileName: string;
  fileSizeBytes: number;
  fileFormat: 'CSV' | 'XLSX' | 'XLS' | 'SAMPLE';
  sheetName?: string;
}): DatasetProfile {
  const { rows, fileName, fileSizeBytes, fileFormat, sheetName } = params;

  if (!rows || rows.length === 0) {
    throw new Error('The uploaded file contains no data rows. Please check the file and try again.');
  }

  // Collect ordered union of non-empty headers
  const headerSet = new Set<string>();
  for (const row of rows.slice(0, 50)) {
    for (const key of Object.keys(row)) {
      const trimmedKey = key.trim();
      if (trimmedKey && !trimmedKey.startsWith('__EMPTY')) {
        headerSet.add(key);
      }
    }
  }

  // Fallback if all headers were auto-generated
  if (headerSet.size === 0) {
    for (const key of Object.keys(rows[0])) {
      headerSet.add(key);
    }
  }

  const headers = Array.from(headerSet);
  if (headers.length === 0) {
    throw new Error('No column headers could be detected in this file.');
  }

  // Filter completely empty rows
  const validRows = rows.filter((row) =>
    headers.some((h) => !isMissingValue(row[h]))
  );

  if (validRows.length === 0) {
    throw new Error('All rows in the uploaded file appear to be empty.');
  }

  const totalRows = validRows.length;
  const totalColumns = headers.length;

  // Duplicate row detection
  const seenSignatures = new Set<string>();
  let duplicateRowCount = 0;
  for (const row of validRows) {
    const sig = headers
      .map((h) => {
        const v = row[h];
        return isMissingValue(v) ? '' : String(v).trim();
      })
      .join('\u001f');
    if (seenSignatures.has(sig)) {
      duplicateRowCount++;
    } else {
      seenSignatures.add(sig);
    }
  }

  const duplicateRowPct = Number(((duplicateRowCount / totalRows) * 100).toFixed(2));

  // Column profiling
  const columns: ColumnProfile[] = headers.map((header) => {
    const colValues = validRows.map((r) => r[header]);
    return inferColumnProfile(header, colValues, totalRows);
  });

  const totalMissingCells = columns.reduce((sum, col) => sum + col.missingCount, 0);
  const totalCells = totalRows * totalColumns;
  const completenessPct =
    totalCells > 0
      ? Number((((totalCells - totalMissingCells) / totalCells) * 100).toFixed(2))
      : 100;

  // Transparent Data Health Score (0-100): penalizes missingness, duplicate rows, and severe outlier columns
  const duplicatePenalty = Math.min(20, duplicateRowPct * 1.5);
  const highMissingColumns = columns.filter((c) => c.missingPct >= 15).length;
  const emptyColumns = columns.filter((c) => c.nonNullCount === 0).length;
  const outlierCols = columns.filter(
    (c) => c.numericStats && c.numericStats.outlierCount > Math.max(2, totalRows * 0.05)
  ).length;
  const rawHealth =
    completenessPct - duplicatePenalty - highMissingColumns * 2.5 - emptyColumns * 6 - outlierCols * 1.5;
  const dataHealthScore = Math.max(0, Math.min(100, Math.round(rawHealth)));

  const previewRows = validRows.slice(0, 5).map((r) => normalizeRowToStrings(r, headers, 160));
  const sampleRowsForAI = validRows.slice(0, 10).map((r) => normalizeRowToStrings(r, headers, 100));

  return {
    fileName,
    fileSizeBytes,
    fileFormat,
    sheetName,
    totalRows,
    totalColumns,
    duplicateRowCount,
    duplicateRowPct,
    totalMissingCells,
    completenessPct,
    dataHealthScore,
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
  const compactColumns: CompactColumnProfile[] = profile.columns.map((col) => {
    const compact: CompactColumnProfile = {
      name: col.name,
      type: col.inferredType,
      missingPct: col.missingPct,
      uniqueCount: col.uniqueCount,
    };
    if (col.numericStats) {
      compact.min = col.numericStats.min;
      compact.max = col.numericStats.max;
      compact.mean = col.numericStats.mean;
      if (col.numericStats.outlierCount > 0) {
        compact.outlierCount = col.numericStats.outlierCount;
      }
    } else if (col.dateStats) {
      compact.dateRange = `${col.dateStats.minDate} to ${col.dateStats.maxDate}`;
    }
    return compact;
  });

  return {
    fileName: profile.fileName,
    totalRows: profile.totalRows,
    totalColumns: profile.totalColumns,
    duplicateRowCount: profile.duplicateRowCount,
    dataHealthScore: profile.dataHealthScore,
    columns: compactColumns,
    sampleRows: profile.sampleRowsForAI.slice(0, 10),
    customFocus: customFocus?.trim() || undefined,
  };
}

export async function parseUploadedFile(file: File): Promise<DatasetProfile> {
  const lowerName = file.name.toLowerCase();
  const isCsv = lowerName.endsWith('.csv');
  const isXlsx = lowerName.endsWith('.xlsx');
  const isXls = lowerName.endsWith('.xls');

  if (!isCsv && !isXlsx && !isXls) {
    throw new Error(
      `Unsupported file format ("${file.name}"). Please upload a .csv, .xlsx, or .xls file.`
    );
  }

  if (file.size === 0) {
    throw new Error('The selected file is empty (0 bytes). Please choose a valid dataset.');
  }

  if (file.size > 50 * 1024 * 1024) {
    throw new Error('File exceeds the 50 MB client-side profiling limit. Please upload a smaller extract.');
  }

  if (isCsv) {
    return new Promise<DatasetProfile>((resolve, reject) => {
      Papa.parse<RawRow>(file, {
        header: true,
        skipEmptyLines: 'greedy',
        dynamicTyping: false,
        complete: (results) => {
          if (results.errors.length > 0 && (!results.data || results.data.length === 0)) {
            reject(
              new Error(
                `Failed to parse CSV: ${results.errors[0].message || 'Malformed CSV structure.'}`
              )
            );
            return;
          }
          try {
            const profile = buildDatasetProfile({
              rows: results.data,
              fileName: file.name,
              fileSizeBytes: file.size,
              fileFormat: 'CSV',
            });
            resolve(profile);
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
    throw new Error('Unable to parse Excel workbook. Please verify the file is not corrupted or password-protected.');
  }

  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The Excel workbook does not contain any worksheets.');
  }

  const worksheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<RawRow>(worksheet, {
    defval: '',
    raw: false,
    dateNF: 'yyyy-mm-dd',
  });

  return buildDatasetProfile({
    rows,
    fileName: file.name,
    fileSizeBytes: file.size,
    fileFormat: isXlsx ? 'XLSX' : 'XLS',
    sheetName: firstSheetName,
  });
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
