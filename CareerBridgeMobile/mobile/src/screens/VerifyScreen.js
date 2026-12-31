import React, { useCallback, useState } from "react";
import { View, Text, ActivityIndicator, Alert } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import * as DocumentPicker from "expo-document-picker";
import { Screen, Title, Sub, H2, Label, Glass, GlowButton, GhostButton, Badge, Chip, Ring, Reveal, C, GRAD } from "../ui";
import Input from "../components/Input";
import Icon from "../components/Icon";
import { useApp } from "../AppContext";
import { listDocuments, uploadDocument } from "../api";
import { DOC_TYPES } from "../config";

const COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6h between attempts at the same skill
const STATUS = { pending: [C.amber, "PENDING REVIEW"], approved: [C.green, "APPROVED"], rejected: [C.red, "REJECTED"] };

export default function VerifyScreen({ navigation }) {
  const { profile, tests, result, user } = useApp();
  const [docs, setDocs] = useState([]);
  const [docError, setDocError] = useState("");
  const [busy, setBusy] = useState(false);
  const [skill, setSkill] = useState(null);
  const [docType, setDocType] = useState(DOC_TYPES[0]);
  const [link, setLink] = useState("");

  const required = new Set(result ? [...result.strengths, ...result.skillGaps].map((x) => x.skill) : []);
  const claimed = Object.entries(profile.skills).filter(([, v]) => v > 0).sort((a, b) => (required.has(b[0]) ? 1 : 0) - (required.has(a[0]) ? 1 : 0) || b[1] - a[1]);
  const testOf = (sk) => (tests[sk] && tests[sk].claimed === profile.skills[sk] ? tests[sk] : null);
  const verifiedN = claimed.filter(([sk, v]) => testOf(sk) && testOf(sk).verifiedLevel >= v && required.has(sk)).length;
  const pct = required.size ? Math.round((verifiedN / required.size) * 100) : 0;

  const refresh = useCallback(() => {
    if (!user.email) return;
    setDocError("");
    listDocuments(user.email).then(setDocs).catch((e) => setDocError(e.message));
  }, [user.email]);
  useFocusEffect(refresh);

  const cooldown = (sk) => {
    const t = testOf(sk);
    if (!t) return 0;
    return Math.max(0, COOLDOWN_MS - (Date.now() - t.at));
  };
  const hoursLeft = (ms) => Math.max(1, Math.ceil(ms / 3600000));

  const startTest = (sk, level) => {
    const left = cooldown(sk);
    if (left > 0) return Alert.alert("Retake available later", `You can retake the ${sk} test in about ${hoursLeft(left)} hour(s). Use the time to study!`);
    navigation.navigate("Quiz", { mode: "verify", skill: sk, claimed: level });
  };

  const submit = async (file) => {
    if (!skill) return Alert.alert("Choose a skill", "Pick the skill this document proves.");
    setBusy(true);
    try {
      await uploadDocument({ email: user.email, skill, docType, file, link: file ? undefined : link.trim() });
      setLink("");
      refresh();
      Alert.alert("Submitted", "Your document was submitted for review. It shows as pending until a reviewer approves it.");
    } catch (e) {
      Alert.alert("Upload failed", e.message);
    } finally {
      setBusy(false);
    }
  };
  const pick = async () => {
    if (!skill) return Alert.alert("Choose a skill", "Pick the skill this document proves.");
    const res = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "image/png", "image/jpeg"], copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.length) return;
    const f = res.assets[0];
    if (f.size && f.size > 5 * 1024 * 1024) return Alert.alert("File too large", "Please choose a file under 5 MB.");
    submit(f);
  };
  const addLink = () => {
    if (!/^https?:\/\/\S+\.\S+/.test(link.trim())) return Alert.alert("Invalid link", "Enter a full link starting with https://");
    submit(null);
  };

  return (
    <Screen tab>
      <Reveal>
        <Title>Verify your skills</Title>
        <Sub>Prove your claimed levels with a short timed test and supporting documents. Verified skills carry more weight than self-ratings.</Sub>
      </Reveal>

      <Reveal delay={80}>
        <Glass glow={pct === 100 ? C.green : C.cyan} style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <Ring value={pct} size={92} stroke={9} colors={GRAD.good}>
            <Text style={{ color: C.text, fontWeight: "900", fontSize: 20 }}>{pct}%</Text>
          </Ring>
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.text, fontWeight: "800", fontSize: 16 }}>{verifiedN} of {required.size} core skills verified</Text>
            <Text style={{ color: C.muted, marginTop: 4, lineHeight: 19 }}>Each test has 5 questions with a time limit per question. If your score is lower than your claim, your level is adjusted down.</Text>
          </View>
        </Glass>
      </Reveal>

      <H2>Skill tests</H2>
      {claimed.length === 0 && <Sub>Rate some skills first.</Sub>}
      {claimed.map(([sk, lvl], i) => {
        const t = testOf(sk);
        const ok = t && t.verifiedLevel >= lvl;
        const left = cooldown(sk);
        return (
          <Reveal key={sk} delay={Math.min(i, 8) * 50}>
            <Glass glow={ok ? C.green : undefined} style={{ padding: 14, marginBottom: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.text, fontWeight: "800", fontSize: 16 }}>{sk}</Text>
                  <View style={{ flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                    <Badge label={`CLAIMED ${lvl}/5`} color={C.muted} />
                    {!t && <Badge label="NOT TESTED" color={C.amber} />}
                    {t && ok && <Badge label={`VERIFIED ${t.verifiedLevel}/5`} color={C.green} icon="shield" />}
                    {t && !ok && <Badge label={`ADJUSTED TO ${t.verifiedLevel}/5`} color={C.red} />}
                    {required.has(sk) && <Badge label="NEEDED" color={C.cyan} />}
                  </View>
                  {t && <Text style={{ color: C.muted, fontSize: 12, marginTop: 6 }}>Last score {t.score}/{t.total}{left > 0 ? `  ·  retake in ~${hoursLeft(left)}h` : ""}</Text>}
                </View>
                <GlowButton style={{ marginTop: 0, width: 108 }} title={t ? "Retake" : "Take test"} colors={ok ? GRAD.good : GRAD.primary} onPress={() => startTest(sk, lvl)} />
              </View>
            </Glass>
          </Reveal>
        );
      })}

      <H2>Documents</H2>
      <Glass>
        <Text style={{ color: C.muted, lineHeight: 20, marginBottom: 6 }}>Upload a certificate, resume, transcript (PDF, PNG or JPG, up to 5 MB) or add a project link. A reviewer checks each document, so it shows as pending until approved.</Text>
        <Label>Which skill does it prove?</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {claimed.map(([sk]) => <Chip key={sk} label={sk} active={skill === sk} onPress={() => setSkill(sk)} color={C.violet} />)}
        </View>
        <Label>Document type</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {DOC_TYPES.map((t) => <Chip key={t} label={t} active={docType === t} onPress={() => setDocType(t)} />)}
        </View>
        <GlowButton title={busy ? "Uploading…" : "Upload PDF or image"} icon="file" disabled={busy} onPress={pick} />
        <Input placeholder="…or paste a link (GitHub, portfolio, certificate)" value={link} onChangeText={setLink} autoCapitalize="none" autoCorrect={false} keyboardType="url" style={{ marginTop: 14 }} />
        <GhostButton title="Submit link" icon="link" disabled={busy || !link.trim()} onPress={addLink} />
        {busy && <ActivityIndicator color={C.cyan} style={{ marginTop: 10 }} />}
      </Glass>

      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <H2>Your submissions</H2>
        <Text onPress={refresh} style={{ color: C.cyan, fontWeight: "800" }}>Refresh</Text>
      </View>
      {!!docError && <Text style={{ color: C.red, marginBottom: 8 }}>{docError}</Text>}
      {docs.length === 0 && !docError && <Sub>Nothing submitted yet.</Sub>}
      {docs.map((d) => {
        const [col, lbl] = STATUS[d.status] || STATUS.pending;
        return (
          <Glass key={d.id} style={{ padding: 14, marginBottom: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Icon name={d.kind === "link" ? "link" : "file"} size={22} color={col} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.text, fontWeight: "800" }}>{d.skill} · {d.docType}</Text>
                <Text numberOfLines={1} style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>{d.kind === "link" ? d.link : d.fileName}</Text>
                {!!d.note && <Text style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>Reviewer: {d.note}</Text>}
              </View>
              <Badge label={lbl} color={col} />
            </View>
          </Glass>
        );
      })}
    </Screen>
  );
}
