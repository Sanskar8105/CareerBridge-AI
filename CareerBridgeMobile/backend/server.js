require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 5000;
const AI_URL = process.env.AI_URL || "http://192.168.0.100:5000";
const ADMIN_KEY = process.env.ADMIN_KEY || "";

const STORE_DIR = path.join(__dirname, "storage");
const FILES_DIR = path.join(STORE_DIR, "files");
const DOCS_DB = path.join(STORE_DIR, "documents.json");
fs.mkdirSync(FILES_DIR, { recursive: true });

app.use(cors());
app.use(express.json({ limit: "1mb" }));

async function callAI(p, options) {
  try {
    const res = await fetch(`${AI_URL}${p}`, options);
    const body = await res.json().catch(() => ({}));
    return { status: res.status, body };
  } catch (err) {
    return { status: 503, body: { error: `AI service unreachable at ${AI_URL}. Is it running on port 8000?` } };
  }
}
const errMsg = (b) => {
  const m = b.error || b.detail || "Request failed";
  return typeof m === "string" ? m : JSON.stringify(m);
};
const forward = (res, ai) =>
  ai.status === 200 ? res.json(ai.body) : res.status(ai.status).json({ error: errMsg(ai.body) });

const readDocs = () => {
  try { return JSON.parse(fs.readFileSync(DOCS_DB, "utf8")); } catch { return []; }
};
const writeDocs = (docs) => fs.writeFileSync(DOCS_DB, JSON.stringify(docs, null, 2));
const isEmail = (s) => typeof s === "string" && /^\S+@\S+\.\S+$/.test(s) && s.length < 120;
const publicDoc = (d) => ({
  id: d.id, skill: d.skill, docType: d.docType, kind: d.kind, link: d.link || null,
  fileName: d.fileName || null, status: d.status, note: d.note || "", createdAt: d.createdAt,
});

// Check the real file signature so a renamed .exe cannot pass as a PDF/image.
function sniff(buf) {
  if (buf.length > 4 && buf.slice(0, 4).toString() === "%PDF") return { ext: "pdf", mime: "application/pdf" };
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", mime: "image/png" };
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  return null;
}

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
const DOC_TYPES = ["Certificate", "Resume / CV", "Transcript", "Project / Portfolio"];

const adminOnly = (req, res, next) => {
  if (!ADMIN_KEY || req.get("x-admin-key") !== ADMIN_KEY) return res.status(401).json({ error: "Admin key required" });
  next();
};

// ---------- core ----------
app.get("/api/health", async (req, res) => {
  const ai = await callAI("/health");
  const up = ai.status === 200;
  res.json({ backend: "ok", ai: up ? "ok" : "down", ml: up && ai.body.ml === true, llm: up && ai.body.llm === true });
});

app.get("/api/careers", async (req, res) => forward(res, await callAI("/careers")));

app.post("/api/analyze", async (req, res) => {
  const { profile, career } = req.body || {};
  if (!career || typeof career !== "string") return res.status(400).json({ error: "career is required" });
  if (!profile || typeof profile.skills !== "object") return res.status(400).json({ error: "profile.skills is required" });
  forward(res, await callAI("/analyze", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile, career }),
  }));
});

// ---------- quizzes & daily tasks ----------
app.get("/api/quiz/:skill", async (req, res) => {
  const qs = new URLSearchParams({ level: req.query.level || "3", count: req.query.count || "5", seed: req.query.seed || crypto.randomUUID() });
  forward(res, await callAI(`/quiz/${encodeURIComponent(req.params.skill)}?${qs}`));
});

app.post("/api/quiz/grade", async (req, res) => {
  const { skill, claimed, answers } = req.body || {};
  if (!skill || !Array.isArray(answers) || !answers.length) return res.status(400).json({ error: "skill and answers are required" });
  forward(res, await callAI("/quiz/grade", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ skill, claimed, answers }),
  }));
});

app.get("/api/daily", async (req, res) => {
  if (!req.query.skill) return res.status(400).json({ error: "skill is required" });
  const qs = new URLSearchParams({ skill: String(req.query.skill), level: req.query.level || "1", day: req.query.day || "" });
  forward(res, await callAI(`/daily?${qs}`));
});

// ---------- AI (LLM API) & ML ----------
// Small in-memory limiter so a leaked/open server cannot burn the LLM API quota: 40 AI calls / 10 min / IP.
const aiHits = new Map();
function aiLimiter(req, res, next) {
  const now = Date.now();
  const arr = (aiHits.get(req.ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (arr.length >= 40) return res.status(429).json({ error: "Too many AI requests. Wait a few minutes and try again." });
  arr.push(now);
  aiHits.set(req.ip, arr);
  next();
}
const postJSON = (p, body) => callAI(p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

app.get("/api/ai/status", async (req, res) => forward(res, await callAI("/ai/status")));
app.get("/api/ml/models", async (req, res) => forward(res, await callAI("/ml/models")));

app.post("/api/ml/career-match", async (req, res) => {
  const { skills } = req.body || {};
  if (!skills || typeof skills !== "object") return res.status(400).json({ error: "skills is required" });
  forward(res, await postJSON("/ml/career-match", { skills }));
});

app.post("/api/ml/learning-risk", async (req, res) => {
  const b = req.body || {};
  const keys = ["streak_now", "missed_last_7", "days_since_last", "completion_rate_14d", "avg_quiz_score", "hours_per_day"];
  const body = {};
  for (const k of keys) {
    const v = Number(b[k]);
    if (!Number.isFinite(v)) return res.status(400).json({ error: `${k} must be a number` });
    body[k] = v;
  }
  forward(res, await postJSON("/ml/learning-risk", body));
});

app.post("/api/ai/mentor", aiLimiter, async (req, res) => {
  const { context, messages } = req.body || {};
  if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ error: "messages is required" });
  forward(res, await postJSON("/ai/mentor", { context: context || {}, messages }));
});

app.post("/api/ai/roadmap", aiLimiter, async (req, res) => {
  const { career, skills, hoursPerDay, focus } = req.body || {};
  if (!career || typeof career !== "string") return res.status(400).json({ error: "career is required" });
  if (!skills || typeof skills !== "object") return res.status(400).json({ error: "skills is required" });
  forward(res, await postJSON("/ai/roadmap", { career, skills, hoursPerDay: Number(hoursPerDay) || 2, focus: String(focus || "").slice(0, 200) }));
});

app.post("/api/ai/resume", aiLimiter, async (req, res) => {
  const text = req.body && req.body.text;
  if (typeof text !== "string" || text.trim().length < 40) return res.status(400).json({ error: "Paste at least a few lines of resume text." });
  forward(res, await postJSON("/ai/resume", { text: text.slice(0, 30000) }));
});

// PDF resume: received here, forwarded to the AI service which extracts the text. Nothing is stored.
app.post("/api/ai/resume-file", aiLimiter, (req, res) => {
  upload.single("file")(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.code === "LIMIT_FILE_SIZE" ? "File too large (max 5 MB)" : err.message });
    if (!req.file) return res.status(400).json({ error: "Attach a PDF file" });
    const type = sniff(req.file.buffer);
    if (!type || type.ext !== "pdf") return res.status(400).json({ error: "Only real PDF resumes are supported. Paste the text instead." });
    const form = new FormData();
    form.append("file", new Blob([req.file.buffer], { type: "application/pdf" }), "resume.pdf");
    forward(res, await callAI("/ai/resume-file", { method: "POST", body: form }));
  });
});

// ---------- documents ----------
app.get("/api/documents", (req, res) => {
  const email = String(req.query.email || "").toLowerCase();
  if (!isEmail(email)) return res.status(400).json({ error: "valid email is required" });
  res.json(readDocs().filter((d) => d.email === email).map(publicDoc));
});

app.post("/api/documents", (req, res) => {
  upload.single("file")(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.code === "LIMIT_FILE_SIZE" ? "File too large (max 5 MB)" : err.message });
    const { email, skill, docType, link } = req.body || {};
    if (!isEmail(email)) return res.status(400).json({ error: "valid email is required" });
    if (!skill) return res.status(400).json({ error: "skill is required" });
    if (!DOC_TYPES.includes(docType)) return res.status(400).json({ error: `docType must be one of: ${DOC_TYPES.join(", ")}` });

    const doc = {
      id: crypto.randomUUID(), email: email.toLowerCase(), skill: String(skill), docType,
      status: "pending", note: "", createdAt: new Date().toISOString(),
    };

    if (req.file) {
      const type = sniff(req.file.buffer);
      if (!type) return res.status(400).json({ error: "Only real PDF, PNG or JPG files are accepted" });
      const stored = `${doc.id}.${type.ext}`;
      fs.writeFileSync(path.join(FILES_DIR, stored), req.file.buffer);
      Object.assign(doc, { kind: "file", fileName: path.basename(req.file.originalname || stored).slice(0, 80), stored, mime: type.mime });
    } else if (link) {
      let url;
      try { url = new URL(String(link)); } catch { return res.status(400).json({ error: "Link is not a valid URL" }); }
      if (!["http:", "https:"].includes(url.protocol)) return res.status(400).json({ error: "Link must start with http(s)://" });
      Object.assign(doc, { kind: "link", link: url.toString() });
    } else {
      return res.status(400).json({ error: "Attach a file or provide a link" });
    }

    const docs = readDocs();
    docs.push(doc);
    writeDocs(docs);
    res.status(201).json(publicDoc(doc));
  });
});

// Reviewer endpoints (protect with ADMIN_KEY). A person has to look at the document: software cannot prove authenticity.
app.get("/api/admin/documents", adminOnly, (req, res) => {
  res.json(readDocs().map((d) => ({ ...publicDoc(d), email: d.email, file: d.stored || null })));
});
app.get("/api/admin/documents/:id/file", adminOnly, (req, res) => {
  const d = readDocs().find((x) => x.id === req.params.id);
  if (!d || !d.stored) return res.status(404).json({ error: "File not found" });
  res.type(d.mime).sendFile(path.join(FILES_DIR, d.stored));
});
app.post("/api/admin/documents/:id/review", adminOnly, (req, res) => {
  const { status, note } = req.body || {};
  if (!["approved", "rejected"].includes(status)) return res.status(400).json({ error: "status must be approved or rejected" });
  const docs = readDocs();
  const d = docs.find((x) => x.id === req.params.id);
  if (!d) return res.status(404).json({ error: "Document not found" });
  d.status = status;
  d.note = String(note || "").slice(0, 200);
  writeDocs(docs);
  res.json(publicDoc(d));
});

app.use((req, res) => res.status(404).json({ error: "Not found" }));

if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => console.log(`Backend listening on port ${PORT}, AI at ${AI_URL}`));
}
module.exports = app;
