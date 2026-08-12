const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || '';
const OPENROUTER_API_KEY_2 = process.env.OPENROUTER_API_KEY_2 || '';
const VISION_MODEL = process.env.VISION_MODEL || 'amazon/nova-2-lite-v1';
const YT_THUMB_BASE = 'https://img.youtube.com/vi';

import { OpenRouter } from '@openrouter/sdk';
import { extractCleanedText } from './text.js';

export function extractVideoId(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/|youtube\.com\/live\/)([\w-]{11})/,
    /^([\w-]{11})$/,
  ];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match) return match[1];
  }
  return null;
}

export async function fetchTitle(videoId) {
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
    `https://www.youtube.com/watch?v=${videoId}`
  )}&format=json`;
  const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) {
    throw new Error(`Failed to fetch video title (HTTP ${res.status})`);
  }
  const data = await res.json();
  return data.title || '';
}

export async function resolveThumbnail(videoId) {
  for (const quality of ['maxresdefault', 'sddefault', 'hqdefault']) {
    const url = `${YT_THUMB_BASE}/${videoId}/${quality}.jpg`;
    try {
      const res = await fetch(url, {
        method: 'HEAD',
        signal: AbortSignal.timeout(8000),
        redirect: 'follow',
      });
      if (res.ok) return url;
    } catch {
      // try next quality
    }
  }
  return `${YT_THUMB_BASE}/${videoId}/hqdefault.jpg`;
}

export async function extractTextFromImage(imageUrl) {
  if (!OPENROUTER_API_KEY) {
    throw new Error('OPENROUTER_API_KEY is not set');
  }

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
    },
    body: JSON.stringify({
      model: VISION_MODEL,
      max_tokens: 1000,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image_url', image_url: { url: imageUrl } },
            {
              type: 'text',
              text: 'Extract all the text visible in this image. Preserve line breaks between lines of text. If there is no readable text, respond with NO_TEXT. Return only the extracted text, nothing else.',
            },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(45000),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Vision API responded with HTTP ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || '';
  return extractCleanedText(content);
}

export async function extractTextFromImageFallback(imageUrl) {
  if (!OPENROUTER_API_KEY_2) {
    throw new Error('OPENROUTER_API_KEY_2 is not set');
  }

  const openrouter = new OpenRouter({ apiKey: OPENROUTER_API_KEY_2 });

  const result = await openrouter.chat.send({
    model: VISION_MODEL,
    maxTokens: 1000,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image_url', imageUrl: { url: imageUrl } },
          {
            type: 'text',
            text: 'Extract all the text visible in this image. Preserve line breaks between lines of text. If there is no readable text, respond with NO_TEXT. Return only the extracted text, nothing else.',
          },
        ],
      },
    ],
  });

  const content = result?.choices?.[0]?.message?.content || '';
  return extractCleanedText(content);
}

export async function handleExtract(url) {
  const videoId = extractVideoId(url);
  if (!videoId) return { error: 'Invalid YouTube URL' };

  const [title, thumbnail] = await Promise.all([
    fetchTitle(videoId).catch(() => ''),
    resolveThumbnail(videoId),
  ]);

  let text = null;
  let visionError = null;
  let engine = 'openrouter';

  try {
    text = await extractTextFromImage(thumbnail);
  } catch (err) {
    try {
      text = await extractTextFromImageFallback(thumbnail);
      engine = 'fallback';
    } catch (err2) {
      visionError = `${err.message} (fallback key failed: ${err2.message})`;
    }
  }

  return { videoId, title, thumbnail, text, visionError, engine };
}
