import React, { useEffect, useRef } from "react";
import { View, Text, Animated, Easing } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Aurora, C, GRAD } from "../ui";
import { useApp } from "../AppContext";

function Ring({ size, color, dur, reverse, dashed }) {
  const r = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(r, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View
      style={{
        position: "absolute", width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: color,
        borderStyle: dashed ? "dashed" : "solid", opacity: 0.7,
        transform: [{ rotate: r.interpolate({ inputRange: [0, 1], outputRange: reverse ? ["360deg", "0deg"] : ["0deg", "360deg"] }) }],
      }}
    />
  );
}

export default function SplashScreen({ navigation }) {
  const { ready, onboarded, user, result } = useApp();
  const pop = useRef(new Animated.Value(0)).current;
  const text = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }),
      Animated.timing(text, { toValue: 1, duration: 700, useNativeDriver: true }),
    ]).start();
  }, []);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      navigation.replace(result ? "Main" : user.email ? "Setup" : onboarded ? "Login" : "Onboarding");
    }, 2300);
    return () => clearTimeout(t);
  }, [ready]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}>
      <Aurora />
      <Animated.View style={{ width: 220, height: 220, alignItems: "center", justifyContent: "center", transform: [{ scale: pop }], opacity: pop }}>
        <Ring size={220} color={C.cyan} dur={9000} dashed />
        <Ring size={170} color={C.violet} dur={6000} reverse />
        <Ring size={120} color={C.pink} dur={4000} dashed />
        <LinearGradient colors={GRAD.primary} style={{ width: 76, height: 76, borderRadius: 38, alignItems: "center", justifyContent: "center", shadowColor: C.cyan, shadowOpacity: 0.9, shadowRadius: 24, elevation: 14 }}>
          <Text style={{ color: "#fff", fontSize: 28, fontWeight: "900" }}>CB</Text>
        </LinearGradient>
      </Animated.View>
      <Animated.View style={{ alignItems: "center", marginTop: 36, opacity: text, transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
        <Text style={{ fontSize: 34, fontWeight: "900", color: C.text, letterSpacing: -0.5 }}>CareerBridge <Text style={{ color: C.cyan }}>AI</Text></Text>
        <Text style={{ color: C.muted, marginTop: 8, letterSpacing: 2, fontSize: 12, fontWeight: "700" }}>FROM SKILLS TO CAREER</Text>
      </Animated.View>
    </View>
  );
}
