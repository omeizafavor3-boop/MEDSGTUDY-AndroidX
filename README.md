# MEDSTUDY – CUSTECH Medical Suite

An Android-first, responsive study web app for CUSTECH medical students.

## Included in this version

- 100L course dashboard: MTH131, PHY131, BIO131, CHM131, CSC131 and GST131.
- Course/topic navigation and editable personal notes.
- Practice mode and timed CBT exam mode.
- Select question count (10, 20, 30, 50 or 100) and choose a course/topic.
- Shuffled question order and answer options.
- Explanations shown after each practice answer and in the exam review.
- Results and progress saved in the browser using localStorage.
- Practical laboratory section.
- PDF upload and text extraction on the server.
- AI PDF question generation and AI tutor endpoints.
- Installable PWA shell (manifest + service worker).

## Requirements

- Node.js 18 or newer.
- An OpenAI API key for AI Tutor and AI question generation. The rest of the study app works without it.
- Internet access on first load for the Google font and PDF.js CDN.

## Run locally

1. Download and extract this project.
2. Open the project folder in a terminal.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Create `.env` from `.env.example` and add your API key:

   ```bash
   cp .env.example .env
   ```

   On Windows, create the file manually if `cp` is unavailable.

5. Start the server:

   ```bash
   npm start
   ```

6. Open `http://localhost:3000` in your browser.

## Deploy

Deploy the project to a Node.js host that supports persistent environment variables (for example Render, Railway or a VPS). Set `OPENAI_API_KEY`, `OPENAI_MODEL` and `NODE_ENV=production` in the host dashboard. The start command is `npm start`.

For a production deployment, use HTTPS. Do not commit `.env` or share your API key.

## Android installation

Open the deployed HTTPS URL in Chrome on Android, open the browser menu, then choose **Install app** or **Add to Home screen**. The PWA service worker caches the app shell. AI endpoints still require an internet connection.

## Important academic note

The included question bank is a starter bank for demonstrating the app. It is not an official CUSTECH question bank and does not replace course manuals, lecturers' notes or prescribed textbooks. Verify course outlines and answers against your current teaching materials.

## Main folders

- `public/` – frontend HTML, CSS, JavaScript, icons and PWA files.
- `server/` – Express API, PDF extraction and AI endpoints.
- `.env.example` – required server environment variable template.

## API routes

- `GET /api/health` – server status.
- `POST /api/ai/tutor` – accepts `{ question, context }`.
- `POST /api/ai/generate-questions` – accepts `{ text, course, topic, count }`.
- `POST /api/pdf/extract` – multipart upload using the field name `pdf`.

The server limits uploaded PDFs to 12 MB and validates the PDF MIME type/extension. Never expose your API key in frontend code.
