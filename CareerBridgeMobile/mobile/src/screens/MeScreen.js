import React, { useState } from "react";
import { View, Text, Alert, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Screen, Title, Sub, H2, Glass, GlowButton, GhostButton, Badge, Reveal, C, GRAD } from "../ui";
import { useApp } from "../AppContext";
import { health } from "../api";
import { API_URL } from "../config";

export default function MeScreen({ navigation }) {
  const { user, profile, career, streak, tests, logout } = useApp();
  const [status, setStatus] = useState(null);
  const [checking, setChecking] = useState(false);

  const check = () => {
    setChecking(true);
    setStatus(null);
    health()
      .then((r) => setStatus({ ok: true, ...r }))
      .catch((e) => setStatus({ ok: false, error: e.message }))
      .finally(() => setChecking(false));
  };
  const verified = Object.values(tests).filter((t) => t.verifiedLevel >= t.claimed).length;
  const confirmLogout = () =>
    Alert.alert("Sign out?", "This clears your profile, roadmap, streak and test results on this device.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: async () => { await logout(); navigation.reset({ index: 0, routes: [{ name: "Login" }] }); } },
    ]);

  return (
    <Screen tab>
      <Reveal>
        <Glass glow={C.violet} style={{ alignItems: "center", paddingVertical: 26 }}>
          <LinearGradient colors={GRAD.hot} style={{ width: 84, height: 84, borderRadius: 30, alignItems: "center", justifyContent: "center", shadowColor: C.pink, shadowOpacity: 0.8, shadowRadius: 20, elevation: 12 }}>
            <Text style={{ color: "#fff", fontSize: 36, fontWeight: "900" }}>{(user.name || "?")[0].toUpperCase()}</Text>
          </LinearGradient>
          <Title style={{ marginTop: 14, marginBottom: 2 }}>{user.name}</Title>
          <Text style={{ color: C.muted }}>{user.email}</Text>
          <Text style={{ color: C.muted, marginTop: 4 }}>{profile.education}</Text>
          {career && <View style={{ marginTop: 10 }}><Badge label={`Target: ${career}`} color={C.cyan} /></View>}
        </Glass>
      </Reveal>

      <Reveal delay={100}>
        <Glass style={{ flexDirection: "row", justifyContent: "space-around" }}>
          {[[streak.best, "best streak"], [verified, "skills verified"], [Object.values(profile.skills).filter((v) => v > 0).length, "skills rated"]].map(([v, l]) => (
            <View key={l} style={{ alignItems: "center" }}>
              <Text style={{ color: C.cyan, fontSize: 24, fontWeight: "900" }}>{v}</Text>
              <Text style={{ color: C.muted, fontSize: 12, fontWeight: "700" }}>{l}</Text>
            </View>
          ))}
        </Glass>
      </Reveal>

      <Reveal delay={180}>
        <GlowButton title="Edit my skills" icon="edit" onPress={() => navigation.navigate("Setup", { edit: true })} />
        <GhostButton title="Change target career" icon="refresh" onPress={() => navigation.navigate("CareerSelect")} />
      </Reveal>

      <Reveal delay={260}>
        <H2>Connection</H2>
        <Glass>
          <Text style={{ color: C.muted, fontSize: 13 }}>Server: {API_URL}</Text>
          <GhostButton title={checking ? "Checking…" : "Test connection"} icon="bolt" color={C.cyan} onPress={check} disabled={checking} />
          {checking && <ActivityIndicator color={C.cyan} style={{ marginTop: 8 }} />}
          {status && status.ok && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
              <Badge label={`BACKEND ${status.backend.toUpperCase()}`} color={C.green} />
              <Badge label={`AI SERVICE ${status.ai.toUpperCase()}`} color={status.ai === "ok" ? C.green : C.red} />
              <Badge label={status.ml ? "ML READY" : "ML NOT READY"} color={status.ml ? C.green : C.amber} />
              <Badge label={status.llm ? "LLM READY" : "LLM NO KEY"} color={status.llm ? C.green : C.amber} />
            </View>
          )}
          {status && !status.ok && <Text style={{ color: C.red, marginTop: 10, lineHeight: 20 }}>{status.error}</Text>}
        </Glass>
        <GhostButton title="Sign out and reset" icon="logout" color={C.red} onPress={confirmLogout} />
      </Reveal>
    </Screen>
  );
}
