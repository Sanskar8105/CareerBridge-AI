import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, Animated, Easing, ActivityIndicator, Alert } from "react-native";
import { Screen, Title, Sub, Glass, GlowButton, GhostButton, Badge, Ring, Counter, Burst, Reveal, Tap, success, tick, C, GRAD } from "../ui";
import Icon from "../components/Icon";
import { useApp } from "../AppContext";
import { getQuiz, gradeQuiz } from "../api";

const SECONDS = { verify: 30, daily: 45 };

export default function QuizScreen({ navigation, route }) {
  const { mode, skill: paramSkill, claimed: paramClaimed } = route.params;
  const { daily, saveTest, completeTask, runAnalysis, effective } = useApp();
  const skill = mode === "daily" ? daily?.skill : paramSkill;
  const claimed = mode === "daily" ? effective[skill] ?? 3 : paramClaimed;
  const secs = SECONDS[mode];

  const [phase, setPhase] = useState("loading"); // loading | quiz | grading | result | error
  const [error, setError] = useState("");
  const [qs, setQs] = useState([]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState(-1);
  const [res, setRes] = useState(null);
  const [burst, setBurst] = useState(0);
  const answers = useRef([]);
  const locked = useRef(false);
  const timer = useRef(null);
  const bar = useRef(new Animated.Value(1)).current;
  const alive = useRef(true);

  useEffect(() => () => { alive.current = false; clearTimeout(timer.current); bar.stopAnimation(); }, []);

  const load = useCallback(() => {
    setPhase("loading");
    setError("");
    answers.current = [];
    setIdx(0);
    setPicked(-1);
    const p = mode === "daily" ? Promise.resolve(daily?.content?.quiz || []) : getQuiz(skill, claimed, 5).then((r) => r.questions);
    p.then((q) => {
      if (!alive.current) return;
      if (!q.length) throw new Error("No questions available for this skill.");
      setQs(q);
      setPhase("quiz");
    }).catch((e) => alive.current && (setError(e.message), setPhase("error")));
  }, [skill, claimed, mode]);
  useEffect(load, []);

  const submit = useCallback((list) => {
    setPhase("grading");
    gradeQuiz(skill, claimed, list)
      .then(async (r) => {
        if (!alive.current) return;
        setRes(r);
        setPhase("result");
        if (mode === "verify") {
          saveTest(skill, { claimed, verifiedLevel: r.verifiedLevel, score: r.score, total: r.total });
          if (r.passed) { setBurst((b) => b + 1); success(); }
          setTimeout(() => runAnalysis().catch(() => {}), 400); // refresh readiness with the verified level
        } else if (r.score >= 2) {
          completeTask("quiz", { quizScore: `${r.score}/${r.total}` });
          setBurst((b) => b + 1);
          success();
        }
      })
      .catch((e) => alive.current && (setError(e.message), setPhase("error")));
  }, [skill, claimed, mode]);

  const advance = useCallback((choice) => {
    if (locked.current) return;
    locked.current = true;
    clearTimeout(timer.current);
    bar.stopAnimation();
    const q = qs[idx];
    answers.current = [...answers.current, { id: q.id, choice }];
    setPicked(choice);
    setTimeout(() => {
      if (!alive.current) return;
      locked.current = false;
      if (idx + 1 >= qs.length) submit(answers.current);
      else { setIdx(idx + 1); setPicked(-1); }
    }, 260);
  }, [qs, idx, submit]);

  // Start the countdown for each question; running out of time counts as unanswered.
  useEffect(() => {
    if (phase !== "quiz") return;
    bar.setValue(1);
    Animated.timing(bar, { toValue: 0, duration: secs * 1000, easing: Easing.linear, useNativeDriver: false }).start();
    timer.current = setTimeout(() => advance(-1), secs * 1000);
    return () => clearTimeout(timer.current);
  }, [phase, idx, qs]);

  const quit = () =>
    Alert.alert("Leave the quiz?", mode === "verify" ? "Your attempt will not count." : "You can restart any time today.", [
      { text: "Stay", style: "cancel" },
      { text: "Leave", style: "destructive", onPress: () => navigation.goBack() },
    ]);

  /* ----- states ----- */
  if (phase === "loading" || phase === "grading") {
    return (
      <Screen scroll={false} style={{ justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color={C.cyan} />
        <Text style={{ color: C.muted, marginTop: 14, fontWeight: "700" }}>{phase === "loading" ? "Preparing your questions…" : "Grading your answers…"}</Text>
      </Screen>
    );
  }
  if (phase === "error") {
    return (
      <Screen scroll={false} style={{ padding: 24, justifyContent: "center" }}>
        <Glass glow={C.red}>
          <Title style={{ fontSize: 24 }}>Something went wrong</Title>
          <Text style={{ color: C.red, lineHeight: 21, marginBottom: 6 }}>{error}</Text>
          <GlowButton title="Try again" icon="refresh" onPress={load} />
          <GhostButton title="Close" onPress={() => navigation.goBack()} />
        </Glass>
      </Screen>
    );
  }

  if (phase === "result" && res) {
    const pct = Math.round((res.score / res.total) * 100);
    const good = mode === "verify" ? res.passed : res.score >= 2;
    const col = good ? GRAD.good : GRAD.warn;
    return (
      <Screen>
        <Burst fire={burst} />
        <Reveal>
          <Title style={{ textAlign: "center", marginTop: 10 }}>{good ? "Nicely done!" : "Not quite yet"}</Title>
          <Sub style={{ textAlign: "center" }}>{skill} {mode === "verify" ? "skill test" : "daily quiz"}</Sub>
        </Reveal>
        <Reveal delay={120} style={{ alignItems: "center", marginVertical: 10 }}>
          <Ring value={pct} size={190} stroke={15} colors={col}>
            <Counter value={res.score} style={{ color: C.text, fontSize: 46, fontWeight: "900" }} />
            <Text style={{ color: C.muted, fontWeight: "800" }}>out of {res.total}</Text>
          </Ring>
        </Reveal>
        <Reveal delay={240}>
          {mode === "verify" ? (
            <Glass glow={good ? C.green : C.amber} style={{ alignItems: "center" }}>
              <Text style={{ color: C.muted, fontWeight: "800", letterSpacing: 1.2, fontSize: 12 }}>YOUR LEVEL</Text>
              <Text style={{ color: good ? C.green : C.amber, fontSize: 26, fontWeight: "900", marginTop: 4 }}>
                {res.claimed}/5 {res.verifiedLevel === res.claimed ? "verified ✔" : `→ ${res.verifiedLevel}/5`}
              </Text>
              <Text style={{ color: C.muted, textAlign: "center", marginTop: 6, lineHeight: 20 }}>
                {good ? "Your score supports the level you claimed." : "Your score didn't support the claimed level, so it was adjusted. Study the explanations below and retake the test later."}
              </Text>
            </Glass>
          ) : (
            <Glass glow={good ? C.green : C.amber} style={{ alignItems: "center" }}>
              <Text style={{ color: good ? C.green : C.amber, fontWeight: "900", fontSize: 18 }}>{good ? "Quiz task completed ✔" : "Score 2 or more to complete this task"}</Text>
            </Glass>
          )}
        </Reveal>

        <Text style={{ color: C.text, fontSize: 19, fontWeight: "800", marginVertical: 10 }}>Review</Text>
        {res.details.map((d, i) => {
          const q = qs.find((x) => x.id === d.id) || {};
          const mine = answers.current.find((a) => a.id === d.id)?.choice;
          return (
            <Glass key={d.id} style={{ padding: 14, marginBottom: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <Icon name={d.correct ? "check" : "x"} size={18} color={d.correct ? C.green : C.red} strokeWidth={3} />
                <Text style={{ color: C.muted, fontWeight: "800" }}>Question {i + 1}</Text>
              </View>
              <Text style={{ color: C.text, fontWeight: "700", lineHeight: 21 }}>{q.q}</Text>
              {!d.correct && <Text style={{ color: C.red, marginTop: 6 }}>Your answer: {mine >= 0 ? q.o?.[mine] : "(no answer)"}</Text>}
              <Text style={{ color: C.green, marginTop: 4 }}>Correct: {q.o?.[d.answer]}</Text>
              <Text style={{ color: C.muted, marginTop: 6, lineHeight: 19 }}>{d.explanation}</Text>
            </Glass>
          );
        })}
        {mode === "daily" && !good && <GlowButton title="Try again" icon="refresh" onPress={load} />}
        <GlowButton title="Done" colors={GRAD.primary} onPress={() => navigation.goBack()} />
      </Screen>
    );
  }

  /* ----- question view ----- */
  const q = qs[idx];
  return (
    <Screen scroll={false} style={{ padding: 20 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <Badge label={`${skill}  ·  ${idx + 1}/${qs.length}`} color={C.cyan} />
        <Tap onPress={quit} style={{ padding: 8 }}><Icon name="x" size={22} color={C.muted} /></Tap>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.08)", overflow: "hidden", marginBottom: 24 }}>
        <Animated.View style={{ height: 8, borderRadius: 4, backgroundColor: bar.interpolate({ inputRange: [0, 0.25, 1], outputRange: [C.red, C.amber, C.cyan] }), width: bar.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }} />
      </View>
      <Reveal key={idx} from={30}>
        <Text style={{ color: C.text, fontSize: 22, fontWeight: "800", lineHeight: 30, marginBottom: 22 }}>{q.q}</Text>
        {q.o.map((opt, i) => {
          const on = picked === i;
          return (
            <Tap key={i} onPress={() => advance(i)} disabled={picked !== -1}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, marginBottom: 12, borderRadius: 18, borderWidth: 1.5, borderColor: on ? C.cyan : C.border, backgroundColor: on ? "rgba(34,211,238,0.15)" : C.glass }}>
                <View style={{ width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.cyan : "rgba(255,255,255,0.08)" }}>
                  <Text style={{ color: on ? "#05060f" : C.muted, fontWeight: "900" }}>{"ABCD"[i]}</Text>
                </View>
                <Text style={{ color: C.text, fontSize: 16, flex: 1, lineHeight: 22 }}>{opt}</Text>
              </View>
            </Tap>
          );
        })}
      </Reveal>
      <Text style={{ color: C.muted, textAlign: "center", marginTop: 6, fontSize: 12 }}>{secs}s per question. Unanswered counts as wrong.</Text>
    </Screen>
  );
}
