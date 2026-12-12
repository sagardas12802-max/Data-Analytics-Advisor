import 'dotenv/config';
import express, { Request, Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  Schema,
  ThinkingLevel,
  Type,
} from '@google/genai';
import type { DatasetProfilePayload } from './src/types/analytics';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATASET_MODEL = 'gemini-3.5-flash-lite';
const DOC_MODEL = 'gemini-4-hydrogen';
const LIVE_TRANSLATE_MODEL = 'gemini-4-live-translate';

function createStandardClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function createLiveClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const aiClient = createStandardClient();
const liveAi = createLiveClient();

function requireStandardAi(): GoogleGenAI {
  if (aiClient) return aiClient;
  const fresh = createStandardClient();
  if (!fresh) throw new Error('MISSING_API_KEY');
  return fresh;
}

function requireLiveAi(): GoogleGenAI {
  if (liveAi) return liveAi;
  const fresh = createLiveClient();
  if (!fresh) throw new Error('MISSING_API_KEY');
  return fresh;
}

/* -------------------------------------------------------------------------- */
/* 1. Dataset Advisory Schema & Prompt                                        */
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
        required: ['goalTitle', 'problemType', 'targetVariable', 'inputVariables', 'businessQuestion'],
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
                  description: '2-4 word fit tag, e.g. "Best Tabular Accuracy" or "Fast Interpretable Baseline".',
                },
                whyItFits: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '2-3 crisp bullets (1 short sentence each) explaining why this algorithm fits.',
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

/* -------------------------------------------------------------------------- */
/* 2. Document & File Analysis Schema & Helpers                               */
/* -------------------------------------------------------------------------- */
const ALLOWED_DOC_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

const DOC_TYPE_LABELS: Record<string, string> = {
  'application/pdf': 'PDF Document',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word Document (.docx)',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel Workbook (.xlsx)',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PowerPoint Deck (.pptx)',
};

const DOC_ANALYSIS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    documentOverview: {
      type: Type.STRING,
      description: '2-3 concise sentences summarizing the uploaded document and its primary purpose.',
    },
    keyPoints: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '4 to 6 key takeaways, findings, or recommendations strictly grounded in the uploaded file.',
    },
    extractedData: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING, description: 'Metric, date, entity, or section name.' },
          value: { type: Type.STRING, description: 'Extracted figure, status, or key fact from the file.' },
          context: { type: Type.STRING, description: 'Brief context or source section/slide/sheet.' },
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
      description: '1 to 3 specific references (page, section, slide, sheet, or exact figure quoted from the file).',
    },
  },
  required: ['answer', 'citations'],
};

async function buildFilePart(ai: GoogleGenAI, mimeType: string, dataBase64: string, fileName: string) {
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

  const buffer = Buffer.from(dataBase64, 'base64');
  const blob = new Blob([buffer], { type: mimeType });
  const uploaded = await ai.files.upload({
    file: blob,
    config: {
      mimeType,
      displayName: fileName,
    },
  });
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

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function classifyGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; code?: number; message?: string };
  const rawMessage = errObj?.message || String(error);

  if (rawMessage === 'MISSING_API_KEY') {
    return {
      status: 500,
      message:
        'Gemini API key is not configured. Please check your key in Settings > Secrets and retry.',
    };
  }

  if (
    errObj?.status === 403 ||
    errObj?.status === 400 ||
    /API_KEY_INVALID|PERMISSION_DENIED|API key not valid/i.test(rawMessage)
  ) {
    return {
      status: 403,
      message:
        'The Gemini API rejected the configured API key. Please check your key in Settings > Secrets.',
    };
  }

  if (errObj?.status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMessage)) {
    return {
      status: 429,
      message:
        'Gemini API rate limit reached. Please wait a moment and click Retry.',
    };
  }

  if (errObj?.status === 404 || /NOT_FOUND|not found/i.test(rawMessage)) {
    return {
      status: 404,
      message: 'The configured Gemini model could not be reached right now.',
    };
  }

  return {
    status: 502,
    message: 'Unable to complete AI request right now. Please try again.',
  };
}

async function generateAdvisoryWithRetry(payload: DatasetProfilePayload) {
  const ai = requireStandardAi();
  const prompt = buildPromptFromProfile(payload);
  const systemInstruction =
    'Principal Data Scientist. Be ultra-concise and high-impact: 1-2 short sentences max per field, max 3 objectives, top 3 algorithms per objective. Reference only exact schema columns.';

  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const startTime = Date.now();
      const response = await ai.models.generateContent({
        model: DATASET_MODEL,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: ADVISORY_RESPONSE_SCHEMA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MINIMAL,
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Empty response received from Gemini API.');
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const analysisDurationMs = Date.now() - startTime;

      const rawImpact = (parsed.businessImpactAndRisks ?? {}) as Record<string, unknown>;
      const toStringArray = (val: unknown): string[] =>
        Array.isArray(val) ? val.map((item) => String(item ?? '')).filter(Boolean) : [];

      const dataQuality = Array.isArray(parsed.dataQuality)
        ? parsed.dataQuality.map((item: Record<string, unknown>) => ({
            issue: String(item?.issue ?? ''),
            affectedColumns: toStringArray(item?.affectedColumns),
            severity:
              item?.severity === 'High' || item?.severity === 'Medium' || item?.severity === 'Low'
                ? item.severity
                : 'Medium',
            fixStep: String(item?.fixStep ?? ''),
          }))
        : [];

      const analyticalObjectives = Array.isArray(parsed.analyticalObjectives)
        ? parsed.analyticalObjectives.map((obj: Record<string, unknown>) => ({
            goalTitle: String(obj?.goalTitle ?? 'Analytical Objective'),
            problemType: String(obj?.problemType ?? 'Predictive Modeling'),
            targetVariable: String(obj?.targetVariable ?? ''),
            inputVariables: toStringArray(obj?.inputVariables),
            businessQuestion: String(obj?.businessQuestion ?? ''),
          }))
        : [];

      const algorithmRecommendations = Array.isArray(parsed.algorithmRecommendations)
        ? parsed.algorithmRecommendations.map((rec: Record<string, unknown>) => ({
            objectiveTitle: String(rec?.objectiveTitle ?? 'Objective'),
            rankedAlgorithms: Array.isArray(rec?.rankedAlgorithms)
              ? rec.rankedAlgorithms.map((algo: Record<string, unknown>, idx: number) => ({
                  rank: algo?.rank === 1 || algo?.rank === 2 || algo?.rank === 3 ? algo.rank : ((idx + 1) as 1 | 2 | 3),
                  algorithmName: String(algo?.algorithmName ?? 'Model'),
                  fitLabel: String(algo?.fitLabel ?? 'Recommended'),
                  whyItFits: toStringArray(algo?.whyItFits),
                  pros: String(algo?.pros ?? ''),
                  cons: String(algo?.cons ?? ''),
                }))
              : [],
          }))
        : [];

      const statisticalTechniques = Array.isArray(parsed.statisticalTechniques)
        ? parsed.statisticalTechniques.map((tech: Record<string, unknown>) => ({
            techniqueName: String(tech?.techniqueName ?? ''),
            columnsToAnalyze: toStringArray(tech?.columnsToAnalyze),
            insightGained: String(tech?.insightGained ?? ''),
          }))
        : [];

      return {
        datasetSummary: String(parsed.datasetSummary ?? ''),
        dataQuality,
        analyticalObjectives,
        algorithmRecommendations,
        statisticalTechniques,
        businessImpactAndRisks: {
          applications: toStringArray(rawImpact.applications),
          expectedOutcomes: toStringArray(rawImpact.expectedOutcomes),
          limitationsAndRisks: toStringArray(rawImpact.limitationsAndRisks),
        },
        generatedAt: new Date().toISOString(),
        modelUsed: DATASET_MODEL,
        analysisDurationMs,
      };
    } catch (err) {
      lastError = err;
      const errObj = err as { status?: number; message?: string };
      const isRetryable =
        errObj?.status === 429 ||
        errObj?.status === 503 ||
        errObj?.status === 500 ||
        /temporarily unavailable|overloaded|ETIMEDOUT|ECONNRESET/i.test(errObj?.message || '');

      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }

      await sleep(500);
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // Dataset advisory endpoint (ultra-lean payload)
  app.post('/api/analyze', express.json({ limit: '1mb' }), async (req: Request, res: Response) => {
    const payload = req.body as DatasetProfilePayload | undefined;

    if (
      !payload ||
      typeof payload.fileName !== 'string' ||
      !Array.isArray(payload.columns) ||
      payload.columns.length === 0
    ) {
      res.status(400).json({
        error: 'Invalid dataset profile payload. Please upload a valid spreadsheet with at least one column.',
      });
      return;
    }

    try {
      const report = await generateAdvisoryWithRetry(payload);
      res.json(report);
    } catch (error) {
      console.error('[api/analyze] Gemini error:', error);
      const { status, message } = classifyGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  // Document & File analysis endpoint (PDF, DOCX, XLSX, PPTX via gemini-4-hydrogen)
  app.post(
    '/api/analyze-doc',
    express.json({ limit: '32mb' }),
    async (req: Request, res: Response) => {
      const { fileName, mimeType, dataBase64 } = (req.body ?? {}) as {
        fileName?: string;
        mimeType?: string;
        dataBase64?: string;
      };

      if (!fileName || !mimeType || !dataBase64) {
        res.status(400).json({ error: 'Missing fileName, mimeType, or file data.' });
        return;
      }

      if (!ALLOWED_DOC_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          error: 'Unsupported document type. Please upload a .pdf, .docx, .xlsx, or .pptx file.',
        });
        return;
      }

      let uploadedFileName: string | null = null;
      try {
        const ai = requireStandardAi();
        const startTime = Date.now();
        const fileBundle = await buildFilePart(ai, mimeType, dataBase64, fileName);
        uploadedFileName = fileBundle.uploadedFileName;

        const response = await ai.models.generateContent({
          model: DOC_MODEL,
          contents: {
            parts: [
              fileBundle.part,
              {
                text: `Analyze "${fileName}" thoroughly. Summarize its main purpose, extract 4-6 key points, extract 4-8 structured facts/metrics/dates into extractedData, and suggest 3 sharp follow-up questions grounded strictly in this file.`,
              },
            ],
          },
          config: {
            systemInstruction:
              'You are an executive document and data analyst. Ground every summary point, extracted value, and citation strictly in the uploaded file. Never fabricate data.',
            responseMimeType: 'application/json',
            responseSchema: DOC_ANALYSIS_SCHEMA,
          },
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) throw new Error('Empty response received from Gemini API.');
        const parsed = JSON.parse(rawText);

        res.json({
          fileName,
          mimeType,
          documentTypeLabel: DOC_TYPE_LABELS[mimeType] || 'Document',
          ...parsed,
          analysisDurationMs: Date.now() - startTime,
          modelUsed: DOC_MODEL,
        });
      } catch (error) {
        console.error('[api/analyze-doc] Gemini error:', error);
        const { status, message } = classifyGeminiError(error);
        res.status(status).json({ error: message });
      } finally {
        if (uploadedFileName) {
          requireStandardAi()
            .files.delete({ name: uploadedFileName })
            .catch(() => {});
        }
      }
    }
  );

  // Document grounded Q&A endpoint (gemini-4-hydrogen)
  app.post(
    '/api/ask-doc',
    express.json({ limit: '32mb' }),
    async (req: Request, res: Response) => {
      const { fileName, mimeType, dataBase64, question, history } = (req.body ?? {}) as {
        fileName?: string;
        mimeType?: string;
        dataBase64?: string;
        question?: string;
        history?: { role: string; text: string }[];
      };

      if (!fileName || !mimeType || !dataBase64 || !question?.trim()) {
        res.status(400).json({ error: 'Please provide a document and a question.' });
        return;
      }

      if (!ALLOWED_DOC_MIME_TYPES.has(mimeType)) {
        res.status(400).json({ error: 'Unsupported document MIME type.' });
        return;
      }

      let uploadedFileName: string | null = null;
      try {
        const ai = requireStandardAi();
        const fileBundle = await buildFilePart(ai, mimeType, dataBase64, fileName);
        uploadedFileName = fileBundle.uploadedFileName;

        const priorContext =
          Array.isArray(history) && history.length > 0
            ? `\nRecent conversation context:\n${history
                .slice(-4)
                .map((m) => `${m.role === 'user' ? 'User' : 'Analyst'}: ${m.text}`)
                .join('\n')}\n`
            : '';

        const response = await ai.models.generateContent({
          model: DOC_MODEL,
          contents: {
            parts: [
              fileBundle.part,
              {
                text: `${priorContext}\nAnswer this question strictly using facts from "${fileName}":\n${question.trim()}\nIf the document does not contain the answer, clearly state that it is not covered in the uploaded file.`,
              },
            ],
          },
          config: {
            systemInstruction:
              'You are a careful research analyst. Answer questions grounded strictly in the provided document and cite specific sections, sheets, slides, or figures.',
            responseMimeType: 'application/json',
            responseSchema: DOC_QA_SCHEMA,
          },
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) throw new Error('Empty response received from Gemini API.');
        res.json(JSON.parse(rawText));
      } catch (error) {
        console.error('[api/ask-doc] Gemini error:', error);
        const { status, message } = classifyGeminiError(error);
        res.status(status).json({ error: message });
      } finally {
        if (uploadedFileName) {
          requireStandardAi()
            .files.delete({ name: uploadedFileName })
            .catch(() => {});
        }
      }
    }
  );

  /* ------------------------------------------------------------------------ */
  /* 3. Live Speech-to-Speech Translation WebSocket Bridge (gemini-4-live-translate) */
  /* ------------------------------------------------------------------------ */
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/translate' });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    const requestUrl = new URL(req.url || '/ws/translate', `http://localhost:${PORT}`);
    const targetLang = requestUrl.searchParams.get('targetLang') || 'es';
    const voiceName = requestUrl.searchParams.get('voiceName') || '';

    let session: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
    let isClosed = false;

    const sendToClient = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      const liveClient = requireLiveAi();

      session = await liveClient.live.connect({
        model: LIVE_TRANSLATE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          translationConfig: {
            targetLanguageCode: targetLang,
            echoTargetLanguage: false,
          },
          ...(voiceName && voiceName !== 'mirror'
            ? {
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
              }
            : {}),
        },
        callbacks: {
          onopen: () => {
            sendToClient({ type: 'ready', targetLang });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              sendToClient({
                type: 'inputTranscript',
                text: content.inputTranscription.text,
              });
            }
            if (content?.outputTranscription?.text) {
              sendToClient({
                type: 'outputTranscript',
                text: content.outputTranscription.text,
              });
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                sendToClient({
                  type: 'audio',
                  data: part.inlineData.data,
                });
              }
            }
            if (content?.interrupted) {
              sendToClient({ type: 'interrupted' });
            }
            if (content?.turnComplete) {
              sendToClient({ type: 'turnComplete' });
            }
          },
          onerror: (err) => {
            console.error('[ws/translate] Live session error:', err);
            sendToClient({
              type: 'error',
              message: 'Live translation stream encountered an error. Please restart the session.',
            });
          },
          onclose: () => {
            if (!isClosed) {
              sendToClient({ type: 'closed' });
            }
          },
        },
      });
    } catch (error) {
      console.error('[ws/translate] Connect error:', error);
      const { message } = classifyGeminiError(error);
      sendToClient({ type: 'error', message });
      clientWs.close();
      return;
    }

    clientWs.on('message', (rawData) => {
      if (!session || isClosed) return;
      try {
        const msg = JSON.parse(rawData.toString()) as { audio?: string };
        if (msg.audio) {
          session.sendRealtimeInput({
            audio: {
              data: msg.audio,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        }
      } catch {
        // Ignore malformed frame
      }
    });

    clientWs.on('close', () => {
      isClosed = true;
      try {
        session?.close();
      } catch {
        // Ignore close errors
      }
    });
  });

  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
