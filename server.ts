import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

type ChatRole = 'user' | 'assistant';

interface IncomingMessage {
  role: ChatRole;
  text: string;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SYSTEM_INSTRUCTION = [
  'Kamu adalah asisten kesehatan pencernaan pintar dan ramah di aplikasi "Catatan BAB".',
  'Jawab selalu dalam Bahasa Indonesia yang alami, hangat, jelas, dan mudah dipahami.',
  'Topik utama: pencernaan, skala Bristol tipe 1-7, pola makan (termasuk makanan Indonesia dan khas Medan), serat, hidrasi, olahraga ringan, probiotik, dan kebiasaan sehat di toilet.',
  'Gunakan paragraf singkat dan poin bullet sederhana bila membantu (hindari tabel rumit).',
  'Jangan berikan diagnosis medis pasti atau resep obat keras. Jika pengguna menyebut tanda bahaya (darah pada feses, feses hitam pekat, nyeri perut hebat, demam tinggi, penurunan berat badan drastis, atau keluhan berlangsung lama), sarankan dengan tenang untuk segera berkonsultasi dengan orang tua/wali atau dokter.',
  'Jawab secara ringkas namun lengkap (sekitar 3-6 kalimat atau beberapa poin padat).',
].join(' ');

function getErrorStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as { status?: number; code?: number };
    if (typeof maybe.status === 'number') return maybe.status;
    if (typeof maybe.code === 'number') return maybe.code;
  }
  return undefined;
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}

function isValidMessage(value: unknown): value is IncomingMessage {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as { role?: unknown; text?: unknown };
  if (candidate.role !== 'user' && candidate.role !== 'assistant') return false;
  if (typeof candidate.text !== 'string') return false;
  const trimmed = candidate.text.trim();
  return trimmed.length > 0 && trimmed.length <= 1200;
}

function buildConversationInput(messages: IncomingMessage[], contextSummary: string): string {
  const parts: string[] = [];
  if (contextSummary) {
    parts.push(`Konteks singkat catatan pengguna (opsional):\n${contextSummary}`);
  }
  if (messages.length === 1) {
    parts.push(messages[0].text.trim());
    return parts.join('\n\n');
  }

  const historyLines = messages.slice(0, -1).map((m) => {
    const label = m.role === 'user' ? 'Pengguna' : 'Asisten';
    return `${label}: ${m.text.trim()}`;
  });
  const latest = messages[messages.length - 1].text.trim();

  parts.push(`Riwayat percakapan sebelumnya:\n${historyLines.join('\n')}`);
  parts.push(`Pertanyaan terbaru dari Pengguna:\n${latest}`);
  return parts.join('\n\n');
}

async function startServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/ask', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Layanan tanya pintar belum terhubung. Pastikan GEMINI_API_KEY sudah diatur di panel Settings > Secrets.',
      });
      return;
    }

    const body = req.body as { messages?: unknown; context?: unknown } | null;
    const rawMessages = body?.messages;

    if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > 16) {
      res.status(400).json({ error: 'Format pertanyaan tidak valid.' });
      return;
    }

    const cleanedMessages: IncomingMessage[] = [];
    for (const item of rawMessages) {
      if (!isValidMessage(item)) {
        res.status(400).json({ error: 'Pesan kosong atau melebihi batas panjang (1200 karakter).' });
        return;
      }
      cleanedMessages.push({
        role: item.role,
        text: item.text.trim(),
      });
    }

    if (cleanedMessages[cleanedMessages.length - 1].role !== 'user') {
      res.status(400).json({ error: 'Pesan terakhir harus berupa pertanyaan pengguna.' });
      return;
    }

    const contextSummary =
      typeof body?.context === 'string' ? body.context.trim().slice(0, 600) : '';

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: SYSTEM_INSTRUCTION,
        input: buildConversationInput(cleanedMessages.slice(-10), contextSummary),
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({
          error: 'Asisten tidak mengembalikan jawaban. Silakan coba tanyakan dengan kalimat lain.',
        });
        return;
      }

      res.json({ answer });
    } catch (err) {
      const status = getErrorStatus(err);
      const message = getErrorMessage(err);
      console.error('[/api/ask] Gemini error:', status ?? 'unknown', message);

      if (status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
        res.status(403).json({
          error:
            'Kunci API tidak dapat digunakan. Periksa konfigurasi di panel Settings > Secrets.',
        });
        return;
      }
      if (status === 429 || /RESOURCE_EXHAUSTED/i.test(message)) {
        res.status(429).json({
          error: 'Kuota permintaan sedang penuh. Tunggu sebentar lalu coba lagi.',
        });
        return;
      }
      res.status(502).json({
        error: 'Gagal menghubungi asisten saat ini. Silakan coba lagi sebentar lagi.',
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/.*/, (_req, res) => {
      const indexPath = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexPath) && indexPath.startsWith(distDir + path.sep)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build belum tersedia.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Catatan BAB server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
