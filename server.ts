import 'dotenv/config';
import http from 'http';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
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

function sanitizeStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const neutralized = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '512kb' }));

  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (
      origin &&
      (origin === 'https://localhost' ||
        origin === 'http://localhost' ||
        origin === 'capacitor://localhost' ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:'))
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'EVENTORA Hospitality Platform',
      timestamp: new Date().toISOString(),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    });
  });

  app.get('/api/docs', (_req: Request, res: Response) => {
    res.json({
      platform: 'EVENTORA / Guestora REST API',
      auth: 'Firebase Authentication (Google OAuth ID Token) & Firestore Multi-Tenant Rules',
      endpoints: [
        { method: 'GET', path: '/api/health', description: 'Service and integration readiness probe' },
        { method: 'POST', path: '/api/ai/concierge', description: 'Guestora multilingual concierge assistant (Gemini 4 Hydrogen)' },
        { method: 'POST', path: '/api/ai/insights', description: 'Executive hospitality operations and revenue insights' },
        { method: 'POST', path: '/api/ai/categorize', description: 'Smart service request department routing' },
        { method: 'POST', path: '/api/export/csv', description: 'RFC-4180 CSV report export generator' },
        { method: 'POST', path: '/api/payments/intent', description: 'Payment gateway readiness check and transparent demonstration settlement' },
      ],
    });
  });

  app.post('/api/ai/concierge', async (req: Request, res: Response) => {
    const prompt = sanitizeStr(req.body?.prompt, 1200);
    const language = sanitizeStr(req.body?.language, 24) || 'en';
    const propertyName = sanitizeStr(req.body?.propertyName, 140) || 'EVENTORA Collection';
    const guestContext = sanitizeStr(req.body?.guestContext, 600);

    if (!prompt) {
      res.status(400).json({ error: 'Prompt is required.' });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI concierge is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Property Context: ${propertyName}\nPreferred Language: ${language}\nGuest Context: ${guestContext || 'Standard Guest'}\nGuest Inquiry: ${prompt}`,
        config: {
          systemInstruction:
            'You are Guestora Concierge for EVENTORA, an international luxury hospitality platform. Respond concisely, warmly, and accurately in the guest preferred language. Provide local recommendations, dining guidance, check-in instructions, and property etiquette. NEVER claim to authorize payments, override identity verification, or confirm room changes on your own—direct the user to the interactive Guestora controls for verified actions.',
        },
      });

      res.json({ reply: response.text ?? 'I am happy to assist with your stay.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to reach Gemini concierge service.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/insights', async (req: Request, res: Response) => {
    const query = sanitizeStr(req.body?.query, 800);
    const metricsSummary = sanitizeStr(req.body?.metricsSummary, 2500);
    const role = sanitizeStr(req.body?.role, 40) || 'property_admin';

    if (!query) {
      res.status(400).json({ error: 'Analysis query is required.' });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI insights require GEMINI_API_KEY configured on the server.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Operator Role: ${role}\nLive Operational Metrics:\n${metricsSummary}\n\nExecutive Question: ${query}`,
        config: {
          systemInstruction:
            'You are EVENTORA Executive Operations Analyst. Deliver crisp, actionable hospitality insights grounded strictly in the provided operational metrics (occupancy, ADR, RevPAR, service SLA, dining volume, event attendance). Keep recommendations under 180 words with clear bullet points.',
        },
      });
      res.json({ insight: response.text ?? 'No operational insights generated.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to generate executive insights.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/ai/categorize', async (req: Request, res: Response) => {
    const text = sanitizeStr(req.body?.text, 500);
    if (!text) {
      res.status(400).json({ error: 'Request description is required.' });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini AI categorization requires GEMINI_API_KEY on the server.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Categorize this hospitality guest request: "${text}"`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: {
                type: Type.STRING,
                description: 'One of: housekeeping, room_service, maintenance, spa, transport, concierge, amenity',
              },
              department: {
                type: Type.STRING,
                description: 'Assigned hospitality department name',
              },
              priority: {
                type: Type.STRING,
                description: 'One of: standard, urgent, vip',
              },
              suggestedTitle: {
                type: Type.STRING,
                description: 'Concise 4-6 word ticket title',
              },
            },
          },
        },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Categorization service error.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/export/csv', (req: Request, res: Response) => {
    const filename = sanitizeStr(req.body?.filename, 64).replace(/[^a-zA-Z0-9_-]/g, '_') || 'eventora_report';
    const headers = Array.isArray(req.body?.headers) ? req.body.headers : [];
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];

    if (headers.length === 0) {
      res.status(400).json({ error: 'Report headers are required.' });
      return;
    }

    const lines: string[] = [headers.map(escapeCsvCell).join(',')];
    for (const row of rows.slice(0, 2000)) {
      if (Array.isArray(row)) {
        lines.push(row.map(escapeCsvCell).join(','));
      }
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
    res.send(lines.join('\r\n'));
  });

  app.post('/api/payments/intent', (req: Request, res: Response) => {
    const amount = Number(req.body?.amount || 0);
    const currency = sanitizeStr(req.body?.currency, 6) || 'USD';
    const mode = sanitizeStr(req.body?.mode, 32) || 'demonstration';

    if (!Number.isFinite(amount) || amount < 0) {
      res.status(400).json({ error: 'Invalid payment amount.' });
      return;
    }

    const hasLiveGateway = Boolean(process.env.PAYMENT_PROVIDER_SECRET_KEY);

    if (mode === 'provider' && !hasLiveGateway) {
      res.status(501).json({
        status: 'provider_not_configured',
        verified: false,
        message:
          'Live external payment gateway is not configured in server secrets. Use Demonstration Settlement to test folio workflows without processing real funds.',
      });
      return;
    }

    res.json({
      status: 'demo_authorized',
      verified: true,
      mode: 'demonstration',
      amount,
      currency,
      reference: `DEMO-${Date.now().toString(36).toUpperCase()}`,
      notice: 'Demonstration transaction recorded — no real payment card was charged or stored.',
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        allowedHosts: true,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`EVENTORA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EVENTORA server:', err);
  process.exit(1);
});
