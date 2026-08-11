export function cleanText(text) {
  if (text === null || text === undefined) return '';
  return String(text)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join('\n')
    .trim();
}

export function isNoTextResponse(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!t) return true;
  if (t === 'no_text' || t === 'no text') return true;
  return /^(there\s+is\s+)?no\s+(readable\s+)?(text|words?|characters?)(\s+(found|detected|visible|present))?(\s+in\s+(this|the)\s+(image|thumbnail|picture))?$/.test(
    t
  );
}

export function extractCleanedText(content) {
  const text = cleanText(content);
  return isNoTextResponse(text) ? '' : text;
}
