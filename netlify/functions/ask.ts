import { createAskStreamResponse, handleAskRequest } from '../../shared/askHandler.ts';

const MAX_BODY_BYTES = 64 * 1024;

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Metode tidak didukung.' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  let rawBody: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_BYTES) {
      return new Response(JSON.stringify({ error: 'Ukuran permintaan terlalu besar.' }), {
        status: 413,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
    rawBody = text ? JSON.parse(text) : null;
  } catch {
    return new Response(JSON.stringify({ error: 'Format JSON tidak valid.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const wantsStream =
    (typeof rawBody === 'object' &&
      rawBody !== null &&
      (rawBody as { stream?: unknown }).stream === true) ||
    (req.headers.get('accept') || '').includes('text/event-stream');

  if (wantsStream) {
    return createAskStreamResponse(rawBody, process.env.GEMINI_API_KEY);
  }

  const result = await handleAskRequest(rawBody, process.env.GEMINI_API_KEY);
  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export const config = {
  path: '/api/ask',
};
