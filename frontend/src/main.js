const HISTORY_KEY = 'yt-thumb-ocr-history';
const MAX_HISTORY = 100;

import { extractCleanedText } from '../api/_lib/text.js';

const els = {
  tabExtract: document.getElementById('tab-extract'),
  tabHistory: document.getElementById('tab-history'),
  panelExtract: document.getElementById('panel-extract'),
  panelHistory: document.getElementById('panel-history'),
  historyCount: document.getElementById('history-count'),
  extractForm: document.getElementById('extract-form'),
  videoUrl: document.getElementById('video-url'),
  extractBtn: document.getElementById('extract-btn'),
  formError: document.getElementById('form-error'),
  loading: document.getElementById('loading'),
  result: document.getElementById('result'),
  resultImg: document.getElementById('result-img'),
  resultTitle: document.getElementById('result-title'),
  resultOpen: document.getElementById('result-open'),
  resultCopy: document.getElementById('result-copy'),
  resultText: document.getElementById('result-text'),
  resultEngine: document.getElementById('result-engine'),
  clearHistory: document.getElementById('clear-history'),
  historyList: document.getElementById('history-list'),
  historyEmpty: document.getElementById('history-empty'),
};

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveHistory(list) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
}

function addToHistory(entry) {
  const list = loadHistory();
  list.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now(),
    ...entry,
  });
  saveHistory(list.slice(0, MAX_HISTORY));
}

function formatDate(ts) {
  return new Date(ts).toLocaleString();
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function switchTab(tab) {
  const isExtract = tab === 'extract';
  els.tabExtract.classList.toggle('active', isExtract);
  els.tabHistory.classList.toggle('active', !isExtract);
  els.panelExtract.classList.toggle('active', isExtract);
  els.panelHistory.classList.toggle('active', !isExtract);
}

function showToast(message) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.remove('show'), 1800);
}

async function copyText(text) {
  if (!text) {
    showToast('No text to copy');
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied to clipboard');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('Copied to clipboard');
    } catch {
      showToast('Copy failed');
    }
    document.body.removeChild(ta);
  }
}

function showResult(entry) {
  els.resultImg.src = entry.thumbnail;
  els.resultImg.onerror = () => {
    els.resultImg.src = `https://img.youtube.com/vi/${entry.videoId}/hqdefault.jpg`;
  };
  els.resultTitle.textContent = entry.title || '(No title available)';
  els.resultText.textContent = entry.text || '(No text detected in the thumbnail)';
  if (entry.engine) {
    els.resultEngine.textContent = entry.engine === 'puter' ? 'via Puter backup' : 'via OpenRouter';
    els.resultEngine.classList.remove('hidden');
  } else {
    els.resultEngine.classList.add('hidden');
  }
  els.resultOpen.href = `https://www.youtube.com/watch?v=${entry.videoId}`;
  els.resultOpen.onclick = () => {
    window.open(els.resultOpen.href, '_blank', 'noopener');
  };
  els.result.classList.remove('hidden');
}

async function extract(url) {
  els.formError.textContent = '';
  els.result.classList.add('hidden');
  els.loading.classList.remove('hidden');
  els.extractBtn.disabled = true;

  try {
    const res = await fetch('/api/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.error || 'Extraction failed');
    }

    data.engine = 'openrouter';

    if (data.visionError) {
      try {
        data.text = await extractWithPuter(data.thumbnail);
        data.engine = 'puter';
        showToast('OpenRouter limit reached - used Puter backup');
      } catch (err) {
        throw new Error(
          `${data.visionError} (Puter backup also failed: ${err.message})`
        );
      }
    }

    showResult(data);
    addToHistory(data);
    updateHistoryBadge();
  } catch (err) {
    els.formError.textContent = err.message;
  } finally {
    els.loading.classList.add('hidden');
    els.extractBtn.disabled = false;
  }
}

function renderHistory() {
  const list = loadHistory();
  els.historyCount.textContent = list.length;
  els.historyEmpty.classList.toggle('hidden', list.length > 0);
  els.historyList.innerHTML = '';

  list.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'history-item';

    const thumb = document.createElement('div');
    thumb.className = 'history-thumb';
    const img = document.createElement('img');
    img.src = item.thumbnail;
    img.alt = item.title || 'Thumbnail';
    img.onerror = () => {
      img.src = `https://img.youtube.com/vi/${item.videoId}/hqdefault.jpg`;
    };
    thumb.appendChild(img);

    const body = document.createElement('div');
    body.className = 'history-body';

    const title = document.createElement('h3');
    title.innerHTML = escapeHtml(item.title || '(No title available)');

    const meta = document.createElement('div');
    meta.className = 'history-meta';
    meta.textContent = formatDate(item.createdAt);

    const preview = document.createElement('p');
    preview.className = 'history-preview';
    preview.textContent = item.text || '(No text detected)';

    const actions = document.createElement('div');
    actions.className = 'history-actions';

    const viewBtn = document.createElement('button');
    viewBtn.className = 'btn btn-small btn-ghost';
    viewBtn.textContent = 'View';
    viewBtn.onclick = () => {
      showResult(item);
      switchTab('extract');
    };

    const copyBtn = document.createElement('button');
    copyBtn.className = 'btn btn-small btn-ghost';
    copyBtn.textContent = 'Copy';
    copyBtn.onclick = () => copyText(item.text);

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn btn-small btn-danger';
    deleteBtn.textContent = 'Delete';
    deleteBtn.onclick = () => {
      const updated = loadHistory().filter((h) => h.id !== item.id);
      saveHistory(updated);
      renderHistory();
      showToast('Deleted from history');
    };

    actions.append(viewBtn, copyBtn, deleteBtn);
    body.append(title, meta, preview, actions);
    card.append(thumb, body);
    els.historyList.appendChild(card);
  });
}

function updateHistoryBadge() {
  els.historyCount.textContent = loadHistory().length;
}

function puterReady() {
  return typeof window.puter !== 'undefined' && !!window.puter.ai;
}

function waitForPuter(timeout = 15000) {
  return new Promise((resolve, reject) => {
    if (puterReady()) return resolve(window.puter);
    const start = Date.now();
    const timer = setInterval(() => {
      if (puterReady()) {
        clearInterval(timer);
        resolve(window.puter);
      } else if (Date.now() - start > timeout) {
        clearInterval(timer);
        reject(new Error('Puter.js failed to initialize'));
      }
    }, 200);
  });
}

async function extractWithPuter(imageUrl) {
  const puter = await waitForPuter();
  const response = await puter.ai.chat(
    'Extract all the text visible in this image. Preserve line breaks between lines of text. If there is no readable text, respond with NO_TEXT. Return only the extracted text, nothing else.',
    {
      model: 'gpt-4o-mini',
      vision: { image: imageUrl },
    }
  );
  const content =
    (response && (response.message?.content || response.text || response.content)) || '';
  return extractCleanedText(content);
}

els.tabExtract.addEventListener('click', () => switchTab('extract'));
els.tabHistory.addEventListener('click', () => {
  renderHistory();
  switchTab('history');
});

els.extractForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const url = els.videoUrl.value.trim();
  if (!url) {
    els.formError.textContent = 'Please paste a YouTube link.';
    return;
  }
  extract(url);
});

els.resultCopy.addEventListener('click', () => copyText(els.resultText.textContent));

els.clearHistory.addEventListener('click', () => {
  if (loadHistory().length === 0) return;
  if (window.confirm('Clear all history entries?')) {
    saveHistory([]);
    renderHistory();
    showToast('History cleared');
  }
});

updateHistoryBadge();
