import React, { useState } from "react";
import { View, Text, ActivityIndicator, Alert } from "react-native";
import { Screen, Title, Sub, H2, Glass, GlowButton, GhostButton, Badge, Reveal, C, GRAD } from "../ui";
import Input from "../components/Input";
import { BackBar, TechBadge, ErrorCard } from "../components/AIBits";
import { useApp } from "../AppContext";
import { aiRoadmap } from "../api";

const KIND = { skill: [C.cyan, "SKILL"], project: [C.pink, "PROJECT"], custom: [C.amber, "STEP"] };

export default function AIRoadmapScreen({ navigation }) {
  const { result, career, effective, profile, flow, applyAIRoadmap } = useApp();
  const [focus, setFocus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [plan, setPlan] = useState(null);

  if (!result) {
    return (
      <Screen>
        <BackBar title="AI Roadmap" onBack={() => navigation.goBack()} />
        <Sub>Finish your skill analysis first. The AI plans around your target role and current skill levels.</Sub>
        <GlowButton title="Start analysis" onPress={() => navigation.navigate("Setup")} />
      </Screen>
    );
  }

  const generate = async () => {
    setBusy(true);
    setError("");
    try {
      setPlan(await aiRoadmap({ career, skills: effective, hoursPerDay: profile.hoursPerDay, focus: focus.trim() }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const apply = () =>
    Alert.alert(
      "Use the AI plan?",
      "This replaces the flowchart on your Roadmap tab with the AI's steps. You can get the rule-based plan back with “Reset to rule-based plan”.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Use AI plan", onPress: () => { applyAIRoadmap(plan.steps); navigation.navigate("Main", { screen: "Roadmap" }); } },
      ]
    );

  return (
    <Screen>
      <BackBar title="AI Roadmap" onBack={() => navigation.goBack()} />
      <TechBadge kind="LLM" text={plan ? `${plan.provider} · ${plan.model}` : undefined} />
      <Sub style={{ marginTop: 10 }}>
        An LLM reads your target role ({career}), your current skill levels and your {profile.hoursPerDay} h/day, then writes a personal study plan.
      </Sub>

      <Input value={focus} onChangeText={setFocus} placeholder="Optional: anything to focus on? (e.g. “I want a job in 4 months”)" maxLength={200} multiline />
      <GlowButton title={busy ? "Generating…" : plan ? "Generate again" : "Generate with AI"} icon="spark" onPress={generate} disabled={busy} pulse={!plan && !busy} colors={GRAD.hot} />
      {busy && <ActivityIndicator color={C.violet} style={{ marginTop: 16 }} />}
      {!!error && <View style={{ marginTop: 14 }}><ErrorCard message={error} onRetry={generate} /></View>}

      {plan && !busy && (
        <>
          <Reveal>
            <H2>The AI's plan</H2>
            <Glass glow={C.violet}>
              <Text style={{ color: C.text, lineHeight: 22 }}>{plan.summary || "Personalised plan generated for your profile."}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
                <Badge label={`AI plan: ${plan.totalWeeks} weeks`} color={C.violet} icon="clock" />
                <Badge label={`Rule-based: ${result.totalWeeks + 2} weeks`} color={C.muted} icon="clock" />
              </View>
            </Glass>
          </Reveal>

          {plan.steps.map((st, i) => {
            const [color, label] = KIND[st.kind] || KIND.custom;
            return (
              <Reveal key={i} delay={i * 60}>
                <Glass style={{ padding: 14 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
                    <Text style={{ color: C.muted, fontWeight: "900" }}>{i + 1}</Text>
                    <Text style={{ color: C.text, fontWeight: "800", fontSize: 16, flex: 1 }}>{st.title}</Text>
                    <Badge label={`${st.weeks} wk`} color={color} />
                  </View>
                  <Badge label={label} color={color} />
                  {!!st.detail && <Text style={{ color: C.muted, lineHeight: 20, marginTop: 8 }}>{st.detail}</Text>}
                  {!!st.resource && <Text style={{ color: C.cyan, marginTop: 6, fontSize: 13 }}>📚 {st.resource}</Text>}
                </Glass>
              </Reveal>
            );
          })}

          <GlowButton title="Use this plan in my Roadmap" icon="map" onPress={apply} />
          <Text style={{ color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 10 }}>
            AI plans can contain mistakes. Check the resources before relying on them. You currently have {flow.length} steps in your Roadmap.
          </Text>
        </>
      )}
    </Screen>
  );
}
