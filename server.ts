import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type, Schema } from '@google/genai';
import type { DatasetProfilePayload } from './src/types/analytics';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ADVISORY_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    datasetSummary: {
      type: Type.STRING,
      description: 'A 2-sentence plain-English overview of what this dataset represents and its primary analytical opportunity.',
    },
    dataQuality: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          issue: {
            type: Type.STRING,
            description: 'Plain-English description of a specific data quality issue found in the dataset (missing values, duplicates, outliers, ID columns, formatting, etc.).',
          },
          affectedColumns: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exact column names affected (or ["All Columns"] for duplicate rows).',
          },
          severity: {
            type: Type.STRING,
            enum: ['High', 'Medium', 'Low'],
          },
          fixStep: {
            type: Type.STRING,
            description: 'Simple, actionable step to clean or prepare the affected columns.',
          },
        },
        required: ['issue', 'affectedColumns', 'severity', 'fixStep'],
      },
      description: '4 to 7 concrete data quality issues and simple fix steps tailored to the exact columns.',
    },
    analyticalObjectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          goalTitle: {
            type: Type.STRING,
            description: 'Clear business-friendly goal title.',
          },
          problemType: {
            type: Type.STRING,
            description: 'ML task type (e.g., Binary Classification, Regression, Time-Series Forecasting, Customer Segmentation, Anomaly Detection).',
          },
          targetVariable: {
            type: Type.STRING,
            description: 'Exact column name to predict, or "Unsupervised (No Single Target)" for clustering/anomaly detection.',
          },
          inputVariables: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exact predictor column names from the dataset to use as inputs.',
          },
          businessQuestion: {
            type: Type.STRING,
            description: 'Plain-English business question answered by this objective.',
          },
        },
        required: ['goalTitle', 'problemType', 'targetVariable', 'inputVariables', 'businessQuestion'],
      },
      description: '3 to 4 practical analytical objectives tailored strictly to this dataset.',
    },
    algorithmRecommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          objectiveTitle: {
            type: Type.STRING,
            description: 'Matches the goalTitle from analyticalObjectives.',
          },
          rankedAlgorithms: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                rank: {
                  type: Type.INTEGER,
                  description: 'Rank position: 1, 2, or 3.',
                },
                algorithmName: {
                  type: Type.STRING,
                  description: 'Specific algorithm name (e.g., LightGBM, CatBoost, XGBoost, Logistic Regression, Random Forest, Prophet, Isolation Forest, K-Prototypes, Ridge Regression, HDBSCAN).',
                },
                whyItFits: {
                  type: Type.STRING,
                  description: 'Clear explanation tied to dataset row count, column types, missingness, and skewness.',
                },
                pros: {
                  type: Type.STRING,
                  description: 'Concise summary of key strengths for this dataset.',
                },
                cons: {
                  type: Type.STRING,
                  description: 'Concise summary of tradeoffs or limitations.',
                },
              },
              required: ['rank', 'algorithmName', 'whyItFits', 'pros', 'cons'],
            },
            description: 'Exactly 3 ranked algorithms ordered 1, 2, 3.',
          },
        },
        required: ['objectiveTitle', 'rankedAlgorithms'],
      },
      description: 'One entry matching each analytical objective in order.',
    },
    statisticalTechniques: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          techniqueName: {
            type: Type.STRING,
            description: 'Specific statistical test, correlation, or exploratory check (e.g., Mann-Whitney U Test, Chi-Square Test, Spearman Correlation, STL Decomposition, VIF Check).',
          },
          columnsToAnalyze: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exact column names to analyze.',
          },
          insightGained: {
            type: Type.STRING,
            description: 'Plain-English explanation of what useful insight this check reveals.',
          },
        },
        required: ['techniqueName', 'columnsToAnalyze', 'insightGained'],
      },
      description: '4 to 5 statistical and exploratory techniques tailored to the columns.',
    },
    businessImpactAndRisks: {
      type: Type.OBJECT,
      properties: {
        applications: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3 to 4 practical real-world business applications.',
        },
        expectedOutcomes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3 to 4 expected KPIs or measurable outcomes.',
        },
        limitationsAndRisks: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3 to 4 key limitations or risks (e.g., data leakage, class imbalance, small sample size) specific to this dataset.',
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
  const compactMetadata = {
    fileName: payload.fileName,
    totalRows: payload.totalRows,
    totalColumns: payload.totalColumns,
    duplicateRowCount: payload.duplicateRowCount,
    dataHealthScore: payload.dataHealthScore,
    columns: payload.columns,
    first10SampleRows: payload.sampleRows.slice(0, 10),
  };

  const focusDirective = payload.customFocus
    ? `\nStakeholder Focus: "${payload.customFocus}". Tailor goals, models, and checks around this priority.\n`
    : '';

  return `Analyze this compact dataset profile and produce a structured, plain-English yet technically accurate Data Analytics Advisory Report.
${focusDirective}
DATASET PROFILE (JSON):
${JSON.stringify(compactMetadata)}

RULES:
- Reference ONLY exact column names from the profile above.
- Keep datasetSummary to 2 clear plain-English sentences.
- Provide 4-7 concrete dataQuality issues with exact affectedColumns, severity, and simple fixStep.
- Provide 3-4 analyticalObjectives with exact targetVariable and inputVariables.
- Provide matching algorithmRecommendations for every objective with rank 1, 2, and 3 algorithms tailored to ${payload.totalRows} rows and these column types.
- Provide 4-5 statisticalTechniques and clear businessImpactAndRisks grounded in this dataset.`;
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
        'Gemini API key is not configured. Please verify your key in Settings > Secrets and retry.',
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
        'Gemini API rate limit reached. Please wait a moment and click Retry AI Analysis.',
    };
  }

  if (errObj?.status === 404 || /NOT_FOUND|not found/i.test(rawMessage)) {
    return {
      status: 404,
      message: `The configured Gemini model (${MODEL_NAME}) could not be reached right now.`,
    };
  }

  return {
    status: 502,
    message:
      'Unable to complete AI analysis right now. Please click Retry AI Analysis.',
  };
}

async function generateAdvisoryWithRetry(payload: DatasetProfilePayload) {
  const ai = getGeminiClient();
  const prompt = buildPromptFromProfile(payload);
  const systemInstruction =
    'You are a Principal Data Scientist advising both business managers and data analysts. Return strictly grounded, plain-English recommendations tailored to the exact columns and stats provided.';

  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: ADVISORY_RESPONSE_SCHEMA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Empty response received from Gemini API.');
      }

      const parsed = JSON.parse(rawText);
      return {
        ...parsed,
        generatedAt: new Date().toISOString(),
        modelUsed: MODEL_NAME,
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

      await sleep(700 * Math.pow(2, attempt - 1));
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/analyze', async (req: Request, res: Response) => {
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
