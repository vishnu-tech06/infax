# Deploying Infax AI & Connecting Google Search Console

## 1. Deploy the Backend (`D:\infax\backend`) — Render or Railway

1. Push the project to a **GitHub** repository (ensure `backend/.env` is NOT pushed — `.gitignore` already excludes it).
2. Create a new **Web Service** on [Render](https://render.com) or [Railway](https://railway.app) pointing to the `backend/` root directory.
3. **Python Runtime & Build Command:**
   - Python version: `3.12`
   - Build command: `pip install -r requirements.txt`
   - Start command: `gunicorn --bind 0.0.0.0:$PORT --workers 1 --threads 8 --timeout 120 wsgi:app` (already defined in `backend/Procfile` & `backend/wsgi.py`)
   > Use `--workers 1 --threads 8` so SQLite and ChromaDB (`PersistentClient`) do not suffer multi-process file lock conflicts.
4. **Attach a Persistent Disk (Recommended):**
   - Mount a disk (e.g. `/var/data`) and set:
     - `CHROMA_DB_PATH=/var/data/chroma_db`
     - `UPLOAD_FOLDER=/var/data/uploads`
     - `DATABASE_URL=sqlite:////var/data/rag_chatbot.db`
5. **Environment Variables on the Backend Host:**
   - `GEMINI_API_KEY=<your_gemini_api_key>` *(or leave empty if users enter their key via the Infax AI Gate UI)*
   - `GEMINI_MODEL=gemini-3.5-flash-lite`
   - `EMBEDDING_MODEL=gemini-embedding-001`
   - `CORS_ORIGINS=https://your-frontend-domain.vercel.app` *(update with your exact frontend URL)*
6. Verify deployment by opening `https://<your-backend-url>/api/health`.

---

## 2. Deploy the Frontend (`D:\infax\frontend`) — Vercel or Netlify

1. Before deploying, replace `https://your-domain.com` with your real frontend URL in:
   - `frontend/public/robots.txt`
   - `frontend/public/sitemap.xml`
   - `frontend/index.html` (`<link rel="canonical">` and `og:url`)
2. Create a new project on [Vercel](https://vercel.com) or [Netlify](https://netlify.com) with Root Directory set to `frontend`:
   - Build command: `npm run build`
   - Output directory: `dist`
   - SPA routing is already configured via `frontend/vercel.json` (Vercel) and `frontend/public/_redirects` (Netlify/Cloudflare Pages).
3. Add Environment Variable on the frontend host:
   - `VITE_API_BASE_URL=https://<your-backend-url>`
4. Deploy and copy your live frontend URL (e.g. `https://infax-ai.vercel.app`), then add it to `CORS_ORIGINS` on your backend!

---

## 3. Connect & Verify in Google Search Console

1. Open [Google Search Console](https://search.google.com/search-console/) and click **Add property**.
2. Choose **URL prefix** and enter your live URL (e.g. `https://infax-ai.vercel.app/`) — or **Domain** if you own a custom domain.
3. **Verify Ownership (pick one method):**
   - **Option A — HTML Meta Tag (Recommended):**
     1. Copy the `<meta name="google-site-verification" content="..." />` tag provided by Google.
     2. Uncomment and paste your token in `frontend/index.html` line 18.
     3. Redeploy frontend, then click **Verify** in Google Search Console.
   - **Option B — HTML Verification File:**
     1. Download Google's `googleXXXXXXXX.html` file.
     2. Place it inside `frontend/public/googleXXXXXXXX.html`.
     3. Redeploy frontend, then click **Verify**.
4. **Submit Your Sitemap:**
   - In Google Search Console → **Sitemaps**, enter `sitemap.xml` and click **Submit**.
   - Verify `https://<your-domain>/robots.txt` and `https://<your-domain>/sitemap.xml` are publicly reachable (`200 OK`).
5. **Request Indexing:**
   - Open **URL Inspection**, paste your homepage URL, and click **Request Indexing**.
