import type { IncomingMessage, ServerResponse } from 'node:http';
import { createAskStreamEvents, handleAskRequest, validateAskInput } from '../shared/askHandler.ts';

const MAX_BODY_BYTES = 64 * 1024;

interface VercelLikeRequest extends IncomingMessage {
  body?: unknown;
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function readRawBody(req: IncomingMessage): Promise<{ tooLarge: boolean; text: string }> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk: Buffer | string) => {
      if (settled) return;
      const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk;
      totalBytes += buf.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        resolve({ tooLarge: true, text: '' });
        req.destroy();
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve({ tooLarge: false, text: Buffer.concat(chunks).toString('utf8') });
    });

    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

export default async function handler(
  req: VercelLikeRequest,
  res: ServerResponse
): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Metode tidak didukung.' });
    return;
  }

  let rawBody: unknown;
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > MAX_BODY_BYTES) {
        sendJson(res, 413, { error: 'Ukuran permintaan terlalu besar.' });
        return;
      }
      try {
        rawBody = req.body ? JSON.parse(req.body) : null;
      } catch {
        sendJson(res, 400, { error: 'Format JSON tidak valid.' });
        return;
      }
    } else if (Buffer.isBuffer(req.body)) {
      if (req.body.byteLength > MAX_BODY_BYTES) {
        sendJson(res, 413, { error: 'Ukuran permintaan terlalu besar.' });
        return;
      }
      try {
        const text = req.body.toString('utf8');
        rawBody = text ? JSON.parse(text) : null;
      } catch {
        sendJson(res, 400, { error: 'Format JSON tidak valid.' });
        return;
      }
    } else {
      const serialized = JSON.stringify(req.body);
      if (serialized && Buffer.byteLength(serialized, 'utf8') > MAX_BODY_BYTES) {
        sendJson(res, 413, { error: 'Ukuran permintaan terlalu besar.' });
        return;
      }
      rawBody = req.body;
    }
  } else {
    try {
      const { tooLarge, text } = await readRawBody(req);
      if (tooLarge) {
        sendJson(res, 413, { error: 'Ukuran permintaan terlalu besar.' });
        return;
      }
      rawBody = text ? JSON.parse(text) : null;
    } catch {
      sendJson(res, 400, { error: 'Format JSON tidak valid.' });
      return;
    }
  }

  const wantsStream =
    (typeof rawBody === 'object' &&
      rawBody !== null &&
      (rawBody as { stream?: unknown }).stream === true) ||
    String(req.headers.accept || '').includes('text/event-stream');

  if (wantsStream) {
    const check = validateAskInput(rawBody, process.env.GEMINI_API_KEY);
    if (!check.ok) {
      sendJson(res, check.result.status, check.result.body);
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    await createAskStreamEvents(rawBody, process.env.GEMINI_API_KEY, (payload) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    });

    if (!res.writableEnded) {
      res.end();
    }
    return;
  }

  const result = await handleAskRequest(rawBody, process.env.GEMINI_API_KEY);
  sendJson(res, result.status, result.body);
}
