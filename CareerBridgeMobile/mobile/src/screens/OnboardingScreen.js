import React, { useEffect, useRef, useState } from "react";
import { View, Text, Animated, Easing, Dimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Screen, GlowButton, GhostButton, C, GRAD } from "../ui";
import Icon from "../components/Icon";
import { useApp } from "../AppContext";

const { width: W } = Dimensions.get("window");
const PAGES = [
  { icon: "spark", grad: GRAD.primary, t: "Know where you stand", d: "Rate your skills and pick a dream career. Our engine maps every gap in seconds." },
  { icon: "shield", grad: GRAD.good, t: "Prove your skills", d: "Take quick tests and upload certificates, so your profile shows what you can really do." },
  { icon: "map", grad: GRAD.hot, t: "Your living roadmap", d: "Get a flowchart plan that you can edit: add, rename, reorder or remove any step." },
  { icon: "flame", grad: GRAD.warn, t: "Show up every day", d: "Daily missions, video and app picks, and reminders that keep your streak alive." },
];

function Hero({ page, index, x }) {
  const float = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);
  const input = [(index - 1) * W, index * W, (index + 1) * W];
  return (
    <View style={{ width: W, alignItems: "center", paddingHorizontal: 32, justifyContent: "center", flex: 1 }}>
      <Animated.View
        style={{
          transform: [
            { translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -14] }) },
            { scale: x.interpolate({ inputRange: input, outputRange: [0.6, 1, 0.6], extrapolate: "clamp" }) },
          ],
          opacity: x.interpolate({ inputRange: input, outputRange: [0, 1, 0], extrapolate: "clamp" }),
        }}
      >
        <LinearGradient colors={page.grad} style={{ width: 150, height: 150, borderRadius: 48, alignItems: "center", justifyContent: "center", shadowColor: page.grad[0], shadowOpacity: 0.8, shadowRadius: 30, elevation: 16 }}>
          <Icon name={page.icon} size={72} color="#fff" strokeWidth={1.6} />
        </LinearGradient>
      </Animated.View>
      <Animated.View style={{ opacity: x.interpolate({ inputRange: input, outputRange: [0, 1, 0], extrapolate: "clamp" }), transform: [{ translateX: x.interpolate({ inputRange: input, outputRange: [80, 0, -80], extrapolate: "clamp" }) }] }}>
        <Text style={{ color: C.text, fontSize: 30, fontWeight: "900", textAlign: "center", marginTop: 48, letterSpacing: -0.5 }}>{page.t}</Text>
        <Text style={{ color: C.muted, fontSize: 16, textAlign: "center", lineHeight: 24, marginTop: 12 }}>{page.d}</Text>
      </Animated.View>
    </View>
  );
}

export default function OnboardingScreen({ navigation }) {
  const { setOnboarded } = useApp();
  const x = useRef(new Animated.Value(0)).current;
  const scroller = useRef(null);
  const [i, setI] = useState(0);
  const last = i === PAGES.length - 1;

  const finish = () => {
    setOnboarded();
    navigation.replace("Login");
  };

  return (
    <Screen scroll={false}>
      <View style={{ alignItems: "flex-end", paddingHorizontal: 20, paddingTop: 8, height: 40 }}>
        {!last && <Text onPress={finish} style={{ color: C.muted, fontWeight: "700" }}>Skip</Text>}
      </View>
      <Animated.ScrollView
        ref={scroller}
        horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x } } }], { useNativeDriver: false })}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / W))}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
      >
        {PAGES.map((p, idx) => <Hero key={idx} page={p} index={idx} x={x} />)}
      </Animated.ScrollView>
      <View style={{ flexDirection: "row", justifyContent: "center", marginBottom: 8 }}>
        {PAGES.map((_, idx) => (
          <Animated.View
            key={idx}
            style={{
              height: 8, borderRadius: 4, marginHorizontal: 4, backgroundColor: C.cyan,
              width: x.interpolate({ inputRange: [(idx - 1) * W, idx * W, (idx + 1) * W], outputRange: [8, 28, 8], extrapolate: "clamp" }),
              opacity: x.interpolate({ inputRange: [(idx - 1) * W, idx * W, (idx + 1) * W], outputRange: [0.35, 1, 0.35], extrapolate: "clamp" }),
            }}
          />
        ))}
      </View>
      <View style={{ paddingHorizontal: 24, paddingBottom: 12 }}>
        <GlowButton
          title={last ? "Get started" : "Next"}
          pulse={last}
          onPress={() => (last ? finish() : scroller.current?.scrollTo({ x: (i + 1) * W, animated: true }))}
        />
      </View>
    </Screen>
  );
}
