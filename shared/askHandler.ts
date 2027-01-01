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

export interface ValidatedAskInput {
  apiKey: string;
  messages: IncomingMessage[];
  contextSummary: string;
  stream: boolean;
}

// Fastest low-latency Gemini model (no thinking delay, ideal for instant Q&A)
const FAST_QA_MODEL = 'gemini-3.5-flash-lite';
const UPSTREAM_TIMEOUT_MS = 18_000;

const SYSTEM_INSTRUCTION = [
  'Kamu adalah asisten pintar yang ramah, serba bisa, dan terintegrasi di aplikasi "Catatan BAB".',
  'Kamu boleh menjawab pertanyaan tentang TOPIK APA SAJA (pencernaan, kesehatan, makanan, olahraga, pelajaran, teknologi, resep, tips sehari-hari, pengetahuan umum, dan lainnya) — jangan pernah menolak pertanyaan hanya karena berada di luar topik pencernaan.',
  'Jawab selalu dalam Bahasa Indonesia yang alami, hangat, jelas, dan langsung ke inti.',
  'Jika pengguna menanyakan hal seputar pencernaan atau menyertakan konteks catatan BAB mereka, manfaatkan konteks tersebut agar jawaban lebih personal dan relevan. Jika topiknya di luar pencernaan, jawab normal tanpa memaksakan membahas BAB.',
  'Buat jawaban ringkas, mudah dibaca, dan padat (sekitar 2-6 kalimat atau poin bullet sederhana; hindari tabel rumit, pembuka bertele-tele, dan format LaTeX seperti tanda $ — tulis rumus dengan teks biasa seperti F = m × a, kecuali pengguna meminta penjelasan lebih detail).',
  'Untuk topik kesehatan/medis: jangan berikan diagnosis medis pasti atau resep obat keras. Jika pengguna menyebut tanda bahaya (darah pada feses, feses hitam pekat, nyeri perut hebat, demam tinggi, penurunan berat badan drastis, atau keluhan berlangsung lama), sarankan dengan tenang untuk segera berkonsultasi dengan orang tua/wali atau dokter.',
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
    parts.push(`Konteks singkat catatan pengguna:\n${contextSummary}`);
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

  parts.push(`Riwayat singkat:\n${historyLines.join('\n')}`);
  parts.push(`Pertanyaan terbaru:\n${latest}`);
  return parts.join('\n\n');
}

function mapGeminiError(err: unknown): AskHandlerResult {
  const status = getErrorStatus(err);
  const message = getErrorMessage(err);
  console.error('[/api/ask] Gemini error:', status ?? 'unknown', message);

  if (err instanceof Error && err.name === 'AbortError') {
    return {
      status: 504,
      body: { error: 'Waktu tunggu habis. Silakan coba kirim ulang pertanyaan.' },
    };
  }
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

export function validateAskInput(
  rawBody: unknown,
  rawApiKey: string | undefined
): { ok: true; data: ValidatedAskInput } | { ok: false; result: AskHandlerResult } {
  const apiKey = rawApiKey?.trim();
  if (!apiKey) {
    return {
      ok: false,
      result: {
        status: 503,
        body: {
          error:
            'Layanan tanya pintar belum terhubung. Pastikan variabel GEMINI_API_KEY sudah diatur di pengaturan Secrets / Environment Variables hosting.',
        },
      },
    };
  }

  const body =
    typeof rawBody === 'object' && rawBody !== null
      ? (rawBody as { messages?: unknown; context?: unknown; stream?: unknown })
      : null;
  const rawMessages = body?.messages;

  if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > 16) {
    return {
      ok: false,
      result: {
        status: 400,
        body: { error: 'Format pertanyaan tidak valid.' },
      },
    };
  }

  const cleanedMessages: IncomingMessage[] = [];
  for (const item of rawMessages) {
    if (!isValidMessage(item)) {
      return {
        ok: false,
        result: {
          status: 400,
          body: { error: 'Pesan kosong atau melebihi batas panjang (1200 karakter).' },
        },
      };
    }
    cleanedMessages.push({
      role: item.role,
      text: item.text.trim(),
    });
  }

  if (cleanedMessages[cleanedMessages.length - 1].role !== 'user') {
    return {
      ok: false,
      result: {
        status: 400,
        body: { error: 'Pesan terakhir harus berupa pertanyaan pengguna.' },
      },
    };
  }

  const contextSummary =
    typeof body?.context === 'string' ? body.context.trim().slice(0, 500) : '';

  return {
    ok: true,
    data: {
      apiKey,
      messages: cleanedMessages.slice(-6),
      contextSummary,
      stream: body?.stream === true,
    },
  };
}

function createClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
      timeout: UPSTREAM_TIMEOUT_MS,
    },
  });
}

export async function handleAskRequest(
  rawBody: unknown,
  rawApiKey: string | undefined
): Promise<AskHandlerResult> {
  const validated = validateAskInput(rawBody, rawApiKey);
  if (!validated.ok) return validated.result;

  const { apiKey, messages, contextSummary } = validated.data;
  const ai = createClient(apiKey);

  try {
    const interaction = await ai.interactions.create({
      model: FAST_QA_MODEL,
      system_instruction: SYSTEM_INSTRUCTION,
      input: buildConversationInput(messages, contextSummary),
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
    return mapGeminiError(err);
  }
}

export async function createAskStreamEvents(
  rawBody: unknown,
  rawApiKey: string | undefined,
  onEvent: (payload: { type: 'delta'; text: string } | { type: 'done' } | { type: 'error'; error: string }) => void
): Promise<AskHandlerResult | null> {
  const validated = validateAskInput(rawBody, rawApiKey);
  if (!validated.ok) return validated.result;

  const { apiKey, messages, contextSummary } = validated.data;
  const ai = createClient(apiKey);

  try {
    const stream = await ai.interactions.create({
      model: FAST_QA_MODEL,
      system_instruction: SYSTEM_INSTRUCTION,
      input: buildConversationInput(messages, contextSummary),
      generation_config: {
        thinking_level: 'minimal',
      },
      stream: true,
      store: false,
    });

    let emitted = false;
    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
        emitted = true;
        onEvent({ type: 'delta', text: event.delta.text });
      }
    }

    if (!emitted) {
      onEvent({
        type: 'error',
        error: 'Asisten tidak mengembalikan jawaban. Silakan coba tanyakan dengan kalimat lain.',
      });
    } else {
      onEvent({ type: 'done' });
    }
    return null;
  } catch (err) {
    const mapped = mapGeminiError(err);
    const errText = 'error' in mapped.body ? mapped.body.error : 'Gagal menghubungi asisten saat ini.';
    onEvent({ type: 'error', error: errText });
    return null;
  }
}

export function createAskStreamResponse(
  rawBody: unknown,
  rawApiKey: string | undefined
): Response {
  const validated = validateAskInput(rawBody, rawApiKey);
  if (!validated.ok) {
    return new Response(JSON.stringify(validated.result.body), {
      status: validated.result.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      await createAskStreamEvents(rawBody, rawApiKey, (payload) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      });
      controller.close();
    },
  });

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      Connection: 'keep-alive',
    },
  });
}
