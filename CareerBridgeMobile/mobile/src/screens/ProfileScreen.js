import React, { useState } from "react";
import { View, Text, Alert } from "react-native";
import { Screen, Title, Sub, Label, Glass, GlowButton, Chip, Reveal, Tap, C, GRAD } from "../ui";
import Input from "../components/Input";
import { useApp } from "../AppContext";
import { SKILLS } from "../config";

const NAMES = ["None", "Beginner", "Basic", "Intermediate", "Advanced", "Expert"];
const COLORS = [C.muted, C.red, C.amber, C.cyan, C.violet, C.green];

function LevelPicker({ value, onChange }) {
  return (
    <View style={{ flexDirection: "row", gap: 6 }}>
      {[0, 1, 2, 3, 4, 5].map((l) => {
        const on = l <= value && value > 0;
        const col = COLORS[value];
        return (
          <Tap key={l} onPress={() => onChange(l)} style={{ flex: 1, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? col : C.border, backgroundColor: on ? col + "44" : C.glass }}>
            <Text style={{ color: on ? col : C.muted, fontWeight: "800", fontSize: 13 }}>{l}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

export default function ProfileScreen({ navigation, route }) {
  const edit = !!route.params?.edit;
  const { profile, setProfile, user } = useApp();
  const [education, setEducation] = useState(profile.education);
  const [experience, setExperience] = useState(profile.experience);
  const [hours, setHours] = useState(profile.hoursPerDay);
  const [skills, setSkills] = useState(profile.skills);

  const rated = Object.values(skills).filter((v) => v > 0).length;

  const next = () => {
    if (!education.trim()) return Alert.alert("Missing education", "Please enter your education.");
    if (rated === 0) return Alert.alert("No skills", "Rate at least one skill above 0.");
    setProfile({ name: user.name, education: education.trim(), experience, hoursPerDay: hours, skills });
    // When editing, keep the user's custom roadmap and only refresh the analysis.
    if (edit) navigation.navigate("Analysis", { keepFlow: true });
    else navigation.navigate("CareerSelect");
  };

  return (
    <Screen>
      <Reveal>
        <Title>Your skills</Title>
        <Sub>Be honest: you can take a short test on any skill later, and the verified level is what counts.</Sub>
      </Reveal>
      <Reveal delay={80}>
        <Input placeholder="Education (e.g. B.Tech CSE)" value={education} onChangeText={setEducation} />
        <Label>Experience</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {["Beginner", "Intermediate", "Advanced"].map((e) => <Chip key={e} label={e} active={experience === e} onPress={() => setExperience(e)} />)}
        </View>
        <Label>Study hours per day</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {[1, 2, 3, 4].map((h) => <Chip key={h} label={`${h}h`} active={hours === h} onPress={() => setHours(h)} color={C.violet} />)}
        </View>
      </Reveal>
      <Label>Rate each skill  ·  {rated} selected</Label>
      {SKILLS.map((sk, i) => {
        const v = skills[sk] || 0;
        return (
          <Reveal key={sk} delay={Math.min(i, 8) * 50}>
            <Glass glow={v > 0 ? COLORS[v] : undefined} style={{ padding: 14, marginBottom: 10 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
                <Text style={{ color: C.text, fontWeight: "800", fontSize: 16 }}>{sk}</Text>
                <Text style={{ color: COLORS[v], fontWeight: "800" }}>{NAMES[v]}</Text>
              </View>
              <LevelPicker value={v} onChange={(l) => setSkills((p) => ({ ...p, [sk]: l }))} />
            </Glass>
          </Reveal>
        );
      })}
      <GlowButton title={edit ? "Save and re-analyze" : "Choose career"} onPress={next} />
    </Screen>
  );
}
