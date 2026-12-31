// Turns the app's streak/quiz data into the 6 features the learning-risk ML model was trained on.
// The definitions mirror ai-service/ml.py (simulate_learners): we look at the 14 days BEFORE today and predict
// whether the learner stays active over the next 7 days (today included).
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function learnerFeatures({ history = {}, tests = {}, hoursPerDay = 2, now = new Date() }) {
  // obs[0] = 14 days ago ... obs[13] = yesterday
  const obs = [];
  for (let back = 14; back >= 1; back--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
    obs.push(history[ymd(d)] ? 1 : 0);
  }
  let streak = 0;
  for (let i = obs.length - 1; i >= 0 && obs[i]; i--) streak++;
  const last7 = obs.slice(-7).reduce((a, b) => a + b, 0);
  const idx = [...obs].reverse().findIndex((x) => x === 1);
  const scores = Object.values(tests).filter((t) => t && t.total > 0).map((t) => t.score / t.total);
  return {
    streak_now: streak,
    missed_last_7: 7 - last7,
    days_since_last: idx === -1 ? 14 : idx + 1,
    completion_rate_14d: Math.round((obs.reduce((a, b) => a + b, 0) / 14) * 1000) / 1000,
    avg_quiz_score: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 1000) / 1000 : 0.6,
    hours_per_day: Math.max(0.5, Math.min(8, Number(hoursPerDay) || 2)),
  };
}

// The model needs some behaviour to look at: at least one completed daily mission ever.
export const hasEnoughHistory = (history = {}) => Object.keys(history).length > 0;
