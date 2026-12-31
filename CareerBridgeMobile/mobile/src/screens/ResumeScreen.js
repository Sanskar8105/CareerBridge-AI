import React, { useState } from "react";
import { View, Text, ActivityIndicator, Alert } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { Screen, Sub, H2, Label, Glass, GlowButton, GhostButton, Badge, Reveal, C, GRAD } from "../ui";
import Input from "../components/Input";
import { BackBar, TechBadge, ErrorCard } from "../components/AIBits";
import { useApp } from "../AppContext";
import { aiResumeText, aiResumeFile } from "../api";

const SAMPLE = "Built a full-stack job tracker with ReactJS, Node.js and Express with a PostgreSQL database. Used Git and GitHub for version control, deployed on Linux. Led a team of 3 for a college hackathon and presented the demo.";

export default function ResumeScreen({ navigation }) {
  const { mergeSkills, profile, career } = useApp();
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [res, setRes] = useState(null);

  const pick = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: true });
    if (r.canceled || !r.assets?.length) return;
    const f = r.assets[0];
    if (f.size && f.size > 5 * 1024 * 1024) return Alert.alert("File too large", "Choose a PDF under 5 MB.");
    setFile(f);
  };

  const run = async () => {
    setBusy(true);
    setError("");
    setRes(null);
    try {
      setRes(file ? await aiResumeFile(file) : await aiResumeText(text.trim()));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const addToProfile = async () => {
    try {
      const n = await mergeSkills(res.suggestedSkills);
      Alert.alert(n ? `Added ${n} skill${n > 1 ? "s" : ""}` : "Nothing new to add", n
        ? "They were added as claimed levels. Pass a skill test in the Verify tab to prove them."
        : "You already rated all the detected skills, so your own ratings were kept.");
    } catch (e) {
      Alert.alert("Could not update your profile", e.message);
    }
  };

  const canRun = !busy && (file || text.trim().length >= 40);
  const newCount = res ? Object.keys(res.suggestedSkills).filter((k) => !(Number(profile.skills[k]) > 0)).length : 0;

  return (
    <Screen>
      <BackBar title="Resume Analyzer" onBack={() => navigation.goBack()} />
      <View style={{ flexDirection: "row", gap: 6, marginBottom: 10 }}>
        <TechBadge kind="LLM" text={res ? res.model : undefined} />
        <TechBadge kind="ML" text="TF-IDF" />
      </View>
      <Sub>Two engines read your resume independently: an LLM extracts skills and levels, and an ML text-matcher scans for known skills. Where both agree, you can trust the result more.</Sub>

      {file ? (
        <Glass glow={C.cyan} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={{ color: C.text, flex: 1, fontWeight: "700" }} numberOfLines={1}>📄 {file.name}</Text>
          <Text onPress={() => setFile(null)} style={{ color: C.red, fontWeight: "800", padding: 6 }}>Remove</Text>
        </Glass>
      ) : (
        <>
          <Input value={text} onChangeText={setText} placeholder="Paste your resume text here…" multiline numberOfLines={7} maxLength={20000} style={{ minHeight: 150 }} textAlignVertical="top" />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <GhostButton style={{ flex: 1 }} title="Upload PDF" icon="upload" color={C.cyan} onPress={pick} />
            <GhostButton style={{ flex: 1 }} title="Try a sample" icon="file" onPress={() => setText(SAMPLE)} />
          </View>
        </>
      )}

      <GlowButton title={busy ? "Analyzing…" : "Analyze resume"} icon="spark" onPress={run} disabled={!canRun} colors={GRAD.good} />
      {busy && <ActivityIndicator color={C.green} style={{ marginTop: 16 }} />}
      {!!error && <View style={{ marginTop: 14 }}><ErrorCard message={error} onRetry={run} /></View>}

      {res && !busy && (
        <>
          <Reveal>
            <H2>Summary</H2>
            <Glass glow={C.green}>
              <Text style={{ color: C.text, lineHeight: 22 }}>{res.summary || "No summary returned."}</Text>
            </Glass>
          </Reveal>

          <Reveal delay={80}>
            <Label>Skills found by the LLM</Label>
            {res.aiSkills.length === 0 && <Sub>The LLM did not find clear skills in this text.</Sub>}
            {res.aiSkills.map((s, i) => (
              <Glass key={i} style={{ padding: 14, marginBottom: 10 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ color: C.text, fontWeight: "800", fontSize: 15, flex: 1 }}>{s.name}</Text>
                  <Text style={{ color: C.violet, fontWeight: "900" }}>est. {s.level}/5</Text>
                </View>
                {!!s.evidence && <Text style={{ color: C.muted, marginTop: 4, lineHeight: 19, fontStyle: "italic" }}>“{s.evidence}”</Text>}
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                  {s.canonical
                    ? <Badge label={`ML mapped → ${s.canonical}`} color={C.green} icon="chart" />
                    : <Badge label="not a tracked skill" color={C.muted} />}
                  {s.confirmedByMl && <Badge label="confirmed by ML scan" color={C.cyan} icon="check" />}
                </View>
              </Glass>
            ))}
          </Reveal>

          <Reveal delay={160}>
            <Label>Skills found by the ML scan</Label>
            {res.mlSkills.length === 0 && <Sub>The ML matcher found no known skill keywords.</Sub>}
            <Glass>
              {res.mlSkills.map((s, i) => (
                <View key={s.skill} style={{ marginBottom: i < res.mlSkills.length - 1 ? 12 : 0 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={{ color: C.text, fontWeight: "700" }}>{s.skill}</Text>
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      <Badge label={`${s.mentions}× · ${s.score}%`} color={C.green} />
                      {s.alsoFoundByAi && <Badge label="LLM agrees" color={C.violet} />}
                    </View>
                  </View>
                  <Text style={{ color: C.muted, fontSize: 12, marginTop: 3 }} numberOfLines={2}>…{s.evidence}…</Text>
                </View>
              ))}
            </Glass>
          </Reveal>

          {(res.strengths.length > 0 || res.improvements.length > 0) && (
            <Reveal delay={220}>
              {res.strengths.length > 0 && (
                <>
                  <Label>Strengths</Label>
                  <Glass>{res.strengths.map((x, i) => <Text key={i} style={{ color: C.text, lineHeight: 22 }}>• {x}</Text>)}</Glass>
                </>
              )}
              {res.improvements.length > 0 && (
                <>
                  <Label>To improve</Label>
                  <Glass>{res.improvements.map((x, i) => <Text key={i} style={{ color: C.text, lineHeight: 22 }}>• {x}</Text>)}</Glass>
                </>
              )}
            </Reveal>
          )}

          <Reveal delay={280}>
            <GlowButton title={newCount ? `Add ${newCount} new skill${newCount > 1 ? "s" : ""} to my profile` : "All detected skills already rated"} icon="plus" onPress={addToProfile} disabled={!newCount} />
            <Text style={{ color: C.muted, fontSize: 12, lineHeight: 18, marginTop: 10 }}>
              Levels are AI estimates from the text, not proof. They count as your claims until you pass a test in the Verify tab.
              {career ? "" : " Choose a target career to see them reflected in your readiness."}
            </Text>
          </Reveal>
        </>
      )}
    </Screen>
  );
}
