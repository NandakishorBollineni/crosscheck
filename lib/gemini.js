// Copyright (c) 2026 Bollineni Nanda Kishor. All rights reserved.
// No permission is granted to copy, modify, distribute or use this file, in
// whole or in part, without prior written permission from the copyright holder.
// Contact: kishorboll2004@gmail.com

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

function endpoint(model) {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

/**
 * One JSON-mode call to Gemini. Returns parsed JSON plus the usage numbers,
 * because the UI reports what a question actually cost.
 */
export async function geminiJSON(options) {
  const attempts = 3;
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await geminiOnce(options);
    } catch (error) {
      lastError = error;
      // The free tier throttles hard. A refusal because the quota blinked is a
      // worse failure than waiting a couple of seconds.
      const retryable = /gemini (429|500|503)/.test(error.message);
      if (!retryable || attempt === attempts - 1) throw error;
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    }
  }
  throw lastError;
}

async function geminiOnce({
  system,
  prompt,
  schema,
  temperature = 0,
  maxOutputTokens = 1200,
  timeoutMs = 25000,
}) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();

  try {
    const res = await fetch(`${endpoint(MODEL)}?key=${key}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature,
          maxOutputTokens,
          responseMimeType: 'application/json',
          ...(schema ? { responseSchema: schema } : {}),
        },
      }),
      signal: controller.signal,
      cache: 'no-store',
    });

    const text = await res.text();
    if (!res.ok) {
      throw new Error(`gemini ${res.status}: ${text.slice(0, 300)}`);
    }

    const payload = JSON.parse(text);
    const candidate = payload.candidates?.[0];
    const raw = candidate?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!raw) {
      throw new Error(`gemini returned no text (finishReason=${candidate?.finishReason || 'unknown'})`);
    }

    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error(`gemini returned non-JSON: ${raw.slice(0, 200)}`);
    }

    return {
      data,
      model: MODEL,
      latencyMs: Date.now() - started,
      usage: {
        promptTokens: payload.usageMetadata?.promptTokenCount || 0,
        outputTokens: payload.usageMetadata?.candidatesTokenCount || 0,
      },
    };
  } finally {
    clearTimeout(timer);
  }
}
