import React, { useEffect, useRef, useState } from "react";
import { View, Text, ScrollView, TextInput, KeyboardAvoidingView, Platform, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { Aurora, Tap, Chip, Glass, C, GRAD } from "../ui";
import Icon from "../components/Icon";
import { BackBar, TechBadge, ErrorCard } from "../components/AIBits";
import { useApp } from "../AppContext";
import { aiMentor } from "../api";

const STARTERS = ["What should I learn first?", "Explain my skill gaps", "How do I stay consistent?", "Am I ready to apply for jobs?"];

export default function AIMentorScreen({ navigation, route }) {
  const { mentorContext } = useApp();
  const extra = route.params?.context || null; // e.g. the ML risk or prediction, passed from ML Insights
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [meta, setMeta] = useState(null);
  const list = useRef(null);
  const alive = useRef(true);
  const sent = useRef(false);

  useEffect(() => () => { alive.current = false; }, []);

  const send = async (content, history = msgs) => {
    const q = (content || "").trim();
    if (!q || busy) return;
    const next = [...history, { role: "user", content: q }];
    setMsgs(next);
    setText("");
    setError("");
    setBusy(true);
    try {
      const r = await aiMentor({ ...mentorContext, ...(extra || {}) }, next.map((m) => ({ role: m.role, content: m.content })));
      if (!alive.current) return;
      setMsgs([...next, { role: "assistant", content: r.reply }]);
      setMeta({ provider: r.provider, model: r.model });
    } catch (e) {
      if (alive.current) setError(e.message);
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  // When opened from ML Insights with a ready-made question, ask it once.
  useEffect(() => {
    if (route.params?.prompt && !sent.current) { sent.current = true; send(route.params.prompt, []); }
  }, []);

  useEffect(() => { setTimeout(() => list.current?.scrollToEnd({ animated: true }), 80); }, [msgs, busy, error]);

  const retry = () => {
    const lastUser = [...msgs].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    const base = msgs.slice(0, msgs.lastIndexOf(lastUser));
    send(lastUser.content, base);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Aurora />
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
            <BackBar title="AI Mentor" onBack={() => navigation.goBack()} />
            <TechBadge kind="LLM" text={meta ? `${meta.provider} · ${meta.model}` : undefined} />
          </View>

          <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 10 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {msgs.length === 0 && (
              <View>
                <Text style={{ color: C.muted, lineHeight: 22, marginBottom: 14 }}>
                  Ask me anything about your career path. I can see your target role, skill gaps, readiness and streak.
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                  {STARTERS.map((s) => <Chip key={s} label={s} onPress={() => send(s)} />)}
                </View>
              </View>
            )}
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <View key={i} style={{ alignSelf: "flex-end", maxWidth: "85%", marginBottom: 12 }}>
                  <LinearGradient colors={GRAD.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingVertical: 12, paddingHorizontal: 16, borderRadius: 20, borderBottomRightRadius: 6 }}>
                    <Text style={{ color: "#fff", fontSize: 15, lineHeight: 21 }} selectable>{m.content}</Text>
                  </LinearGradient>
                </View>
              ) : (
                <View key={i} style={{ alignSelf: "flex-start", maxWidth: "92%", marginBottom: 12 }}>
                  <Glass style={{ marginBottom: 0, borderBottomLeftRadius: 6 }}>
                    <Text style={{ color: C.text, fontSize: 15, lineHeight: 22 }} selectable>{m.content}</Text>
                  </Glass>
                </View>
              )
            )}
            {busy && (
              <View style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 }}>
                <ActivityIndicator color={C.violet} />
                <Text style={{ color: C.muted }}>Thinking…</Text>
              </View>
            )}
            {!!error && <ErrorCard message={error} onRetry={retry} />}
          </ScrollView>

          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 }}>
            <View style={{ flex: 1, borderRadius: 22, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.glass, paddingHorizontal: 16 }}>
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder="Ask your mentor…"
                placeholderTextColor="#5d6590"
                selectionColor={C.cyan}
                multiline
                maxLength={1000}
                style={{ color: C.text, fontSize: 16, paddingVertical: 12, maxHeight: 110 }}
              />
            </View>
            <Tap onPress={() => send(text)} disabled={busy || !text.trim()}>
              <LinearGradient colors={GRAD.primary} style={{ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" }}>
                <Icon name="send" size={20} color="#fff" />
              </LinearGradient>
            </Tap>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
