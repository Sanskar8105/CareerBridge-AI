export const C = {
  bg: "#05060f",
  bg2: "#0b0d24",
  glass: "rgba(255,255,255,0.06)",
  glassStrong: "rgba(255,255,255,0.10)",
  border: "rgba(255,255,255,0.12)",
  text: "#f1f5ff",
  muted: "#8b93b8",
  cyan: "#22d3ee",
  violet: "#8b5cf6",
  pink: "#ec4899",
  green: "#34d399",
  amber: "#fbbf24",
  red: "#fb7185",
};

export const GRAD = {
  primary: ["#22d3ee", "#8b5cf6"],
  hot: ["#8b5cf6", "#ec4899"],
  good: ["#34d399", "#22d3ee"],
  warn: ["#fbbf24", "#fb7185"],
  dark: ["#11142e", "#0b0d24"],
};

// Local calendar date as YYYY-MM-DD (not UTC, so "today" matches the user's day).
export const dateStr = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
export const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
