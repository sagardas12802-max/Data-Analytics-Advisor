import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, Schema } from '@google/genai';
import type { DatasetProfilePayload } from './src/types/analytics';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-2.5-flash';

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
      type: Type.OBJECT,
      properties: {
        inferredDomain: {
          type: Type.STRING,
          description: 'Short, friendly domain label inferred from the dataset columns (e.g., "Customer Retention & Subscriptions", "Weekly Retail Sales").',
        },
        executiveOverview: {
          type: Type.STRING,
          description: '2-3 plain-English sentences explaining what this spreadsheet captures and the biggest opportunity inside it.',
        },
        structuralHighlights: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3 to 4 crisp takeaways referencing exact column names, row counts, or trends.',
        },
      },
      required: ['inferredDomain', 'executiveOverview', 'structuralHighlights'],
    },
    dataCleanupPlan: {
      type: Type.OBJECT,
      properties: {
        overallAssessment: {
          type: Type.STRING,
          description: '1-2 friendly sentences summarizing how clean the spreadsheet is and what needs fixing before modeling.',
        },
        issuesFoundSummary: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3 to 5 clear, scannable bullet points naming specific missing values, duplicate rows, outliers, or formatting issues with exact column names and numbers.',
        },
        simpleFixStepsSummary: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3 to 5 corresponding plain-English action steps explaining exactly how to clean each issue without heavy jargon.',
        },
        detailedItems: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              columnOrScope: {
                type: Type.STRING,
                description: 'Exact column name(s) from the dataset or "Entire Spreadsheet".',
              },
              issueType: {
                type: Type.STRING,
                description: 'Short label like Missing Values, Duplicate Rows, Unusual Outliers, Category Encoding, Date Extraction, or ID Column.',
              },
              severity: {
                type: Type.STRING,
                enum: ['High', 'Medium', 'Low'],
              },
              plainEnglishIssue: {
                type: Type.STRING,
                description: 'Clear explanation citing exact percentages, min/max/skewness, or duplicate counts.',
              },
              simpleFixStep: {
                type: Type.STRING,
                description: 'Concrete, easy-to-follow cleanup recommendation.',
              },
            },
            required: ['columnOrScope', 'issueType', 'severity', 'plainEnglishIssue', 'simpleFixStep'],
          },
          description: '5 to 7 column-level cleanup items grounded in the metadata.',
        },
      },
      required: ['overallAssessment', 'issuesFoundSummary', 'simpleFixStepsSummary', 'detailedItems'],
    },
    analyticalObjectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: {
            type: Type.STRING,
            description: 'Friendly, clear business goal title (e.g., "Predict Which Customers Are Likely to Cancel").',
          },
          problemType: {
            type: Type.STRING,
            description: 'ML task type (e.g., Binary Classification, Revenue Forecasting, Regression, Customer Segmentation, Anomaly Detection).',
          },
          plainEnglishGoal: {
            type: Type.STRING,
            description: '1-2 jargon-free sentences explaining what a business manager gains from this goal.',
          },
          businessQuestion: {
            type: Type.STRING,
            description: 'Specific question this model answers.',
          },
          targetVariable: {
            type: Type.STRING,
            description: 'Exact column name to predict (or "Unsupervised — Group Similar Records" if no single target column).',
          },
          inputFeatures: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exact predictor column names from the dataset to use as inputs (excluding IDs and target).',
          },
          evaluationMetrics: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2 to 3 recommended accuracy/evaluation metrics (e.g., PR-AUC, F1-Score, RMSE, MAE).',
          },
          rankedAlgorithms: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                rank: { type: Type.INTEGER },
                name: {
                  type: Type.STRING,
                  description: 'Specific ML algorithm (e.g., LightGBM, CatBoost, XGBoost, Logistic Regression, Random Forest, Prophet, SARIMAX, Isolation Forest, K-Prototypes, HDBSCAN, Ridge Regression, Cox Proportional Hazards).',
                },
                family: { type: Type.STRING },
                bestForSummary: {
                  type: Type.STRING,
                  description: 'Short plain-English phrase describing why it fits (e.g., "Great with mixed numbers, categories, and missing values").',
                },
                plainEnglishWhy: {
                  type: Type.STRING,
                  description: '2-3 approachable sentences for business managers explaining why this model fits this dataset.',
                },
                technicalJustification: {
                  type: Type.STRING,
                  description: 'Rigorous justification for analysts referencing row count, feature types, skewness, outliers, and missingness.',
                },
                strengths: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                tradeoffs: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                implementationNotes: {
                  type: Type.STRING,
                  description: 'Practical setup tip (validation split, encoding, or class weighting).',
                },
              },
              required: [
                'rank',
                'name',
                'family',
                'bestForSummary',
                'plainEnglishWhy',
                'technicalJustification',
                'strengths',
                'tradeoffs',
                'implementationNotes',
              ],
            },
            description: 'Exactly 3 ranked algorithms ordered 1, 2, 3.',
          },
        },
        required: [
          'id',
          'title',
          'problemType',
          'plainEnglishGoal',
          'businessQuestion',
          'targetVariable',
          'inputFeatures',
          'evaluationMetrics',
          'rankedAlgorithms',
        ],
      },
      description: '3 to 4 realistic analytical objectives tailored strictly to the dataset.',
    },
    statisticalTechniques: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          techniqueName: { type: Type.STRING },
          category: { type: Type.STRING },
          applicableColumns: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          plainEnglishPurpose: {
            type: Type.STRING,
            description: 'Plain-English explanation of what question this check answers for a manager.',
          },
          analystDetails: {
            type: Type.STRING,
            description: 'Technical justification referencing distributions, skewness, or variable types.',
          },
          interpretationGuide: {
            type: Type.STRING,
            description: 'How to read the result and act on it.',
          },
        },
        required: [
          'techniqueName',
          'category',
          'applicableColumns',
          'plainEnglishPurpose',
          'analystDetails',
          'interpretationGuide',
        ],
      },
      description: '4 to 5 statistical and exploratory checks tailored to these exact columns.',
    },
    businessImpactAndLimitations: {
      type: Type.OBJECT,
      properties: {
        realWorldApplications: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3 to 4 practical real-world ways a team can put these predictions to work.',
        },
        expectedKpis: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              metricName: { type: Type.STRING },
              targetDirection: { type: Type.STRING },
              measurementApproach: { type: Type.STRING },
            },
            required: ['metricName', 'targetDirection', 'measurementApproach'],
          },
          description: '3 to 4 expected KPIs.',
        },
        limitationsAndRisks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              riskTitle: { type: Type.STRING },
              severity: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
              description: { type: Type.STRING },
              mitigation: { type: Type.STRING },
            },
            required: ['riskTitle', 'severity', 'description', 'mitigation'],
          },
          description: '3 to 4 realistic risks (such as data leakage, small sample size, or class imbalance) grounded in this dataset.',
        },
      },
      required: ['realWorldApplications', 'expectedKpis', 'limitationsAndRisks'],
    },
  },
  required: [
    'datasetSummary',
    'dataCleanupPlan',
    'analyticalObjectives',
    'statisticalTechniques',
    'businessImpactAndLimitations',
  ],
};

function buildPromptFromProfile(payload: DatasetProfilePayload): string {
  const columnSummary = payload.columns.map((col) => {
    const base: Record<string, unknown> = {
      name: col.name,
      inferredType: col.inferredType,
      missingCount: col.missingCount,
      missingPct: col.missingPct,
      uniqueCount: col.uniqueCount,
      uniquePct: col.uniquePct,
      sampleValues: col.sampleValues,
    };
    if (col.numericStats) base.numericStats = col.numericStats;
    if (col.topCategories) base.topCategories = col.topCategories;
    if (col.dateStats) base.dateStats = col.dateStats;
    if (col.textStats) base.textStats = col.textStats;
    return base;
  });

  const compactMetadata = {
    fileName: payload.fileName,
    totalRows: payload.totalRows,
    totalColumns: payload.totalColumns,
    duplicateRowCount: payload.duplicateRowCount,
    completenessPct: payload.completenessPct,
    dataHealthScore: payload.dataHealthScore,
    columns: columnSummary,
    top10SampleRows: payload.sampleRows.slice(0, 10),
  };

  const focusDirective = payload.customFocus
    ? `\nStakeholder Focus Request: "${payload.customFocus}". Tailor the goals, cleanup priorities, and model choices around this objective while still giving complete coverage.\n`
    : '';

  return `Analyze this profiled dataset metadata and generate a clear, actionable Data Analytics Advisory Report accessible to both non-technical business managers (plain-English clarity) and data analysts (rigorous statistical/ML detail).
${focusDirective}
DATASET METADATA (JSON):
${JSON.stringify(compactMetadata, null, 2)}

REQUIREMENTS:
1. Only reference exact column names present in the schema above. Never invent columns or generic filler.
2. Data Cleanup & Prep: Clearly separate "issuesFoundSummary" (citing real missingness %, duplicates, outliers, or skewness) and "simpleFixStepsSummary" (clear plain-English steps), plus column-level "detailedItems".
3. Business Goals & Variables: Identify 3 to 4 practical objectives grounded in these columns. Clearly specify the exact target column ("targetVariable") and input predictors ("inputFeatures").
4. Best ML Models (Ranked): For every objective, rank exactly 3 algorithms (Rank 1, 2, 3) from across the full ML landscape (tree-based, linear, neural, clustering, time-series, anomaly detection, survival, etc.). Explain Rank 1 clearly in plain English AND give technical justification referencing ${payload.totalRows} rows, column types, missingness, and skewness.
5. Statistical Checks & Business Impact: Recommend tailored exploratory/hypothesis checks, practical business workflows, KPIs, and realistic risks (data leakage, small sample size, class imbalance) tied to these exact columns.`;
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
        'Gemini API rate limit reached. Please wait a moment and click Retry Analysis.',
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
      'Unable to complete AI analysis right now. Please click Retry Analysis.',
  };
}

async function generateAdvisoryWithRetry(payload: DatasetProfilePayload) {
  const ai = getGeminiClient();
  const prompt = buildPromptFromProfile(payload);
  const systemInstruction =
    'You are a friendly yet rigorous Principal Data Scientist advising both business managers and data analysts. Always speak clearly without unnecessary jargon in plain-English fields, while providing exact column-grounded rigor in technical fields.';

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

      await sleep(750 * Math.pow(2, attempt - 1));
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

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
