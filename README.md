# YouTube Thumbnail OCR

A small web tool that takes a YouTube link and:

- Shows a preview of the video thumbnail
- Fetches the video title
- Extracts text from the thumbnail using a vision model via the
  [OpenRouter](https://openrouter.ai) API
- Falls back to a second OpenRouter key (via the `@openrouter/sdk`) if the
  primary key hits its limit (402/429 or any vision API error), so extraction
  keeps working
- Keeps a history of past extractions with the ability to view, copy, and delete them

## Project structure

- `backend/` - Express API server (port 3001) for local development. The core
  extraction logic lives in the shared module `frontend/api/_lib/extract.js`
  (video ID parsing, YouTube oEmbed title, thumbnail resolution, and the vision
  model call via OpenRouter).
- `frontend/` - Vite app (port 5173): input, thumbnail preview, extracted text,
  and a history tab backed by browser localStorage.
- `frontend/api/extract.js` - Serverless function used by Vercel/Netlify
  deployments. It reuses the same shared extraction logic.
- `frontend/vercel.json` / `frontend/netlify.toml` - Platform configs.
- `start.sh` - Starts both local services. The Vite dev server proxies `/api` to
  the backend, so a single exposed port is enough.

The vision model (default `amazon/nova-2-lite-v1`) is called with the primary
OpenRouter key (`OPENROUTER_API_KEY`). If that call fails (e.g. `402`
insufficient credits or `429` rate limit), the backend automatically retries
using a second key (`OPENROUTER_API_KEY_2`) via the `@openrouter/sdk`, and the
result shows a "via fallback key" badge.

## Run

```bash
chmod +x start.sh
./start.sh
```

Before running locally, copy `backend/.env.example` to `backend/.env` and fill in
your `OPENROUTER_API_KEY`. The backend reads it automatically
(`node --env-file-if-exists=.env`).

Frontend: http://localhost:5173
Backend API: http://localhost:3001

## API

`POST /api/extract` with `{ "url": "<youtube link>" }` returns:

```json
{
  "videoId": "dQw4w9WgXcQ",
  "title": "Rick Astley - Never Gonna Give You Up",
  "thumbnail": "https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg",
  "text": "text detected in the thumbnail"
}
```

## Deploy to Vercel

1. Push this repo to GitHub (or GitLab/Bitbucket).
2. Go to https://vercel.com/new and import the repository.
3. In the project settings set **Root Directory** to `frontend`
   (the Vite app + `api/` function live there).
4. Add the required environment variables:
   - `OPENROUTER_API_KEY` - your OpenRouter key (required)
   - `OPENROUTER_API_KEY_2` - a second OpenRouter key used as fallback
     (optional, needed for the automatic fallback to work)
   - `VISION_MODEL` - defaults to `amazon/nova-2-lite-v1`
5. Deploy. The static site is served at your Vercel URL and the API is served
   at `/api/extract`. The function timeout is set to 30s via `vercel.json`.

## Deploy to Netlify

1. Push this repo to GitHub and import it at https://app.netlify.com/start.
2. Set **Root directory** to `frontend`.
3. Netlify reads `netlify.toml`: build `npm run build`, publish `dist`,
   serverless function from `api/extract.js`, and a redirect maps
   `/api/extract` to the function so the frontend works unchanged.
4. Add the required environment variables:
   - `OPENROUTER_API_KEY` - your OpenRouter key (required)
   - `OPENROUTER_API_KEY_2` - a second OpenRouter key used as fallback
     (optional, needed for the automatic fallback to work)
   - `VISION_MODEL` - defaults to `amazon/nova-2-lite-v1`
