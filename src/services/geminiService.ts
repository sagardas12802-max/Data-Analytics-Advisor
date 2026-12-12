import {
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  Schema,
  Type,
} from '@google/genai';
import {
  AdvisoryReport,
  DatasetProfilePayload,
  DocQaMessage,
  DocumentAnalysisResult,
} from '../types/analytics';

const MODEL_NAME = 'gemini-2.5-flash';
const LIVE_TRANSLATE_MODEL = 'gemini-4-live-translate';
const CACHE_PREFIX = 'datapulse_ai_cache_v2';

const DOC_TYPE_LABELS: Record<string, string> = {
  'application/pdf': 'PDF Document',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word Document (.docx)',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel Workbook (.xlsx)',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PowerPoint Deck (.pptx)',
};

function getGeminiApiKey(): string {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'Gemini API key is not configured. Add VITE_GEMINI_API_KEY (or GEMINI_API_KEY in Settings > Secrets) and retry.'
    );
  }
  return apiKey;
}

function createGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getGeminiApiKey(),
  });
}

function createLiveGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getGeminiApiKey(),
    apiVersion: 'v1beta',
  });
}

function classifyGeminiClientError(error: unknown): string {
  if ((error as Error)?.name === 'AbortError') {
    return 'Request cancelled.';
  }
  const errObj = error as { status?: number; message?: string };
  const rawMessage = errObj?.message || String(error);

  if (/not configured/i.test(rawMessage)) {
    return rawMessage;
  }
  if (
    errObj?.status === 403 ||
    errObj?.status === 400 ||
    /API_KEY_INVALID|PERMISSION_DENIED|API key not valid/i.test(rawMessage)
  ) {
    return 'The Gemini API rejected the configured API key. Please verify VITE_GEMINI_API_KEY or your secret key.';
  }
  if (errObj?.status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMessage)) {
    return 'Gemini API rate limit reached. Please wait a moment and click Retry.';
  }
  if (errObj?.status === 404 || /NOT_FOUND|not found/i.test(rawMessage)) {
    return 'The configured Gemini model could not be reached right now. Please try again.';
  }
  return rawMessage || 'Unable to complete Gemini AI request right now. Please try again.';
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

/* -------------------------------------------------------------------------- */
/* 1. Dataset Analytics Advisory (gemini-2.5-flash, thinkingBudget: 0)        */
/* -------------------------------------------------------------------------- */
const ADVISORY_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    datasetSummary: {
      type: Type.STRING,
      description: '1-2 crisp plain-English sentences describing this dataset and its core value.',
    },
    dataQuality: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          issue: {
            type: Type.STRING,
            description: '1 concise sentence describing a real data quality issue in these columns.',
          },
          affectedColumns: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          severity: {
            type: Type.STRING,
            enum: ['High', 'Medium', 'Low'],
          },
          fixStep: {
            type: Type.STRING,
            description: '1 crisp actionable preprocessing step.',
          },
        },
        required: ['issue', 'affectedColumns', 'severity', 'fixStep'],
      },
      description: '3 to 5 high-impact data cleanup items.',
    },
    analyticalObjectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          goalTitle: { type: Type.STRING },
          problemType: { type: Type.STRING },
          targetVariable: { type: Type.STRING },
          inputVariables: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          businessQuestion: {
            type: Type.STRING,
            description: '1 concise sentence stating the business question.',
          },
        },
        required: [
          'goalTitle',
          'problemType',
          'targetVariable',
          'inputVariables',
          'businessQuestion',
        ],
      },
      description: 'Maximum 3 high-impact analytical objectives tailored strictly to these columns.',
    },
    algorithmRecommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          objectiveTitle: { type: Type.STRING },
          rankedAlgorithms: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                rank: { type: Type.INTEGER },
                algorithmName: { type: Type.STRING },
                fitLabel: {
                  type: Type.STRING,
                  description:
                    '2-4 word fit tag, e.g. "Best Tabular Accuracy" or "Fast Interpretable Baseline".',
                },
                whyItFits: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    '2-3 crisp bullets (1 short sentence each) explaining why this algorithm fits.',
                },
                pros: {
                  type: Type.STRING,
                  description: '1 concise sentence of key strengths.',
                },
                cons: {
                  type: Type.STRING,
                  description: '1 concise sentence of tradeoffs.',
                },
              },
              required: ['rank', 'algorithmName', 'fitLabel', 'whyItFits', 'pros', 'cons'],
            },
            description: 'Exactly 3 ranked algorithms ordered 1, 2, 3.',
          },
        },
        required: ['objectiveTitle', 'rankedAlgorithms'],
      },
    },
    statisticalTechniques: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          techniqueName: { type: Type.STRING },
          columnsToAnalyze: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          insightGained: {
            type: Type.STRING,
            description: '1 concise sentence explaining what insight this test yields.',
          },
        },
        required: ['techniqueName', 'columnsToAnalyze', 'insightGained'],
      },
      description: '3 to 4 targeted statistical techniques.',
    },
    businessImpactAndRisks: {
      type: Type.OBJECT,
      properties: {
        applications: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3 crisp 1-sentence business applications.',
        },
        expectedOutcomes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3 crisp 1-sentence expected KPIs.',
        },
        limitationsAndRisks: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3 crisp 1-sentence risks (leakage, imbalance, sample size).',
        },
      },
      required: ['applications', 'expectedOutcomes', 'limitationsAndRisks'],
    },
  },
  required: [
    'datasetSummary',
    'dataQuality',
    'analyticalObjectives',
    'algorithmRecommendations',
    'statisticalTechniques',
    'businessImpactAndRisks',
  ],
};

function buildPromptFromProfile(payload: DatasetProfilePayload): string {
  const schemaSummary = {
    file: payload.fileName,
    sheet: payload.sheetName,
    rows: payload.totalRows,
    cols: payload.totalColumns,
    dups: payload.duplicateRowCount,
    schema: payload.columns,
    rows3: payload.sampleRows.slice(0, 3),
  };

  const focus = payload.customFocus ? ` Focus: "${payload.customFocus}".` : '';
  return `Profile:${JSON.stringify(schemaSummary)}${focus}
Use ONLY exact column names from schema. Max 3 objectives, 3 ranked algorithms each (rank 1,2,3). Keep every string crisp (1-2 short sentences max).`;
}

function normalizeAdvisoryReport(raw: unknown): AdvisoryReport | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<AdvisoryReport>;
  if (!obj.datasetSummary && !Array.isArray(obj.analyticalObjectives)) {
    return null;
  }

  const toStringArray = (val: unknown): string[] =>
    Array.isArray(val) ? val.map((item) => String(item ?? '')).filter(Boolean) : [];

  return {
    datasetSummary: String(obj.datasetSummary ?? ''),
    dataQuality: Array.isArray(obj.dataQuality)
      ? obj.dataQuality.map((item) => ({
          issue: String(item?.issue ?? ''),
          affectedColumns: toStringArray(item?.affectedColumns),
          severity:
            item?.severity === 'High' || item?.severity === 'Medium' || item?.severity === 'Low'
              ? item.severity
              : 'Medium',
          fixStep: String(item?.fixStep ?? ''),
        }))
      : [],
    analyticalObjectives: Array.isArray(obj.analyticalObjectives)
      ? obj.analyticalObjectives.map((goal) => ({
          goalTitle: String(goal?.goalTitle ?? 'Analytical Objective'),
          problemType: String(goal?.problemType ?? 'Predictive Modeling'),
          targetVariable: String(goal?.targetVariable ?? ''),
          inputVariables: toStringArray(goal?.inputVariables),
          businessQuestion: String(goal?.businessQuestion ?? ''),
        }))
      : [],
    algorithmRecommendations: Array.isArray(obj.algorithmRecommendations)
      ? obj.algorithmRecommendations.map((rec) => ({
          objectiveTitle: String(rec?.objectiveTitle ?? 'Objective'),
          rankedAlgorithms: Array.isArray(rec?.rankedAlgorithms)
            ? rec.rankedAlgorithms.map((algo, idx) => ({
                rank:
                  algo?.rank === 1 || algo?.rank === 2 || algo?.rank === 3
                    ? algo.rank
                    : ((idx + 1) as 1 | 2 | 3),
                algorithmName: String(algo?.algorithmName ?? 'Model'),
                fitLabel: String(algo?.fitLabel ?? 'Recommended'),
                whyItFits: toStringArray(algo?.whyItFits),
                pros: String(algo?.pros ?? ''),
                cons: String(algo?.cons ?? ''),
              }))
            : [],
        }))
      : [],
    statisticalTechniques: Array.isArray(obj.statisticalTechniques)
      ? obj.statisticalTechniques.map((tech) => ({
          techniqueName: String(tech?.techniqueName ?? ''),
          columnsToAnalyze: toStringArray(tech?.columnsToAnalyze),
          insightGained: String(tech?.insightGained ?? ''),
        }))
      : [],
    businessImpactAndRisks: {
      applications: toStringArray(obj.businessImpactAndRisks?.applications),
      expectedOutcomes: toStringArray(obj.businessImpactAndRisks?.expectedOutcomes),
      limitationsAndRisks: toStringArray(obj.businessImpactAndRisks?.limitationsAndRisks),
    },
    generatedAt: String(obj.generatedAt ?? new Date().toISOString()),
    modelUsed: String(obj.modelUsed ?? MODEL_NAME),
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

  const ai = createGeminiClient();
  const prompt = buildPromptFromProfile(payload);
  const systemInstruction =
    'Principal Data Scientist. Be ultra-concise and high-impact: 1-2 short sentences max per field, max 3 objectives, top 3 algorithms per objective. Reference only exact schema columns.';

  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (options?.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    try {
      const startTime = performance.now();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: ADVISORY_RESPONSE_SCHEMA,
          thinkingConfig: {
            thinkingBudget: 0,
          },
          abortSignal: options?.signal,
        },
      });

      if (options?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      const rawText = stripJsonFences(response.text ?? '');
      if (!rawText) {
        throw new Error('Empty response received from Gemini API.');
      }

      const parsed = JSON.parse(rawText);
      const analysisDurationMs = Math.max(1, Math.round(performance.now() - startTime));
      const normalized = normalizeAdvisoryReport({
        ...parsed,
        generatedAt: new Date().toISOString(),
        modelUsed: MODEL_NAME,
        analysisDurationMs,
        fromCache: false,
      });

      if (!normalized) {
        throw new Error('The AI advisor returned an incomplete response. Please click Retry.');
      }

      saveAdvisoryReportToCache(
        payload.fileName,
        payload.totalRows,
        normalized,
        payload.customFocus,
        payload.sheetName
      );

      return normalized;
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' || options?.signal?.aborted) {
        throw err;
      }
      lastError = err;
      const errObj = err as { status?: number; message?: string };
      const isRetryable =
        errObj?.status === 429 ||
        errObj?.status === 503 ||
        errObj?.status === 500 ||
        /temporarily unavailable|overloaded|ETIMEDOUT|ECONNRESET/i.test(errObj?.message || '');

      if (!isRetryable || attempt === maxAttempts) {
        throw new Error(classifyGeminiClientError(err));
      }
      await sleep(750 * attempt);
    }
  }

  throw new Error(classifyGeminiClientError(lastError));
}

/* -------------------------------------------------------------------------- */
/* 2. Document & File Analysis (gemini-2.5-flash, thinkingBudget: 0)          */
/* -------------------------------------------------------------------------- */
const DOC_ANALYSIS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    documentOverview: {
      type: Type.STRING,
      description:
        '2-3 concise sentences summarizing the uploaded document and its primary purpose.',
    },
    keyPoints: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        '4 to 6 key takeaways, findings, or recommendations strictly grounded in the uploaded file.',
    },
    extractedData: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING, description: 'Metric, date, entity, or section name.' },
          value: {
            type: Type.STRING,
            description: 'Extracted figure, status, or key fact from the file.',
          },
          context: {
            type: Type.STRING,
            description: 'Brief context or source section/slide/sheet.',
          },
        },
        required: ['label', 'value', 'context'],
      },
      description: '4 to 8 structured data points, KPIs, or facts extracted directly from the file.',
    },
    recommendedQuestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '3 sharp follow-up questions a user might ask about this exact document.',
    },
  },
  required: ['documentOverview', 'keyPoints', 'extractedData', 'recommendedQuestions'],
};

const DOC_QA_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    answer: {
      type: Type.STRING,
      description: 'Clear, thorough answer strictly grounded in the uploaded document.',
    },
    citations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        '1 to 3 specific references (page, section, slide, sheet, or exact figure quoted from the file).',
    },
  },
  required: ['answer', 'citations'],
};

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

async function prepareDocumentPart(
  ai: GoogleGenAI,
  mimeType: string,
  dataBase64: string,
  fileName: string
) {
  const approxBytes = Math.floor((dataBase64.length * 3) / 4);
  if (approxBytes <= 14 * 1024 * 1024) {
    return {
      part: {
        inlineData: {
          mimeType,
          data: dataBase64,
        },
      },
      uploadedFileName: null as string | null,
    };
  }

  const blob = base64ToBlob(dataBase64, mimeType);
  const uploaded = await ai.files.upload({
    file: blob,
    config: {
      mimeType,
      displayName: fileName,
    },
  });

  if (!uploaded.uri) {
    throw new Error('Failed to upload large document to Gemini Files API.');
  }

  return {
    part: {
      fileData: {
        mimeType,
        fileUri: uploaded.uri,
      },
    },
    uploadedFileName: uploaded.name ?? null,
  };
}

export async function analyzeDocumentFile(params: {
  fileName: string;
  mimeType: string;
  dataBase64: string;
}): Promise<DocumentAnalysisResult> {
  const ai = createGeminiClient();
  const startTime = performance.now();
  let uploadedFileName: string | null = null;

  try {
    const { part, uploadedFileName: remoteName } = await prepareDocumentPart(
      ai,
      params.mimeType,
      params.dataBase64,
      params.fileName
    );
    uploadedFileName = remoteName;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: {
        parts: [
          part,
          {
            text: `Analyze the uploaded file "${params.fileName}". Summarize its purpose, extract the most important key points, pull structured figures/facts into extractedData, and suggest 3 sharp follow-up questions strictly grounded in the file contents.`,
          },
        ],
      },
      config: {
        systemInstruction:
          'You are a meticulous document & data analyst. Extract only verified facts, metrics, and insights directly present in the attached file. Never fabricate figures.',
        responseMimeType: 'application/json',
        responseSchema: DOC_ANALYSIS_SCHEMA,
        thinkingConfig: {
          thinkingBudget: 0,
        },
      },
    });

    const parsed = JSON.parse(stripJsonFences(response.text ?? '{}')) as Partial<DocumentAnalysisResult>;
    return {
      fileName: params.fileName,
      mimeType: params.mimeType,
      documentTypeLabel: DOC_TYPE_LABELS[params.mimeType] || 'Document',
      documentOverview: String(parsed.documentOverview ?? ''),
      keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.map(String) : [],
      extractedData: Array.isArray(parsed.extractedData) ? parsed.extractedData : [],
      recommendedQuestions: Array.isArray(parsed.recommendedQuestions)
        ? parsed.recommendedQuestions.map(String)
        : [],
      analysisDurationMs: Math.max(1, Math.round(performance.now() - startTime)),
      modelUsed: MODEL_NAME,
    };
  } catch (err) {
    throw new Error(classifyGeminiClientError(err));
  } finally {
    if (uploadedFileName) {
      await ai.files.delete({ name: uploadedFileName }).catch(() => {});
    }
  }
}

export async function askDocumentQuestion(params: {
  fileName: string;
  mimeType: string;
  dataBase64: string;
  question: string;
  history: DocQaMessage[];
}): Promise<{ answer: string; citations: string[] }> {
  const ai = createGeminiClient();
  let uploadedFileName: string | null = null;

  try {
    const { part, uploadedFileName: remoteName } = await prepareDocumentPart(
      ai,
      params.mimeType,
      params.dataBase64,
      params.fileName
    );
    uploadedFileName = remoteName;

    const historyText = params.history
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'User' : 'Analyst'}: ${m.text}`)
      .join('\n');

    const promptText = `${historyText ? `Previous Q&A:\n${historyText}\n\n` : ''}File: "${params.fileName}"
User Question: ${params.question}
Answer strictly from the attached file and include 1-3 specific citations (section, slide, page, sheet, or exact figure). If the file does not contain the answer, state that clearly.`;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: {
        parts: [part, { text: promptText }],
      },
      config: {
        systemInstruction:
          'You answer questions strictly grounded in the attached file. Be accurate, concise, and cite exact sections or values.',
        responseMimeType: 'application/json',
        responseSchema: DOC_QA_SCHEMA,
        thinkingConfig: {
          thinkingBudget: 0,
        },
      },
    });

    const parsed = JSON.parse(stripJsonFences(response.text ?? '{}')) as {
      answer?: string;
      citations?: string[];
    };

    return {
      answer: String(parsed.answer ?? ''),
      citations: Array.isArray(parsed.citations) ? parsed.citations.map(String) : [],
    };
  } catch (err) {
    throw new Error(classifyGeminiClientError(err));
  } finally {
    if (uploadedFileName) {
      await ai.files.delete({ name: uploadedFileName }).catch(() => {});
    }
  }
}

/* -------------------------------------------------------------------------- */
/* 3. Live Speech-to-Speech Translation (Client-Side Live API)                */
/* -------------------------------------------------------------------------- */
export interface LiveTranslationSession {
  sendAudioChunk: (pcm16Base64: string) => void;
  close: () => void;
}

export async function connectLiveTranslationSession(params: {
  targetLang: string;
  voiceName: string;
  onReady: () => void;
  onInputTranscript: (text: string) => void;
  onOutputTranscript: (text: string) => void;
  onAudioChunk: (base64Audio: string) => void;
  onInterrupted: () => void;
  onError: (message: string) => void;
  onClosed: () => void;
}): Promise<LiveTranslationSession> {
  const liveAi = createLiveGeminiClient();
  const usePresetVoice = Boolean(params.voiceName && params.voiceName !== 'mirror');

  const config: Record<string, unknown> = {
    responseModalities: [Modality.AUDIO],
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    translationConfig: {
      targetLanguageCode: params.targetLang,
      echoTargetLanguage: false,
    },
  };

  if (usePresetVoice) {
    config.speechConfig = {
      voiceConfig: {
        prebuiltVoiceConfig: {
          voiceName: params.voiceName,
        },
      },
    };
  }

  let isClosed = false;

  const session = await liveAi.live.connect({
    model: LIVE_TRANSLATE_MODEL,
    config,
    callbacks: {
      onopen: () => {
        if (!isClosed) params.onReady();
      },
      onmessage: (message: LiveServerMessage) => {
        if (isClosed) return;

        const inputText = message.serverContent?.inputTranscription?.text;
        if (inputText) {
          params.onInputTranscript(inputText);
        }

        const outputText = message.serverContent?.outputTranscription?.text;
        if (outputText) {
          params.onOutputTranscript(outputText);
        }

        const parts = message.serverContent?.modelTurn?.parts ?? [];
        for (const part of parts) {
          if (part.inlineData?.data) {
            params.onAudioChunk(part.inlineData.data);
          }
        }

        if (message.serverContent?.interrupted) {
          params.onInterrupted();
        }
      },
      onerror: (e: { message?: string }) => {
        if (!isClosed) {
          params.onError(e?.message || 'Gemini Live translation connection failed.');
        }
      },
      onclose: () => {
        if (!isClosed) {
          isClosed = true;
          params.onClosed();
        }
      },
    },
  });

  return {
    sendAudioChunk: (pcm16Base64: string) => {
      if (isClosed) return;
      try {
        session.sendRealtimeInput({
          audio: {
            data: pcm16Base64,
            mimeType: 'audio/pcm;rate=16000',
          },
        });
      } catch {
        // Ignore send errors on closing session
      }
    },
    close: () => {
      if (isClosed) return;
      isClosed = true;
      try {
        session.close();
      } catch {
        // Ignore
      }
    },
  };
}
