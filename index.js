import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import multer from "multer";
import pdfParse from "pdf-parse";
import OpenAI from "openai";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const valid = file.mimetype === "application/pdf" || file.originalname.toLowerCase().endsWith(".pdf");
    cb(valid ? null : new Error("Only PDF files are accepted."), valid);
  }
});
const aiLimiter = rateLimit({ windowMs: 60 * 1000, limit: 12, standardHeaders: "draft-7", legacyHeaders: false });
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || true }));
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "../public")));

function getAI() {
  if (!process.env.OPENAI_API_KEY) throw new Error("AI is not configured. Add OPENAI_API_KEY to your server environment.");
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}
app.get("/api/health", (_req, res) => res.json({ ok: true, service: "MEDSTUDY API" }));

app.post("/api/pdf/extract", upload.single("pdf"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Choose a PDF file." });
    const parsed = await pdfParse(req.file.buffer);
    const text = (parsed.text || "").trim();
    if (!text) return res.status(422).json({ error: "No selectable text was found. This may be a scanned PDF; OCR is not included in this version." });
    return res.json({ text: text.slice(0, 100000), pages: parsed.numpages });
  } catch (err) {
    return res.status(400).json({ error: "Could not read this PDF. " + err.message });
  }
});

app.post("/api/ai/tutor", aiLimiter, async (req, res) => {
  try {
    const question = String(req.body?.question || "").trim();
    const context = String(req.body?.context || "").slice(0, 18000);
    if (!question) return res.status(400).json({ error: "Enter a question." });
    const ai = getAI();
    const response = await ai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.35,
      messages: [
        { role: "system", content: "You are MEDSTUDY, a careful university-level science tutor supporting a first-year medical student. Explain concepts clearly, show reasoning and define technical terms. Use the supplied notes as context when relevant, but identify uncertainty or errors in notes rather than repeating them. Do not claim that generated content is an official university answer." },
        { role: "user", content: `Study material (may be empty):\n${context}\n\nStudent question:\n${question}` }
      ]
    });
    res.json({ answer: response.choices[0]?.message?.content || "No answer was returned." });
  } catch (err) {
    res.status(500).json({ error: err.message || "AI tutor failed." });
  }
});

app.post("/api/ai/generate-questions", aiLimiter, async (req, res) => {
  try {
    const text = String(req.body?.text || "").slice(0, 22000);
    const course = String(req.body?.course || "General").slice(0, 50);
    const topic = String(req.body?.topic || "Mixed topics").slice(0, 120);
    const count = Math.max(1, Math.min(50, Number(req.body?.count) || 10));
    if (text.length < 80) return res.status(400).json({ error: "Upload a PDF with readable text first." });
    const ai = getAI();
    const response = await ai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.25,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Create rigorous but fair first-year university multiple-choice questions using only the supplied study material. Return valid JSON with a single property questions, an array. Each item must have question (string), options (exactly four strings), answerIndex (integer 0-3), and explanation (string). Avoid duplicate questions, trick wording and unsupported facts. Mix conceptual and application questions where the source supports them." },
        { role: "user", content: `Course: ${course}\nTopic: ${topic}\nRequested number: ${count}\n\nMaterial:\n${text}` }
      ]
    });
    const raw = response.choices[0]?.message?.content || "{}";
    const parsed = JSON.parse(raw);
    const questions = Array.isArray(parsed.questions) ? parsed.questions.filter(q =>
      typeof q.question === "string" && Array.isArray(q.options) && q.options.length === 4 &&
      Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex <= 3 &&
      typeof q.explanation === "string"
    ).slice(0, count) : [];
    if (!questions.length) return res.status(502).json({ error: "The AI did not return valid questions. Try again." });
    res.json({ questions });
  } catch (err) {
    res.status(500).json({ error: err.message || "Question generation failed." });
  }
});

app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message || "Request could not be processed." });
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "../public/index.html")));
app.listen(PORT, () => console.log(`MEDSTUDY running at http://localhost:${PORT}`));
