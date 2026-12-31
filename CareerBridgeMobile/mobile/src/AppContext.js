import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { analyze, getDaily } from "./api";
import { addDays, dateStr } from "./theme";
import { ensureNotificationPermission, scheduleReminders } from "./notifications";

const KEY = "careerbridge:v2";

const INITIAL = {
  onboarded: false,
  user: { name: "", email: "" },
  profile: { education: "", experience: "Beginner", hoursPerDay: 2, skills: {} }, // skills = what the user CLAIMS
  career: null,
  result: null,
  flow: [], // editable roadmap flowchart nodes
  tests: {}, // skill -> { claimed, verifiedLevel, score, total, at }
  daily: null, // { date, skill, content, done: { watch, practice, quiz }, quizScore }
  streak: { count: 0, best: 0, lastDone: null, history: {} },
  settings: { remindersOn: true, hour: 20, minute: 0 },
};

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

let nodeSeq = 0;
const newId = () => `n${Date.now().toString(36)}${(nodeSeq++).toString(36)}`;

export function buildFlow(result) {
  if (!result) return [];
  const nodes = result.roadmap.map((r) => ({
    id: newId(), type: "skill", skill: r.skill, title: `Learn ${r.skill}`,
    detail: r.title, weeks: r.weeks, resource: r.resource, note: "", done: false,
  }));
  nodes.push({
    id: newId(), type: "project", skill: null, title: "Build your capstone project",
    detail: result.suggestedProject, weeks: 2, resource: "", note: "", done: false,
  });
  return nodes;
}

// Level used for analysis: the verified level when a test backs the current claim, else the claimed level.
export function effectiveSkills(profile, tests) {
  const out = {};
  Object.entries(profile.skills || {}).forEach(([skill, claimed]) => {
    const t = tests[skill];
    out[skill] = t && t.claimed === claimed ? Math.min(claimed, t.verifiedLevel) : claimed;
  });
  return out;
}

export function AppProvider({ children }) {
  const [state, setState] = useState(INITIAL);
  const [ready, setReady] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const dailyLoading = useRef(null);
  const askedPermission = useRef(false);

  // ----- load / persist -----
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) {
          const saved = JSON.parse(raw);
          setState((s) => ({ ...s, ...saved, settings: { ...s.settings, ...(saved.settings || {}) }, streak: { ...s.streak, ...(saved.streak || {}) } }));
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [state, ready]);

  const patch = useCallback((p) => setState((s) => ({ ...s, ...(typeof p === "function" ? p(s) : p) })), []);

  // ----- derived values -----
  const today = dateStr();
  const yesterday = dateStr(addDays(new Date(), -1));
  const { streak } = state;
  const doneToday = streak.lastDone === today;
  const streakAlive = streak.lastDone === today || streak.lastDone === yesterday;
  const streakNow = streakAlive ? streak.count : 0;
  const streakBroken = !streakAlive && streak.count > 0; // had a streak, then missed a day

  const effective = useMemo(() => effectiveSkills(state.profile, state.tests), [state.profile, state.tests]);

  // Live readiness: effective levels, plus completed roadmap stages count as reaching the target.
  const readiness = useMemo(() => {
    const r = state.result;
    if (!r) return 0;
    const doneSkills = new Set(state.flow.filter((n) => n.done && n.skill).map((n) => n.skill));
    const all = [...r.strengths, ...r.skillGaps];
    const total = all.reduce((a, x) => a + x.targetLevel, 0) || 1;
    const got = all.reduce((a, x) => a + (doneSkills.has(x.skill) ? x.targetLevel : x.currentLevel), 0);
    return Math.round((got / total) * 1000) / 10;
  }, [state.result, state.flow]);

  // What the LLM mentor is told about the learner (sent with every chat request).
  const mentorContext = useMemo(() => {
    const r = state.result;
    return {
      name: (state.user.name || "").split(" ")[0],
      career: state.career || "",
      readiness: r ? readiness : undefined,
      gaps: r ? r.skillGaps.slice(0, 10).map((g) => ({ skill: g.skill, current: g.currentLevel, target: g.targetLevel })) : [],
      strengths: r ? r.strengths.slice(0, 10).map((x) => x.skill) : [],
      streak: streakNow,
    };
  }, [state.result, state.career, state.user.name, readiness, streakNow]);

  // ----- actions -----
  const setUser = (user) => patch({ user });
  const setProfile = (profile) => patch({ profile });
  const setCareer = (career) => patch({ career });
  const setOnboarded = () => patch({ onboarded: true });

  // rebuildFlow=true replaces the roadmap with a fresh AI plan; otherwise the user's edits are kept.
  const runAnalysis = useCallback(async ({ rebuildFlow = false } = {}) => {
    const s = stateRef.current;
    const skills = effectiveSkills(s.profile, s.tests);
    const result = await analyze({ ...s.profile, name: s.user.name, skills }, s.career);
    setState((p) => ({ ...p, result, flow: rebuildFlow || !p.flow.length ? buildFlow(result) : p.flow }));
    return result;
  }, []);

  const updateNode = (id, p) => patch((s) => ({ flow: s.flow.map((n) => (n.id === id ? { ...n, ...p } : n)) }));
  const toggleNode = (id) => patch((s) => ({ flow: s.flow.map((n) => (n.id === id ? { ...n, done: !n.done } : n)) }));
  const removeNode = (id) => patch((s) => ({ flow: s.flow.filter((n) => n.id !== id) }));
  // Returns the new node's id so the caller can open it in the editor.
  const addNode = (index, node) => {
    const id = newId();
    patch((s) => {
      const flow = [...s.flow];
      flow.splice(index, 0, { id, type: "custom", skill: null, title: "New step", detail: "", weeks: 1, resource: "", note: "", done: false, ...node });
      return { flow };
    });
    return id;
  };
  const moveNode = (id, dir) =>
    patch((s) => {
      const flow = [...s.flow];
      const i = flow.findIndex((n) => n.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= flow.length) return {};
      [flow[i], flow[j]] = [flow[j], flow[i]];
      return { flow };
    });
  const resetFlow = () => patch((s) => ({ flow: buildFlow(s.result) }));

  // Resume analyzer: add detected skills the user has not rated yet (never overwrites their own ratings).
  // These are claims, so they still need a skill test in the Verify tab.
  const mergeSkills = useCallback(async (incoming) => {
    const s = stateRef.current;
    const skills = { ...s.profile.skills };
    let added = 0;
    Object.entries(incoming || {}).forEach(([k, v]) => {
      if (!(Number(skills[k]) > 0)) { skills[k] = Math.max(1, Math.min(5, Math.round(Number(v) || 1))); added++; }
    });
    if (!added) return 0;
    const profile = { ...s.profile, skills };
    let result = s.result;
    if (s.career) {
      result = await analyze({ ...profile, name: s.user.name, skills: effectiveSkills(profile, s.tests) }, s.career);
    }
    setState((p) => ({ ...p, profile, result, flow: p.flow.length || !result ? p.flow : buildFlow(result) }));
    return added;
  }, []);

  // LLM roadmap: replaces the flowchart. "Reset to rule-based plan" on the Roadmap tab restores the old one.
  const applyAIRoadmap = (steps) =>
    patch({
      flow: steps.map((st) => ({
        id: newId(),
        type: st.kind === "skill" ? "skill" : st.kind === "project" ? "project" : "custom",
        skill: st.skill || null,
        title: st.title,
        detail: st.detail || "",
        weeks: st.weeks,
        resource: st.resource || "",
        note: "",
        done: false,
      })),
    });

  const saveTest = (skill, data) => patch((s) => ({ tests: { ...s.tests, [skill]: { ...data, at: Date.now() } } }));

  // ----- daily mission -----
  const pickDailySkill = (s) => {
    const dayNo = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
    const open = s.flow.filter((n) => n.type === "skill" && !n.done && n.skill).map((n) => n.skill);
    const pool = open.length ? open : s.result ? [...s.result.strengths, ...s.result.skillGaps].map((x) => x.skill) : [];
    return pool.length ? pool[dayNo % pool.length] : null;
  };

  const ensureDaily = useCallback(async (force = false) => {
    const s = stateRef.current;
    if (!s.result) return null;
    if (!force && s.daily && s.daily.date === dateStr() && s.daily.content) return s.daily;
    if (dailyLoading.current) return dailyLoading.current;
    const skill = pickDailySkill(s);
    if (!skill) return null;
    const date = dateStr();
    const level = effectiveSkills(s.profile, s.tests)[skill] ?? 1;
    dailyLoading.current = getDaily(skill, level, date)
      .then((content) => {
        const keep = stateRef.current.daily && stateRef.current.daily.date === date ? stateRef.current.daily : null;
        const daily = { date, skill, content, done: keep ? keep.done : { watch: false, practice: false, quiz: false }, quizScore: keep ? keep.quizScore : null };
        setState((p) => ({ ...p, daily }));
        return daily;
      })
      .finally(() => { dailyLoading.current = null; });
    return dailyLoading.current;
  }, []);

  const completeTask = useCallback((task, extra = {}) => {
    setState((p) => {
      if (!p.daily || p.daily.date !== dateStr()) return p;
      const done = { ...p.daily.done, [task]: true };
      const daily = { ...p.daily, done, ...extra };
      let streak = p.streak;
      if (done.watch && done.practice && done.quiz && streak.lastDone !== dateStr()) {
        const y = dateStr(addDays(new Date(), -1));
        const count = streak.lastDone === y ? streak.count + 1 : 1;
        streak = { count, best: Math.max(streak.best, count), lastDone: dateStr(), history: { ...streak.history, [dateStr()]: true } };
      }
      return { ...p, daily, streak };
    });
  }, []);

  // ----- reminders (Duolingo-style) -----
  useEffect(() => {
    if (!ready || !state.result) return;
    (async () => {
      if (state.settings.remindersOn && !askedPermission.current) {
        askedPermission.current = true;
        await ensureNotificationPermission();
      }
      await scheduleReminders({
        enabled: state.settings.remindersOn,
        hour: state.settings.hour,
        minute: state.settings.minute,
        name: state.user.name,
        streak: streakNow,
        doneToday,
      });
    })();
  }, [ready, !!state.result, state.settings, streak.lastDone, streak.count, state.user.name]);

  const setSettings = (p) => patch((s) => ({ settings: { ...s.settings, ...p } }));

  const logout = async () => {
    await AsyncStorage.removeItem(KEY).catch(() => {});
    setState({ ...INITIAL, onboarded: true });
  };

  const value = {
    ...state, ready, effective, readiness, today, doneToday, streakNow, streakBroken,
    setUser, setProfile, setCareer, setOnboarded, runAnalysis,
    updateNode, toggleNode, removeNode, addNode, moveNode, resetFlow,
    saveTest, ensureDaily, completeTask, setSettings, logout,
    mentorContext, mergeSkills, applyAIRoadmap,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
