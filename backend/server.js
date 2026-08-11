import express from 'express';
import cors from 'cors';
import { handleExtract } from '../frontend/api/_lib/extract.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.post('/api/extract', async (req, res) => {
  const result = await handleExtract((req.body || {}).url);
  if (result.error) {
    return res.status(400).json(result);
  }
  res.json(result);
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
});
