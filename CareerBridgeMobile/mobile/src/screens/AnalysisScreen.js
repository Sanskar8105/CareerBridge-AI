import React, { useEffect, useRef, useState } from "react";
import { View, Text, Animated, Easing } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Screen, Title, Sub, Glass, GlowButton, GhostButton, C, GRAD } from "../ui";
import { useApp } from "../AppContext";

const STEPS = ["Reading your skills", "Mapping your skill gaps", "Matching careers", "Drawing your flowchart"];

function Orbit({ radius, dur, color, size = 12 }) {
  const r = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(r, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View style={{ position: "absolute", width: radius * 2, height: radius * 2, transform: [{ rotate: r.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }}>
      <View style={{ width: size, height: size, borderRadius: size, backgroundColor: color, alignSelf: "center", shadowColor: color, shadowOpacity: 1, shadowRadius: 10, elevation: 8 }} />
    </Animated.View>
  );
}

export default function AnalysisScreen({ navigation, route }) {
  const { runAnalysis, career } = useApp();
  const [error, setError] = useState("");
  const [step, setStep] = useState(0);
  const alive = useRef(true);
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: true }),
    ]));
    loop.start();
    const t = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 1100);
    return () => { loop.stop(); clearInterval(t); alive.current = false; };
  }, []);

  const run = () => {
    setError("");
    const minWait = new Promise((r) => setTimeout(r, 2400)); // let the animation play
    Promise.all([runAnalysis({ rebuildFlow: !route.params?.keepFlow }), minWait])
      .then(() => alive.current && navigation.reset({ index: 0, routes: [{ name: "Main" }] }))
      .catch((e) => alive.current && setError(e.message));
  };
  useEffect(run, []);

  return (
    <Screen scroll={false} style={{ padding: 24, justifyContent: "center" }}>
      {error ? (
        <Glass glow={C.red}>
          <Title style={{ fontSize: 24 }}>Analysis failed</Title>
          <Text style={{ color: C.red, marginBottom: 10, lineHeight: 21 }}>{error}</Text>
          <GlowButton title="Try again" icon="refresh" onPress={run} />
          <GhostButton title="Back" onPress={() => navigation.goBack()} />
        </Glass>
      ) : (
        <View style={{ alignItems: "center" }}>
          <View style={{ width: 240, height: 240, alignItems: "center", justifyContent: "center" }}>
            <Orbit radius={118} dur={5200} color={C.cyan} />
            <Orbit radius={86} dur={3600} color={C.pink} size={10} />
            <Orbit radius={56} dur={2400} color={C.violet} size={9} />
            <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.12] }) }] }}>
              <LinearGradient colors={GRAD.primary} style={{ width: 70, height: 70, borderRadius: 35, shadowColor: C.cyan, shadowOpacity: 0.9, shadowRadius: 26, elevation: 14 }} />
            </Animated.View>
          </View>
          <Title style={{ marginTop: 26, textAlign: "center" }}>Analyzing…</Title>
          <Sub style={{ textAlign: "center", marginBottom: 4 }}>Comparing your skills with {career || "your career"}</Sub>
          <Text style={{ color: C.cyan, fontWeight: "800", letterSpacing: 1 }}>{STEPS[step].toUpperCase()}</Text>
        </View>
      )}
    </Screen>
  );
}
