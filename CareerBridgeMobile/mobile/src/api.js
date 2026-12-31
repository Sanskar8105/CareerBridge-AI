import { API_URL } from "./config";

async function request(path, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}${path}`, { ...options, signal: controller.signal });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
    return body;
  } catch (e) {
    // fetch() rejects with a TypeError when the server cannot be reached at all.
    if (e.name === "AbortError" || e instanceof TypeError) {
      throw new Error(`Cannot reach the server at ${API_URL}. Start the backend and keep phone and computer on the same Wi-Fi.`);
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

const json = (body) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const health = () => request("/api/health", {}, 6000);
export const getCareers = () => request("/api/careers");
export const analyze = (profile, career) => request("/api/analyze", json({ profile, career }));

export const getQuiz = (skill, level, count = 5) =>
  request(`/api/quiz/${encodeURIComponent(skill)}?level=${level}&count=${count}&seed=${Date.now()}`);
export const gradeQuiz = (skill, claimed, answers) => request("/api/quiz/grade", json({ skill, claimed, answers }));
export const getDaily = (skill, level, day) =>
  request(`/api/daily?skill=${encodeURIComponent(skill)}&level=${level}&day=${day}`);

export const listDocuments = (email) => request(`/api/documents?email=${encodeURIComponent(email)}`);
export function uploadDocument({ email, skill, docType, file, link }) {
  const form = new FormData();
  form.append("email", email);
  form.append("skill", skill);
  form.append("docType", docType);
  if (file) form.append("file", { uri: file.uri, name: file.name || "document", type: file.mimeType || "application/octet-stream" });
  if (link) form.append("link", link);
  return request("/api/documents", { method: "POST", body: form }, 40000);
}

// ---------- AI (LLM API) and ML ----------
// LLM calls can take a while, so they get a longer timeout than the normal 15 s.
const LLM_MS = 75000;
export const getAIStatus = () => request("/api/ai/status", {}, 8000);
export const getMLModels = () => request("/api/ml/models", {}, 20000);
export const mlCareerMatch = (skills) => request("/api/ml/career-match", json({ skills }), 20000);
export const mlLearningRisk = (features) => request("/api/ml/learning-risk", json(features), 20000);
export const aiMentor = (context, messages) => request("/api/ai/mentor", json({ context, messages }), LLM_MS);
export const aiRoadmap = ({ career, skills, hoursPerDay, focus }) =>
  request("/api/ai/roadmap", json({ career, skills, hoursPerDay, focus }), LLM_MS);
export const aiResumeText = (text) => request("/api/ai/resume", json({ text }), LLM_MS);
export function aiResumeFile(file) {
  const form = new FormData();
  form.append("file", { uri: file.uri, name: file.name || "resume.pdf", type: "application/pdf" });
  return request("/api/ai/resume-file", { method: "POST", body: form }, LLM_MS);
}
