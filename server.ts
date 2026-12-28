import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-helium';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getErrorReason(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err && typeof (err as Error).message === 'string') {
    const msg = (err as Error).message;
    if (msg.length > 180) return `${msg.slice(0, 180)}...`;
    return msg;
  }
  return 'Gemini API request failed.';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    const hasKey = Boolean(getGeminiClient());
    res.json({ ok: true, geminiConfigured: hasKey, model: MODEL_NAME });
  });

  // 1. Structured JSON extraction from uploaded inspection documents (text or multimodal image/PDF)
  app.post('/api/ai/extract', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        mode: 'demo',
        model: 'local-parser',
        fallbackReason: 'GEMINI_API_KEY not configured on server; fell back to deterministic local extraction.',
      });
      return;
    }

    const { fileName, fileType, textContent, base64Data, specs } = req.body ?? {};
    if (!fileName || !Array.isArray(specs)) {
      res.status(400).json({ error: 'Invalid extraction request payload.' });
      return;
    }

    try {
      const specGuide = specs.map((s: { id: string; name: string; parameters: Array<{ key: string; label: string; unit: string }> }) => ({
        productId: s.id,
        name: s.name,
        parameters: s.parameters.map((p) => `${p.key} (${p.label}, ${p.unit})`),
      }));

      const prompt = [
        `Extract manufacturing inspection fields from the provided document "${fileName}".`,
        `Match productId to one of the official catalog IDs below:`,
        JSON.stringify(specGuide),
        `Return ONLY structured JSON with keys: productId, batchNumber, inspectionDate (YYYY-MM-DD), inspectorName, measurements (JSON stringified object mapping parameter keys to numeric values or null if missing), notes.`,
        `If a reading is missing, unreadable, PENDING, or N/A, set it to null. Do NOT invent measurements and do NOT compute pass/fail.`,
      ].join('\n');

      const inputBlocks: Array<Record<string, unknown>> = [];
      if (typeof base64Data === 'string' && base64Data.length > 0 && typeof fileType === 'string') {
        const mime = fileType.toLowerCase();
        if (mime.startsWith('image/')) {
          inputBlocks.push({ type: 'image', mime_type: fileType, data: base64Data });
        } else if (mime === 'application/pdf') {
          inputBlocks.push({ type: 'document', mime_type: 'application/pdf', data: base64Data });
        }
      }

      if (typeof textContent === 'string' && textContent.trim().length > 0) {
        inputBlocks.push({
          type: 'text',
          text: `${prompt}\n\nDocument Content:\n${textContent.slice(0, 20000)}`,
        });
      } else {
        inputBlocks.push({ type: 'text', text: prompt });
      }

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: inputBlocks as Parameters<GoogleGenAI['interactions']['create']>[0]['input'],
        system_instruction:
          'You are a precision manufacturing document extractor. Extract exact numbers verbatim without rounding, guessing, or calculating pass/fail results.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              productId: { type: 'string' },
              batchNumber: { type: 'string' },
              inspectionDate: { type: 'string' },
              inspectorName: { type: 'string' },
              measurementsJson: {
                type: 'string',
                description: 'JSON object string mapping parameter key names to number or null.',
              },
              notes: { type: 'string' },
            },
            required: ['productId', 'batchNumber', 'inspectionDate', 'inspectorName', 'measurementsJson'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        throw new Error('Empty extraction output from Gemini.');
      }
      const parsed = JSON.parse(raw) as {
        productId: string;
        batchNumber: string;
        inspectionDate: string;
        inspectorName: string;
        measurementsJson: string;
        notes?: string;
      };

      let measurements: Record<string, number | null> = {};
      try {
        const parsedMeas = JSON.parse(parsed.measurementsJson) as Record<string, unknown>;
        for (const [k, v] of Object.entries(parsedMeas)) {
          measurements[k] = typeof v === 'number' && Number.isFinite(v) ? v : null;
        }
      } catch {
        measurements = {};
      }

      res.json({
        mode: 'live',
        model: MODEL_NAME,
        data: {
          productId: parsed.productId,
          batchNumber: parsed.batchNumber,
          inspectionDate: parsed.inspectionDate,
          inspectorName: parsed.inspectorName,
          measurements,
          notes: parsed.notes,
        },
      });
    } catch (err) {
      res.json({
        mode: 'demo',
        model: 'local-parser',
        fallbackReason: getErrorReason(err),
      });
    }
  });

  // 2. Plain-language deviation root-cause analysis & corrective action recommendations
  app.post('/api/ai/analyze', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        mode: 'demo',
        model: 'simulated-deterministic-grounding',
        fallbackReason: 'GEMINI_API_KEY not configured on server; showing DEMO MODE grounded advisory.',
      });
      return;
    }

    const { record } = req.body ?? {};
    if (!record || !record.batchNumber || !Array.isArray(record.parameterResults)) {
      res.status(400).json({ error: 'Valid inspection record is required.' });
      return;
    }

    try {
      const prompt = [
        `Analyze this deterministically validated manufacturing inspection record.`,
        `Do NOT recalculate or contradict the provided pass/fail/warning/missing statuses or severity ratings.`,
        `Never claim ISO, BIS, AS9102, or external regulatory certification.`,
        `Record JSON:`,
        JSON.stringify({
          inspectionId: record.id,
          productId: record.productId,
          productName: record.productName,
          batchNumber: record.batchNumber,
          inspectionDate: record.inspectionDate,
          overallStatus: record.overallStatus,
          maxSeverity: record.maxSeverity,
          parameterResults: record.parameterResults,
        }),
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You are a senior manufacturing quality engineer. Provide concise, practical root-cause hypotheses, corrective actions, and follow-up inspection guidance strictly grounded in the provided verified measurements.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              executiveSummary: { type: 'string' },
              deviationAnalysis: { type: 'string' },
              probableRootCauses: { type: 'array', items: { type: 'string' } },
              recommendedActions: { type: 'array', items: { type: 'string' } },
              followUpInspections: { type: 'array', items: { type: 'string' } },
            },
            required: [
              'executiveSummary',
              'deviationAnalysis',
              'probableRootCauses',
              'recommendedActions',
              'followUpInspections',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) throw new Error('Empty advisory output from Gemini.');
      const parsed = JSON.parse(raw);

      res.json({
        mode: 'live',
        model: MODEL_NAME,
        advisory: {
          mode: 'live',
          model: MODEL_NAME,
          generatedAt: new Date().toISOString(),
          executiveSummary: String(parsed.executiveSummary || ''),
          deviationAnalysis: String(parsed.deviationAnalysis || ''),
          probableRootCauses: Array.isArray(parsed.probableRootCauses) ? parsed.probableRootCauses.map(String) : [],
          recommendedActions: Array.isArray(parsed.recommendedActions) ? parsed.recommendedActions.map(String) : [],
          followUpInspections: Array.isArray(parsed.followUpInspections) ? parsed.followUpInspections.map(String) : [],
          disclaimer:
            'AI-generated advisory commentary grounded in verified deterministic inspection data. Does not constitute ISO, BIS, or AS9102 regulatory certification.',
        },
      });
    } catch (err) {
      res.json({
        mode: 'demo',
        model: 'simulated-deterministic-grounding',
        fallbackReason: getErrorReason(err),
      });
    }
  });

  // 3. Grounded Q&A for the GenAI Quality Inspection Assistant
  app.post('/api/ai/chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        mode: 'demo',
        model: 'simulated-deterministic-grounding',
        fallbackReason: 'GEMINI_API_KEY not configured on server; responding in DEMO MODE using verified inspection data.',
      });
      return;
    }

    const { question, contextLabel, contextData, history } = req.body ?? {};
    if (typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'Question is required.' });
      return;
    }

    try {
      const priorSnippet = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: { role: string; content: string }) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
            .join('\n')
        : '';

      const prompt = [
        `Active Context: ${contextLabel || 'Overall Plant Summary'}`,
        `Verified Deterministic Data:`,
        JSON.stringify(contextData ?? {}),
        priorSnippet ? `\nRecent conversation:\n${priorSnippet}` : '',
        `\nUser Question: ${question}`,
        `\nRespond clearly and concisely, citing exact measured numbers, expected tolerances, and statuses from the Verified Deterministic Data. If requested data is missing or unavailable in the record, explicitly state that it is unavailable. Never claim ISO/BIS/AS9102 certification.`,
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction:
          'You are ManuComply AI, a factual manufacturing quality compliance assistant. Answer strictly from the provided verified inspection records. Use clean plain prose and short bullet points where helpful.',
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) throw new Error('Empty chat response from Gemini.');

      res.json({
        mode: 'live',
        model: MODEL_NAME,
        answer,
      });
    } catch (err) {
      res.json({
        mode: 'demo',
        model: 'simulated-deterministic-grounding',
        fallbackReason: getErrorReason(err),
      });
    }
  });

  // Mount Vite middleware in development, static files in production
  const isProd = process.env.NODE_ENV === 'production';
  if (isProd && fs.existsSync(path.resolve(__dirname, 'dist'))) {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist/index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ManuComply AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
