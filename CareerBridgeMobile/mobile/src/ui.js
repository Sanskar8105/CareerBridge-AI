import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Animated, Easing, StyleSheet, ScrollView, Pressable, Dimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Stop } from "react-native-svg";
import * as Haptics from "expo-haptics";
import { C, GRAD } from "./theme";
import Icon from "./components/Icon";

export { C, GRAD };
const { width: W, height: H } = Dimensions.get("window");

export const tick = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
export const success = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

/* ---------- animated background ---------- */
function Orb({ color, size, x, y, dx, dy, dur }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: dur, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: dur, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute", left: x, top: y, width: size, height: size, borderRadius: size / 2,
        backgroundColor: color, opacity: 0.2,
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) },
          { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) },
        ],
      }}
    />
  );
}

function Star({ x, y, size, delay }) {
  const o = useRef(new Animated.Value(0.15)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 0.9, duration: 1400, delay, useNativeDriver: true }),
        Animated.timing(o, { toValue: 0.1, duration: 1800, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);
  return <Animated.View pointerEvents="none" style={{ position: "absolute", left: x, top: y, width: size, height: size, borderRadius: size, backgroundColor: "#fff", opacity: o }} />;
}

export function Aurora() {
  const stars = useMemo(
    () => Array.from({ length: 14 }, (_, i) => ({ x: (i * 97 + 31) % W, y: (i * 173 + 57) % H, size: 1.5 + (i % 3), delay: i * 220 })),
    []
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={[C.bg, C.bg2, C.bg]} style={StyleSheet.absoluteFill} />
      <Orb color={C.violet} size={W * 0.9} x={-W * 0.35} y={-H * 0.08} dx={50} dy={70} dur={7000} />
      <Orb color={C.cyan} size={W * 0.7} x={W * 0.45} y={H * 0.25} dx={-60} dy={50} dur={8500} />
      <Orb color={C.pink} size={W * 0.8} x={-W * 0.2} y={H * 0.65} dx={70} dy={-60} dur={9500} />
      {stars.map((s, i) => <Star key={i} {...s} />)}
    </View>
  );
}

/* ---------- layout ---------- */
export function Screen({ children, scroll = true, style, tab = false, edges = ["top"] }) {
  const Body = scroll ? ScrollView : View;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Aurora />
      <SafeAreaView style={{ flex: 1 }} edges={tab ? ["top"] : [...edges, "bottom"]}>
        <Body
          style={[{ flex: 1 }, !scroll && style]}
          contentContainerStyle={scroll ? [{ padding: 20, paddingBottom: tab ? 130 : 40 }, style] : undefined}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </Body>
      </SafeAreaView>
    </View>
  );
}

export function Reveal({ children, delay = 0, style, from = 26 }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 560, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

export const Title = ({ children, style }) => <Text style={[s.title, style]}>{children}</Text>;
export const H2 = ({ children, style }) => <Text style={[s.h2, style]}>{children}</Text>;
export const Sub = ({ children, style }) => <Text style={[s.sub, style]}>{children}</Text>;
export const Label = ({ children, style }) => <Text style={[s.label, style]}>{children}</Text>;

export function Glass({ children, style, glow }) {
  return (
    <View
      style={[
        s.glass,
        glow && { borderColor: glow + "77", shadowColor: glow, shadowOpacity: 0.55, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/* ---------- interaction ---------- */
export function Tap({ children, onPress, disabled, style, haptic = true }) {
  const sc = useRef(new Animated.Value(1)).current;
  const to = (v) => Animated.spring(sc, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 8 }).start();
  return (
    <Pressable
      disabled={disabled}
      onPressIn={() => to(0.95)}
      onPressOut={() => to(1)}
      onPress={() => {
        if (haptic) tick();
        onPress && onPress();
      }}
    >
      <Animated.View style={[style, { transform: [{ scale: sc }], opacity: disabled ? 0.45 : 1 }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function GlowButton({ title, onPress, disabled, colors = GRAD.primary, icon, pulse = false, style }) {
  const g = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!pulse) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(g, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(g, { toValue: 0, duration: 1100, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <View style={[{ marginTop: 10 }, style]}>
      {pulse && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute", left: -4, right: -4, top: -4, bottom: -4, borderRadius: 20, backgroundColor: colors[0],
            opacity: g.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.35] }),
            transform: [{ scale: g.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }],
          }}
        />
      )}
      <Tap onPress={onPress} disabled={disabled}>
        <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.btn}>
          {icon ? <Icon name={icon} size={19} color="#fff" /> : null}
          <Text style={s.btnText}>{title}</Text>
        </LinearGradient>
      </Tap>
    </View>
  );
}

export function GhostButton({ title, onPress, disabled, icon, color = C.text, style }) {
  return (
    <Tap onPress={onPress} disabled={disabled} style={[s.ghost, style]}>
      {icon ? <Icon name={icon} size={17} color={color} /> : null}
      <Text style={{ color, fontWeight: "700", fontSize: 15 }}>{title}</Text>
    </Tap>
  );
}

export function Chip({ label, active, onPress, color = C.cyan }) {
  return (
    <Tap onPress={onPress} style={[s.chip, active && { backgroundColor: color + "33", borderColor: color }]}>
      <Text style={{ color: active ? color : C.muted, fontWeight: "700" }}>{label}</Text>
    </Tap>
  );
}

export function Badge({ label, color = C.cyan, icon }) {
  return (
    <View style={[s.badge, { backgroundColor: color + "22", borderColor: color + "66" }]}>
      {icon ? <Icon name={icon} size={12} color={color} strokeWidth={2.5} /> : null}
      <Text style={{ color, fontSize: 11, fontWeight: "800", marginLeft: icon ? 4 : 0 }}>{label}</Text>
    </View>
  );
}

/* ---------- data viz ---------- */
export function Bar({ value, colors = GRAD.primary, height = 8 }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: Math.max(0, Math.min(100, value)), duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [value]);
  return (
    <View style={{ height, borderRadius: height, backgroundColor: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
      <Animated.View style={{ height, borderRadius: height, width: a.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] }) }}>
        <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderRadius: height }} />
      </Animated.View>
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
export function Ring({ value, size = 170, stroke = 13, colors = GRAD.primary, children }) {
  const id = useRef("g" + Math.random().toString(36).slice(2)).current;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: Math.max(0, Math.min(100, value)), duration: 1300, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [value]);
  const offset = a.interpolate({ inputRange: [0, 100], outputRange: [circ, 0] });
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Defs>
          <SvgGrad id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </SvgGrad>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2} cy={size / 2} r={r} stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round" fill="none"
          strokeDasharray={`${circ} ${circ}`} strokeDashoffset={offset}
        />
      </Svg>
      {children}
    </View>
  );
}

export function Counter({ value, style, suffix = "", decimals = 0 }) {
  const a = useRef(new Animated.Value(0)).current;
  const [txt, setTxt] = useState((0).toFixed(decimals));
  useEffect(() => {
    const id = a.addListener(({ value: v }) => setTxt(v.toFixed(decimals)));
    Animated.timing(a, { toValue: value, duration: 1200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => a.removeListener(id);
  }, [value]);
  return <Text style={style}>{txt}{suffix}</Text>;
}

/* ---------- celebration ---------- */
const CONFETTI = [C.cyan, C.violet, C.pink, C.green, C.amber];
export function Burst({ fire }) {
  const parts = useMemo(
    () => Array.from({ length: 22 }, (_, i) => {
      const ang = (i / 22) * Math.PI * 2 + (i % 3) * 0.2;
      return { p: new Animated.Value(0), dx: Math.cos(ang) * (110 + (i % 5) * 22), dy: Math.sin(ang) * (110 + (i % 4) * 22), color: CONFETTI[i % CONFETTI.length], size: 6 + (i % 3) * 2 };
    }),
    []
  );
  useEffect(() => {
    if (!fire) return;
    parts.forEach((x) => x.p.setValue(0));
    Animated.parallel(parts.map((x) => Animated.timing(x.p, { toValue: 1, duration: 1200, easing: Easing.out(Easing.cubic), useNativeDriver: true }))).start();
  }, [fire]);
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 120, alignItems: "center", height: 1 }}>
      {parts.map((x, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute", width: x.size, height: x.size, borderRadius: 2, backgroundColor: x.color,
            opacity: x.p.interpolate({ inputRange: [0, 0.8, 1], outputRange: [0, 1, 0] }),
            transform: [
              { translateX: x.p.interpolate({ inputRange: [0, 1], outputRange: [0, x.dx] }) },
              { translateY: x.p.interpolate({ inputRange: [0, 1], outputRange: [0, x.dy + 60] }) },
              { rotate: x.p.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 30, fontWeight: "800", color: C.text, letterSpacing: -0.5, marginBottom: 6 },
  h2: { fontSize: 19, fontWeight: "800", color: C.text, marginTop: 10, marginBottom: 10 },
  sub: { fontSize: 15, color: C.muted, lineHeight: 22, marginBottom: 14 },
  label: { fontSize: 12, fontWeight: "800", color: C.muted, letterSpacing: 1.2, textTransform: "uppercase", marginTop: 8, marginBottom: 8 },
  glass: { backgroundColor: C.glass, borderRadius: 20, borderWidth: 1, borderColor: C.border, padding: 16, marginBottom: 14 },
  btn: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", paddingVertical: 16, borderRadius: 16 },
  btnText: { color: "#fff", fontWeight: "800", fontSize: 16, letterSpacing: 0.3 },
  ghost: { flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", paddingVertical: 14, borderRadius: 16, borderWidth: 1, borderColor: C.border, backgroundColor: C.glass, marginTop: 10 },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, backgroundColor: C.glass, borderWidth: 1, borderColor: C.border, marginRight: 8, marginBottom: 8 },
  badge: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, borderWidth: 1, alignSelf: "flex-start" },
});
