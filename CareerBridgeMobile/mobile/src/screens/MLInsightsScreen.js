import React, { useCallback, useState } from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Screen, Sub, H2, Label, Glass, GhostButton, Badge, Bar, Ring, Counter, Reveal, C, GRAD } from "../ui";
import { BackBar, TechBadge, ErrorCard } from "../components/AIBits";
import { useApp } from "../AppContext";
import { getMLModels, mlCareerMatch, mlLearningRisk } from "../api";
import { learnerFeatures, hasEnoughHistory } from "../mlFeatures";

const RISK_COLORS = { Low: GRAD.good, Medium: GRAD.primary, High: GRAD.warn };
const RISK_HEX = { Low: C.green, Medium: C.cyan, High: C.red };
const RISK_ADVICE = {
  Low: "You are on a healthy rhythm. Keep the daily mission going.",
  Medium: "Your consistency is wobbling. Protect a fixed time for the daily mission this week.",
  High: "You are likely to drop off soon. Do just one small task today to restart the streak.",
};

export default function MLInsightsScreen({ navigation }) {
  const { effective, streak, tests, profile } = useApp();
  const [match, setMatch] = useState(null);
  const [matchErr, setMatchErr] = useState("");
  const [risk, setRisk] = useState(null);
  const [riskErr, setRiskErr] = useState("");
  const [feat, setFeat] = useState(null);
  const [cards, setCards] = useState([]);
  const [cardsErr, setCardsErr] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    const features = learnerFeatures({ history: streak.history, tests, hoursPerDay: profile.hoursPerDay });
    setFeat(features);
    const jobs = [
      mlCareerMatch(effective).then((r) => { setMatch(r); setMatchErr(""); }).catch((e) => setMatchErr(e.message)),
      hasEnoughHistory(streak.history)
        ? mlLearningRisk(features).then((r) => { setRisk(r); setRiskErr(""); }).catch((e) => setRiskErr(e.message))
        : (setRisk(null), Promise.resolve()),
      getMLModels().then((c) => { setCards(c); setCardsErr(""); }).catch((e) => setCardsErr(e.message)),
    ];
    Promise.all(jobs).finally(() => setLoading(false));
  }, [effective, streak.history, tests, profile.hoursPerDay]);
  useFocusEffect(load);

  const askAboutMatch = () =>
    navigation.navigate("AIMentor", {
      prompt: `My ML career model predicts ${match.best} (${match.predictions[0].probability}%), while my rule-based match ranks ${match.ruleBased[0].career} first. In simple words, why might they agree or differ, and what should I do next?`,
      context: { mlTopCareer: match.best },
    });
  const askAboutRisk = () =>
    navigation.navigate("AIMentor", {
      prompt: `My learning-risk model says there is a ${risk.probability}% chance I become inactive soon (${risk.level} risk). Main factors: ${risk.factors.map((f) => `${f.label} ${f.direction}`).join(", ")}. Give me a short recovery plan for this week.`,
      context: { riskPercent: risk.probability },
    });

  const noHistory = !hasEnoughHistory(streak.history);

  return (
    <Screen>
      <BackBar title="ML Insights" onBack={() => navigation.goBack()} />
      <Sub>These numbers come from trained scikit-learn models running on the AI service, not from the LLM. They refresh every time you open this screen, so they change as your skills and streak change.</Sub>
      {loading && <ActivityIndicator color={C.green} style={{ marginBottom: 14 }} />}

      {/* ---------------- 1. career recommender ---------------- */}
      <Reveal>
        <H2>Career match</H2>
        <TechBadge kind="ML" text="RandomForest" />
        <View style={{ height: 10 }} />
        {!!matchErr && <ErrorCard message={matchErr} onRetry={load} />}
        {match && match.warning && <Glass glow={C.amber}><Text style={{ color: C.amber, lineHeight: 20 }}>{match.warning}</Text></Glass>}
        {match && !match.warning && (
          <>
            <Glass glow={C.green}>
              <Label style={{ marginTop: 0 }}>ML prediction (probability)</Label>
              {match.predictions.map((p, i) => (
                <View key={p.career} style={{ marginBottom: i < match.predictions.length - 1 ? 12 : 0 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
                    <Text style={{ color: C.text, fontWeight: i === 0 ? "800" : "600" }}>{p.career}</Text>
                    <Text style={{ color: C.green, fontWeight: "800" }}>{p.probability}%</Text>
                  </View>
                  <Bar value={p.probability} colors={GRAD.good} />
                </View>
              ))}
              <Label style={{ marginTop: 18 }}>Rule-based match (formula)</Label>
              {match.ruleBased.map((p) => (
                <View key={p.career} style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                  <Text style={{ color: C.muted }}>{p.career}</Text>
                  <Text style={{ color: C.muted, fontWeight: "700" }}>{p.match}%</Text>
                </View>
              ))}
              <View style={{ marginTop: 12 }}>
                <Badge label={match.agree ? "ML and formula agree" : "ML and formula differ"} color={match.agree ? C.green : C.amber} icon={match.agree ? "check" : "refresh"} />
              </View>
            </Glass>

            <Label>Why the model chose {match.best}</Label>
            <Glass>
              <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19, marginBottom: 10 }}>
                Points of probability lost if that skill were set to zero (occlusion test). Bigger means the model leaned on it more.
              </Text>
              {match.drivers.map((d, i) => (
                <View key={d.skill} style={{ marginBottom: i < match.drivers.length - 1 ? 10 : 0 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 5 }}>
                    <Text style={{ color: C.text, fontWeight: "700" }}>{d.skill} <Text style={{ color: C.muted }}>({d.level}/5)</Text></Text>
                    <Text style={{ color: d.influence >= 0 ? C.green : C.red, fontWeight: "800" }}>{d.influence > 0 ? "+" : ""}{d.influence}</Text>
                  </View>
                  <Bar value={Math.min(100, Math.abs(d.influence) * 2)} colors={d.influence >= 0 ? GRAD.good : GRAD.warn} height={6} />
                </View>
              ))}
            </Glass>
            <GhostButton title="Explain this with the AI Mentor" icon="chat" color={C.violet} onPress={askAboutMatch} />
          </>
        )}
      </Reveal>

      {/* ---------------- 2. learning-risk ---------------- */}
      <Reveal delay={120}>
        <H2 style={{ marginTop: 22 }}>Learning risk</H2>
        <TechBadge kind="ML" text="LogisticRegression" />
        <View style={{ height: 10 }} />
        {!!riskErr && <ErrorCard message={riskErr} onRetry={load} />}
        {noHistory && (
          <Glass>
            <Text style={{ color: C.muted, lineHeight: 21 }}>
              The model predicts whether you will stay active from your daily-mission history. Complete one daily mission and come back to see your prediction.
            </Text>
          </Glass>
        )}
        {risk && (
          <>
            <Glass glow={RISK_HEX[risk.level]} style={{ alignItems: "center", paddingVertical: 22 }}>
              <Ring value={risk.probability} colors={RISK_COLORS[risk.level]} size={150} stroke={13}>
                <Counter value={risk.probability} decimals={0} suffix="%" style={{ color: C.text, fontSize: 32, fontWeight: "900" }} />
                <Text style={{ color: C.muted, fontWeight: "700", fontSize: 12 }}>chance of dropping off</Text>
              </Ring>
              <View style={{ marginTop: 14 }}><Badge label={`${risk.level.toUpperCase()} RISK`} color={RISK_HEX[risk.level]} /></View>
              <Text style={{ color: C.muted, textAlign: "center", lineHeight: 20, marginTop: 10 }}>{RISK_ADVICE[risk.level]}</Text>
            </Glass>

            <Label>What moved the prediction</Label>
            <Glass>
              {risk.factors.map((f, i) => (
                <View key={f.feature} style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: i < risk.factors.length - 1 ? 8 : 0 }}>
                  <Text style={{ color: C.text, flex: 1 }}>{f.label}: <Text style={{ color: C.muted }}>{f.value}</Text></Text>
                  <Text style={{ color: f.effect > 0 ? C.red : C.green, fontWeight: "800" }}>{f.effect > 0 ? "▲ raises" : "▼ lowers"}</Text>
                </View>
              ))}
              {feat && (
                <Text style={{ color: C.muted, fontSize: 12, marginTop: 10, lineHeight: 18 }}>
                  Inputs (last 14 days): streak {feat.streak_now}, missed {feat.missed_last_7}/7, {feat.days_since_last} day(s) since last mission, completion {Math.round(feat.completion_rate_14d * 100)}%, quiz average {Math.round(feat.avg_quiz_score * 100)}%.
                </Text>
              )}
            </Glass>
            <GhostButton title="Get a recovery plan from the AI Mentor" icon="chat" color={C.violet} onPress={askAboutRisk} />
          </>
        )}
      </Reveal>

      {/* ---------------- 3. model cards ---------------- */}
      <Reveal delay={200}>
        <H2 style={{ marginTop: 22 }}>Model cards</H2>
        <Sub>What each model is, what it was trained on and how well it scored.</Sub>
        {!!cardsErr && <ErrorCard message={cardsErr} onRetry={load} />}
        {cards.map((c) => (
          <Glass key={c.id}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <Text style={{ color: C.text, fontWeight: "800", fontSize: 16, flex: 1 }}>{c.name}</Text>
              <Badge label={c.dataSource.toUpperCase()} color={c.dataSource === "synthetic" ? C.amber : C.green} />
            </View>
            <Text style={{ color: C.cyan, fontWeight: "700", fontSize: 13 }}>{c.algorithm}</Text>
            <Text style={{ color: C.muted, marginTop: 6, lineHeight: 19 }}>{c.task}</Text>
            <Text style={{ color: C.muted, marginTop: 6, fontSize: 12 }}>Training examples: {c.samples}  ·  Input: {c.inputs}</Text>
            <View style={{ marginTop: 10 }}>
              {Object.entries(c.metrics).map(([k, v]) => (
                <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 3 }}>
                  <Text style={{ color: C.muted }}>{k}</Text>
                  <Text style={{ color: C.text, fontWeight: "700" }}>{v}</Text>
                </View>
              ))}
            </View>
            {c.topFeatures && (
              <Text style={{ color: C.muted, fontSize: 12, marginTop: 8, lineHeight: 18 }}>
                Most important inputs: {c.topFeatures.slice(0, 4).map((f) => `${f.feature} (${f.importance}%)`).join(", ")}
              </Text>
            )}
            <Text style={{ color: C.amber, fontSize: 12, lineHeight: 18, marginTop: 10 }}>{c.note}</Text>
          </Glass>
        ))}
      </Reveal>
    </Screen>
  );
}
