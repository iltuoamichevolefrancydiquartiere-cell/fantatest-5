import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { GoogleGenAI } from '@google/genai';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 15;
const FETCH_TIMEOUT_MS = 10_000;

interface FirebaseAppletConfig {
  projectId?: string;
}

interface VerifiedUser {
  uid: string;
  email: string;
}

interface AuthedRequest extends Request {
  verifiedUser?: VerifiedUser;
}

function loadFirebaseProjectId(): string {
  const envId = process.env.FIREBASE_PROJECT_ID?.trim();
  if (envId) return envId;
  try {
    const cfgPath = path.resolve(import.meta.dirname, 'firebase-applet-config.json');
    const raw = fs.readFileSync(cfgPath, 'utf8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    return typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '';
  } catch {
    return '';
  }
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(pad), 'base64');
}

let cachedCerts: { map: Record<string, string>; expiresAt: number } | null = null;

async function fetchGoogleCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.map;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(GOOGLE_CERTS_URL, { signal: controller.signal });
    if (!res.ok) {
      throw new Error('Unable to fetch Firebase public certificates');
    }
    const data = (await res.json()) as Record<string, string>;
    const cc = res.headers.get('cache-control') || '';
    const match = /max-age=(\d+)/i.exec(cc);
    const maxAgeSec = match ? Math.max(60, Math.min(86_400, Number(match[1]))) : 3600;
    cachedCerts = { map: data, expiresAt: now + maxAgeSec * 1000 };
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUser> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('FIREBASE_PROJECT_ID not configured');
  }

  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token format');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: unknown;
    kid?: unknown;
  };
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Unsupported token header');
  }

  const certs = await fetchGoogleCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signature = decodeBase64Url(signatureB64);
  if (!verifier.verify(cert, signature)) {
    throw new Error('Invalid token signature');
  }

  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    aud?: unknown;
    iss?: unknown;
    exp?: unknown;
    iat?: unknown;
    sub?: unknown;
    email?: unknown;
    email_verified?: unknown;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIss = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (payload.aud !== FIREBASE_PROJECT_ID || payload.iss !== expectedIss) {
    throw new Error('Invalid token audience or issuer');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Token expired');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) {
    throw new Error('Invalid token issued-at time');
  }
  if (typeof payload.sub !== 'string' || !payload.sub) {
    throw new Error('Missing subject');
  }
  if (payload.email_verified !== true || typeof payload.email !== 'string') {
    throw new Error('Verified email required');
  }

  return {
    uid: payload.sub,
    email: payload.email.trim().toLowerCase(),
  };
}

async function requireVerifiedUser(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticazione richiesta.' });
    return;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Token mancante.' });
    return;
  }
  try {
    req.verifiedUser = await verifyFirebaseIdToken(idToken);
    next();
  } catch {
    res.status(401).json({ error: 'Sessione non valida o scaduta.' });
  }
}

const sendBuckets = new Map<string, number[]>();

function checkRateLimit(uid: string): boolean {
  const now = Date.now();
  const timestamps = (sendBuckets.get(uid) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (timestamps.length >= RATE_LIMIT_MAX) {
    sendBuckets.set(uid, timestamps);
    return false;
  }
  timestamps.push(now);
  sendBuckets.set(uid, timestamps);
  return true;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/assistant', requireVerifiedUser, async (req: AuthedRequest, res: Response) => {
    const uid = req.verifiedUser?.uid || '';
    if (!checkRateLimit(`ai:${uid}`)) {
      res.status(429).json({ error: 'Troppe richieste ravvicinate all’assistente. Attendi un minuto.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
    if (!apiKey) {
      res.status(503).json({
        error: 'Servizio Fantafutsal Assistant non disponibile: chiave Gemini non configurata sul server.',
      });
      return;
    }

    const body = req.body as {
      question?: unknown;
      leagueContext?: unknown;
      actionType?: unknown;
    } | null;

    const question = typeof body?.question === 'string' ? body.question.trim() : '';
    const leagueContext = typeof body?.leagueContext === 'string' ? body.leagueContext.trim() : '';

    if (!question) {
      res.status(400).json({ error: 'Scrivi una domanda per l’assistente.' });
      return;
    }
    if (question.length > 1200) {
      res.status(400).json({ error: 'La domanda supera il limite massimo di 1200 caratteri.' });
      return;
    }
    if (leagueContext.length > 18000) {
      res.status(400).json({ error: 'Il contesto dati inviato è troppo grande.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const systemInstruction = [
        'Sei Fantafutsal Assistant, analista tattico e statistico di Calcio a 5 (Futsal) per una piattaforma fantasy italiana.',
        'Regole ferree:',
        '1. Rispondi sempre in italiano chiaro, concreto e ben strutturato (brevi elenchi puntati quando utile).',
        '2. Basati ESCLUSIVAMENTE sui dati reali forniti nel blocco DATI LEGA. Non inventare mai statistiche, voti, gol o giocatori.',
        '3. Se i dati disponibili non bastano per rispondere con certezza (es. zero partite giocate o voti mancanti), dichiaralo esplicitamente.',
        '4. Non affermare mai di aver modificato rose, formazioni, scambi o punteggi: fornisci solo analisi e consigli di sola lettura.',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: systemInstruction,
        input: `DATI LEGA REALI:\n${leagueContext || 'Nessun dato di lega disponibile.'}\n\nRICHIESTA DELL'ALLENATORE:\n${question}`,
      });

      const answer =
        (interaction as { outputs?: Array<{ text?: string }> }).outputs
          ?.map((o) => (typeof o.text === 'string' ? o.text : ''))
          .join('')
          .trim() ||
        '';

      if (!answer) {
        res.status(502).json({ error: 'L’assistente non ha restituito testo. Riprova.' });
        return;
      }

      res.json({ answer });
    } catch (err) {
      console.error('Assistant API error:', err instanceof Error ? err.message : 'unknown');
      res.status(502).json({
        error: 'Impossibile completare l’analisi AI in questo momento. Riprova tra poco.',
      });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint non trovato.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Leghe FF server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err: unknown) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
