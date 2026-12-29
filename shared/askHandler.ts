import { GoogleGenAI } from '@google/genai';

export type ChatRole = 'user' | 'assistant';

export interface IncomingMessage {
  role: ChatRole;
  text: string;
}

export interface AskHandlerResult {
  status: number;
  body: { answer: string } | { error: string };
}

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

export async function handleAskRequest(
  rawBody: unknown,
  rawApiKey: string | undefined
): Promise<AskHandlerResult> {
  const apiKey = rawApiKey?.trim();
  if (!apiKey) {
    return {
      status: 503,
      body: {
        error:
          'Layanan tanya pintar belum terhubung. Pastikan variabel GEMINI_API_KEY sudah diatur di pengaturan Secrets / Environment Variables hosting.',
      },
    };
  }

  const body =
    typeof rawBody === 'object' && rawBody !== null
      ? (rawBody as { messages?: unknown; context?: unknown })
      : null;
  const rawMessages = body?.messages;

  if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > 16) {
    return {
      status: 400,
      body: { error: 'Format pertanyaan tidak valid.' },
    };
  }

  const cleanedMessages: IncomingMessage[] = [];
  for (const item of rawMessages) {
    if (!isValidMessage(item)) {
      return {
        status: 400,
        body: { error: 'Pesan kosong atau melebihi batas panjang (1200 karakter).' },
      };
    }
    cleanedMessages.push({
      role: item.role,
      text: item.text.trim(),
    });
  }

  if (cleanedMessages[cleanedMessages.length - 1].role !== 'user') {
    return {
      status: 400,
      body: { error: 'Pesan terakhir harus berupa pertanyaan pengguna.' },
    };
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
        thinking_level: 'minimal',
      },
      store: false,
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      return {
        status: 502,
        body: {
          error: 'Asisten tidak mengembalikan jawaban. Silakan coba tanyakan dengan kalimat lain.',
        },
      };
    }

    return {
      status: 200,
      body: { answer },
    };
  } catch (err) {
    const status = getErrorStatus(err);
    const message = getErrorMessage(err);
    console.error('[/api/ask] Gemini error:', status ?? 'unknown', message);

    if (status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
      return {
        status: 403,
        body: {
          error:
            'Kunci API tidak dapat digunakan. Periksa konfigurasi GEMINI_API_KEY di pengaturan Secrets / Environment Variables.',
        },
      };
    }
    if (status === 429 || /RESOURCE_EXHAUSTED/i.test(message)) {
      return {
        status: 429,
        body: {
          error: 'Kuota permintaan sedang penuh. Tunggu sebentar lalu coba lagi.',
        },
      };
    }
    return {
      status: 502,
      body: {
        error: 'Gagal menghubungi asisten saat ini. Silakan coba lagi sebentar lagi.',
      },
    };
  }
}
