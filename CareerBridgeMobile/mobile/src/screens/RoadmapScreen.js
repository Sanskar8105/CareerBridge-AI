import React, { useEffect, useRef, useState } from "react";
import { View, Text, Animated, Easing, Modal, KeyboardAvoidingView, Platform, Alert, Linking, ScrollView, Pressable } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Line, Path } from "react-native-svg";
import { Screen, Title, Sub, Glass, GlowButton, GhostButton, Badge, Reveal, Tap, Chip, tick, success, C, GRAD } from "../ui";
import Input from "../components/Input";
import Icon from "../components/Icon";
import { useApp } from "../AppContext";

const AnimatedLine = Animated.createAnimatedComponent(Line);

/* ---------- flowchart pieces ---------- */
function Connector({ onAdd }) {
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(o, { toValue: -11, duration: 800, easing: Easing.linear, useNativeDriver: false }));
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <View style={{ alignItems: "center", height: 60, justifyContent: "center" }}>
      <Svg width={24} height={60}>
        <AnimatedLine x1={12} y1={0} x2={12} y2={48} stroke={C.cyan} strokeWidth={2.5} strokeDasharray="6 5" strokeDashoffset={o} strokeLinecap="round" />
        <Path d="M5 46 L12 57 L19 46" stroke={C.cyan} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
      {onAdd && (
        <Tap onPress={onAdd} style={{ position: "absolute", right: "24%", top: 14, width: 30, height: 30, borderRadius: 15, backgroundColor: "rgba(34,211,238,0.18)", borderWidth: 1, borderColor: C.cyan, alignItems: "center", justifyContent: "center" }}>
          <Icon name="plus" size={16} color={C.cyan} strokeWidth={3} />
        </Tap>
      )}
    </View>
  );
}

function Terminator({ label, sub, colors }) {
  return (
    <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ alignSelf: "center", paddingVertical: 14, paddingHorizontal: 30, borderRadius: 40, alignItems: "center", shadowColor: colors[0], shadowOpacity: 0.7, shadowRadius: 16, elevation: 10 }}>
      <Text style={{ color: "#fff", fontWeight: "900", letterSpacing: 1.5 }}>{label}</Text>
      {sub ? <Text style={{ color: "rgba(255,255,255,0.85)", fontSize: 12, marginTop: 2 }}>{sub}</Text> : null}
    </LinearGradient>
  );
}

function NodeCard({ node, index, status, verified, onOpen, onToggle }) {
  const glow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (status !== "current") return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(glow, { toValue: 1, duration: 1000, useNativeDriver: true }),
      Animated.timing(glow, { toValue: 0, duration: 1000, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [status]);

  const accent = status === "done" ? C.green : node.type === "project" ? C.pink : node.type === "custom" ? C.violet : status === "current" ? C.cyan : "#6c7399";
  const dashed = node.type === "custom";
  return (
    <Reveal delay={Math.min(index, 8) * 70}>
      <View>
        {status === "current" && (
          <Animated.View pointerEvents="none" style={{ position: "absolute", left: -5, right: -5, top: -5, bottom: -5, borderRadius: 24, backgroundColor: C.cyan, opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.06, 0.25] }) }} />
        )}
        <Tap onPress={onOpen}>
          <View style={{ borderRadius: node.type === "project" ? 28 : 18, borderWidth: 1.5, borderStyle: dashed ? "dashed" : "solid", borderColor: accent + (status === "locked" ? "66" : "cc"), backgroundColor: "rgba(255,255,255,0.06)", padding: 14, flexDirection: "row", alignItems: "center", gap: 12, opacity: status === "done" ? 0.8 : 1 }}>
            <Tap onPress={onToggle} haptic={false} style={{ width: 36, height: 36, borderRadius: node.type === "project" ? 18 : 11, borderWidth: 2, borderColor: accent, backgroundColor: status === "done" ? accent : "transparent", alignItems: "center", justifyContent: "center" }}>
              {status === "done" ? <Icon name="check" size={20} color="#05060f" strokeWidth={3.5} /> : <Text style={{ color: accent, fontWeight: "900" }}>{index + 1}</Text>}
            </Tap>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 3 }}>
                {status === "current" && <Badge label="CURRENT" color={C.cyan} />}
                {node.type === "project" && <Badge label="PROJECT" color={C.pink} />}
                {node.type === "custom" && <Badge label="CUSTOM" color={C.violet} />}
                {node.skill && verified === "ok" && <Badge label="VERIFIED" color={C.green} icon="shield" />}
                {node.skill && verified === "low" && <Badge label="ADJUSTED" color={C.red} />}
              </View>
              <Text style={{ color: C.text, fontWeight: "800", fontSize: 16, textDecorationLine: status === "done" ? "line-through" : "none" }}>{node.title}</Text>
              {!!node.detail && <Text numberOfLines={2} style={{ color: C.muted, marginTop: 3, fontSize: 13, lineHeight: 18 }}>{node.detail}</Text>}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 6 }}>
                <Icon name="clock" size={13} color={C.muted} />
                <Text style={{ color: C.muted, fontSize: 12, fontWeight: "700" }}>{node.weeks} week{node.weeks === 1 ? "" : "s"}</Text>
                {!!node.note && <Text style={{ color: C.amber, fontSize: 12, fontWeight: "700" }}>  •  has notes</Text>}
              </View>
            </View>
            <Icon name="edit" size={16} color={C.muted} />
          </View>
        </Tap>
      </View>
    </Reveal>
  );
}

function Decision({ readiness }) {
  const ok = readiness >= 75;
  const col = ok ? C.green : C.amber;
  return (
    <View style={{ alignItems: "center", height: 150, justifyContent: "center" }}>
      <View style={{ width: 92, height: 92, borderWidth: 2, borderColor: col, backgroundColor: col + "22", borderRadius: 14, transform: [{ rotate: "45deg" }], shadowColor: col, shadowOpacity: 0.7, shadowRadius: 14, elevation: 8 }} />
      <View style={{ position: "absolute", alignItems: "center", width: 120 }}>
        <Text style={{ color: col, fontWeight: "900", fontSize: 20 }}>{readiness}%</Text>
        <Text style={{ color: C.text, fontSize: 11, fontWeight: "700", textAlign: "center" }}>Ready{"\n"}(75%+)?</Text>
      </View>
      <Text style={{ position: "absolute", right: 14, top: 62, color: C.amber, fontWeight: "800", fontSize: 12 }}>NO ↻ revise</Text>
      <Text style={{ position: "absolute", left: "50%", marginLeft: 52, bottom: 2, color: C.green, fontWeight: "800", fontSize: 12 }}>YES ↓</Text>
    </View>
  );
}

/* ---------- editor sheet ---------- */
function Editor({ node, index, total, onClose }) {
  const { updateNode, removeNode, moveNode, toggleNode } = useApp();
  const [title, setTitle] = useState(node.title);
  const [detail, setDetail] = useState(node.detail);
  const [note, setNote] = useState(node.note);
  const [weeks, setWeeks] = useState(node.weeks);

  const save = () => {
    updateNode(node.id, { title: title.trim() || "Untitled step", detail: detail.trim(), note: note.trim(), weeks });
    onClose();
  };
  const del = () =>
    Alert.alert("Delete this step?", `"${node.title}" will be removed from your roadmap.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => { removeNode(node.id); onClose(); } },
    ]);
  const find = () => Linking.openURL("https://www.youtube.com/results?search_query=" + encodeURIComponent(`${node.skill || title} tutorial`)).catch(() => {});

  return (
    <Modal visible transparent animationType="slide" onRequestClose={save}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" }}>
        <Pressable style={{ flex: 1 }} onPress={save} />
        <View style={{ backgroundColor: "#0d1030", borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: C.border, padding: 20, paddingBottom: 30, maxHeight: "88%" }}>
          <View style={{ alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: C.border, marginBottom: 14 }} />
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text style={{ color: C.text, fontSize: 20, fontWeight: "900", marginBottom: 12 }}>Edit step {index + 1}</Text>
            <Input placeholder="Step title" value={title} onChangeText={setTitle} />
            <Input placeholder="What will you do?" value={detail} onChangeText={setDetail} multiline style={{ minHeight: 70 }} />
            <Input placeholder="Your notes (links, reminders…)" value={note} onChangeText={setNote} multiline />
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <Text style={{ color: C.muted, fontWeight: "800" }}>DURATION</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                <Tap onPress={() => setWeeks((w) => Math.max(1, w - 1))} style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: C.glass, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: C.text, fontSize: 22, fontWeight: "800" }}>−</Text>
                </Tap>
                <Text style={{ color: C.cyan, fontWeight: "900", fontSize: 18, minWidth: 80, textAlign: "center" }}>{weeks} week{weeks === 1 ? "" : "s"}</Text>
                <Tap onPress={() => setWeeks((w) => Math.min(52, w + 1))} style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: C.glass, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: C.text, fontSize: 22, fontWeight: "800" }}>+</Text>
                </Tap>
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <GhostButton style={{ flex: 1 }} title="Move up" icon="up" disabled={index === 0} onPress={() => { moveNode(node.id, -1); onClose(); }} />
              <GhostButton style={{ flex: 1 }} title="Move down" icon="down" disabled={index === total - 1} onPress={() => { moveNode(node.id, 1); onClose(); }} />
            </View>
            {(node.skill || node.type === "custom") && <GhostButton title="Find videos for this step" icon="play" color={C.cyan} onPress={find} />}
            <GhostButton title={node.done ? "Mark as not done" : "Mark as done"} icon="check" color={C.green} onPress={() => { toggleNode(node.id); if (!node.done) success(); onClose(); }} />
            <GhostButton title="Delete step" icon="trash" color={C.red} onPress={del} />
            <GlowButton title="Save changes" onPress={save} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/* ---------- screen ---------- */
export default function RoadmapScreen({ navigation }) {
  const { flow, result, tests, profile, career, readiness, addNode, toggleNode, resetFlow } = useApp();
  const [editing, setEditing] = useState(null);

  if (!result) {
    return (
      <Screen tab>
        <Title>Roadmap</Title>
        <Sub>Finish your analysis to generate your flowchart.</Sub>
        <GlowButton title="Start analysis" onPress={() => navigation.navigate("Setup")} />
      </Screen>
    );
  }

  const firstOpen = flow.findIndex((n) => !n.done);
  const doneCount = flow.filter((n) => n.done).length;
  const weeksLeft = flow.filter((n) => !n.done).reduce((a, n) => a + (Number(n.weeks) || 0), 0);
  const verifiedState = (n) => {
    const t = n.skill && tests[n.skill];
    if (!t || t.claimed !== profile.skills[n.skill]) return null;
    return t.verifiedLevel >= t.claimed ? "ok" : "low";
  };
  const editIndex = editing ? flow.findIndex((n) => n.id === editing) : -1;

  const insert = (at) => {
    const id = addNode(at, {});
    setEditing(id);
  };
  const regenerate = () =>
    Alert.alert("Reset roadmap?", "This replaces your flowchart with the rule-based plan computed from your skill gaps. (To get an LLM-written plan, use Generate with AI.)", [
      { text: "Cancel", style: "cancel" },
      { text: "Reset", style: "destructive", onPress: resetFlow },
    ]);

  return (
    <>
      <Screen tab>
        <Reveal>
          <Title>Your roadmap</Title>
          <Sub>Tap a step to edit it, tap the circle to complete it, and tap + on an arrow to add a step.</Sub>
        </Reveal>
        <Reveal delay={80}>
          <Glass style={{ flexDirection: "row", justifyContent: "space-around" }}>
            {[[`${doneCount}/${flow.length}`, "steps done"], [weeksLeft, "weeks left"], [`${readiness}%`, "ready"]].map(([v, l]) => (
              <View key={l} style={{ alignItems: "center" }}>
                <Text style={{ color: C.cyan, fontSize: 22, fontWeight: "900" }}>{v}</Text>
                <Text style={{ color: C.muted, fontSize: 12, fontWeight: "700" }}>{l}</Text>
              </View>
            ))}
          </Glass>
        </Reveal>

        <Terminator label="START" sub="You are here" colors={GRAD.primary} />
        <Connector onAdd={() => insert(0)} />
        {flow.map((n, i) => {
          const status = n.done ? "done" : i === firstOpen ? "current" : "locked";
          return (
            <View key={n.id}>
              <NodeCard node={n} index={i} status={status} verified={verifiedState(n)} onOpen={() => setEditing(n.id)} onToggle={() => { toggleNode(n.id); if (!n.done) success(); }} />
              <Connector onAdd={() => insert(i + 1)} />
            </View>
          );
        })}
        <Decision readiness={readiness} />
        <Connector />
        <Terminator label="JOB READY" sub={career} colors={GRAD.good} />

        <GhostButton title="Generate with AI (LLM)" icon="spark" color={C.violet} onPress={() => navigation.navigate("AIRoadmap")} style={{ marginTop: 28 }} />
        <GhostButton title="Reset to rule-based plan" icon="refresh" onPress={regenerate} />
      </Screen>
      {editing && editIndex >= 0 && <Editor key={editing} node={flow[editIndex]} index={editIndex} total={flow.length} onClose={() => setEditing(null)} />}
    </>
  );
}
