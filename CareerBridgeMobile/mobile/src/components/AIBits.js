import React, { useCallback, useState } from "react";
import { View, Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Glass, GhostButton, Tap, Badge, C } from "../ui";
import Icon from "./Icon";
import { getAIStatus } from "../api";

// Back arrow + title row used by the AI screens (they open on top of the tabs).
export function BackBar({ title, onBack, children }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12, gap: 12 }}>
      <Tap onPress={onBack} style={{ width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: C.glass, borderWidth: 1, borderColor: C.border }}>
        <Icon name="left" size={20} color={C.text} />
      </Tap>
      <Text style={{ flex: 1, color: C.text, fontSize: 22, fontWeight: "800" }} numberOfLines={1}>{title}</Text>
      {children}
    </View>
  );
}

// Shows users which technology produced a result: LLM (external AI API) or ML (scikit-learn model).
export function TechBadge({ kind, text }) {
  const llm = kind === "LLM";
  return <Badge icon={llm ? "spark" : "chart"} color={llm ? C.violet : C.green} label={`${llm ? "LLM API" : "ML MODEL"}${text ? " · " + text : ""}`} />;
}

export function ErrorCard({ message, onRetry }) {
  const setup = /API_KEY|No LLM provider/i.test(message || "");
  return (
    <Glass glow={C.red}>
      <Text style={{ color: C.red, fontWeight: "800", marginBottom: 4 }}>{setup ? "AI key not set up yet" : "Something went wrong"}</Text>
      <Text style={{ color: C.muted, lineHeight: 20 }}>{message}</Text>
      {setup && (
        <Text style={{ color: C.muted, lineHeight: 20, marginTop: 8 }}>
          Open <Text style={{ color: C.cyan }}>ai-service/.env</Text> (copy it from .env.example), paste your API key, then restart the AI service.
        </Text>
      )}
      {onRetry && <GhostButton title="Try again" icon="refresh" onPress={onRetry} />}
    </Glass>
  );
}

// Loads /api/ai/status each time the screen gains focus: which LLM is configured and whether the ML models are ready.
export function useAIStatus() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    setError("");
    getAIStatus().then(setStatus).catch((e) => { setStatus(null); setError(e.message); });
  }, []);
  useFocusEffect(load);
  return { status, error, reload: load };
}
