import React, { useEffect, useState } from "react";
import { View, Text, ActivityIndicator } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Screen, Title, Sub, Glass, GlowButton, GhostButton, Reveal, Tap, C, GRAD } from "../ui";
import Icon from "../components/Icon";
import { useApp } from "../AppContext";
import { getCareers } from "../api";

const GRADS = [GRAD.primary, GRAD.hot, GRAD.good, GRAD.warn, ["#60a5fa", "#8b5cf6"], ["#f472b6", "#fb923c"]];

export default function CareerSelectScreen({ navigation }) {
  const { career, setCareer } = useApp();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = () => {
    setLoading(true);
    setError("");
    getCareers().then(setList).catch((e) => setError(e.message)).finally(() => setLoading(false));
  };
  useEffect(load, []);

  return (
    <Screen>
      <Reveal>
        <Title>Choose your destination</Title>
        <Sub>Which role do you want to become job-ready for?</Sub>
      </Reveal>
      {loading && <ActivityIndicator size="large" color={C.cyan} style={{ marginVertical: 30 }} />}
      {!!error && (
        <Glass glow={C.red}>
          <Text style={{ color: C.red, marginBottom: 6 }}>{error}</Text>
          <GhostButton title="Retry" icon="refresh" onPress={load} />
        </Glass>
      )}
      {list.map((c, i) => {
        const on = career === c.name;
        return (
          <Reveal key={c.name} delay={i * 90}>
            <Tap onPress={() => setCareer(c.name)}>
              <Glass glow={on ? C.cyan : undefined} style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                <LinearGradient colors={GRADS[i % GRADS.length]} style={{ width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: "#fff", fontWeight: "900", fontSize: 20 }}>{c.name[0]}</Text>
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 17, fontWeight: "800", color: C.text }}>{c.name}</Text>
                  <Text style={{ color: C.muted, marginTop: 3, lineHeight: 19 }}>{c.description}</Text>
                  <Text style={{ color: C.cyan, marginTop: 6, fontSize: 12, fontWeight: "700" }}>{c.skills.length} core skills</Text>
                </View>
                {on && <Icon name="check" size={22} color={C.cyan} strokeWidth={3} />}
              </Glass>
            </Tap>
          </Reveal>
        );
      })}
      <GlowButton title="Analyze my skills" icon="spark" disabled={!career} pulse={!!career} onPress={() => navigation.navigate("Analysis", { keepFlow: false })} />
    </Screen>
  );
}
