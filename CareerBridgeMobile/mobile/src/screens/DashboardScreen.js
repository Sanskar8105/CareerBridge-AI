import React from "react";
import { View, Text } from "react-native";
import { Screen, Title, Sub, H2, Glass, GlowButton, GhostButton, Badge, Bar, Ring, Counter, Reveal, Tap, C, GRAD } from "../ui";
import Icon from "../components/Icon";
import { useApp } from "../AppContext";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

export default function DashboardScreen({ navigation }) {
  const { result, user, readiness, tests, profile, streakNow, streakBroken, doneToday, flow } = useApp();

  if (!result) {
    return (
      <Screen tab>
        <Title>Welcome</Title>
        <Sub>Complete your skill analysis to see your dashboard.</Sub>
        <GlowButton title="Start" onPress={() => navigation.navigate("Setup")} />
      </Screen>
    );
  }

  const core = [...result.strengths, ...result.skillGaps];
  const isVerified = (skill) => tests[skill] && tests[skill].claimed === profile.skills[skill] && tests[skill].verifiedLevel >= tests[skill].claimed;
  const verifiedCount = core.filter((c) => isVerified(c.skill)).length;
  const color = readiness >= 75 ? GRAD.good : readiness >= 40 ? GRAD.primary : GRAD.warn;
  const weeksLeft = flow.filter((n) => !n.done).reduce((a, n) => a + (Number(n.weeks) || 0), 0);

  return (
    <Screen tab>
      <Reveal>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ color: C.muted, fontWeight: "700" }}>{greeting()}</Text>
            <Title style={{ marginBottom: 0 }}>{user.name ? user.name.split(" ")[0] : "there"} 👋</Title>
          </View>
          <Tap onPress={() => navigation.navigate("Daily")} style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, backgroundColor: streakNow > 0 ? "rgba(251,191,36,0.15)" : C.glass, borderWidth: 1, borderColor: streakNow > 0 ? C.amber : C.border }}>
            <Icon name="flame" size={20} color={streakNow > 0 ? C.amber : C.muted} fill={streakNow > 0 ? C.amber : "none"} />
            <Text style={{ color: streakNow > 0 ? C.amber : C.muted, fontWeight: "900", fontSize: 18 }}>{streakNow}</Text>
          </Tap>
        </View>
      </Reveal>

      {streakBroken && !doneToday && (
        <Reveal delay={60}>
          <Glass glow={C.red} style={{ marginTop: 14 }}>
            <Text style={{ color: C.red, fontWeight: "900", fontSize: 16 }}>You missed a day 💔</Text>
            <Text style={{ color: C.muted, marginTop: 4, lineHeight: 20 }}>Your streak was reset because yesterday's mission wasn't completed. Finish today's mission to start a new one.</Text>
          </Glass>
        </Reveal>
      )}

      <Reveal delay={100}>
        <Glass glow={doneToday ? C.green : C.cyan} style={{ marginTop: 14, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: doneToday ? C.green : C.cyan, fontWeight: "900", letterSpacing: 1.2, fontSize: 12 }}>{doneToday ? "TODAY'S MISSION COMPLETE" : "TODAY'S MISSION"}</Text>
            <Text style={{ color: C.text, fontWeight: "800", fontSize: 16, marginTop: 4 }}>{doneToday ? "Streak extended. See you tomorrow!" : "Watch · Practice · Quiz (about 15 min)"}</Text>
          </View>
          {!doneToday && <GlowButton title="Start" pulse onPress={() => navigation.navigate("Daily")} style={{ marginTop: 0, width: 96 }} />}
        </Glass>
      </Reveal>

      <Reveal delay={140}>
        <Tap onPress={() => navigation.navigate("AI")}>
          <Glass glow={C.violet} style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <Icon name="cpu" size={30} color={C.violet} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.violet, fontWeight: "900", letterSpacing: 1.2, fontSize: 12 }}>AI LAB</Text>
              <Text style={{ color: C.text, fontWeight: "800", fontSize: 15, marginTop: 3 }}>Mentor chat, AI roadmap, resume analyzer and ML predictions</Text>
            </View>
            <Icon name="external" size={18} color={C.muted} />
          </Glass>
        </Tap>
      </Reveal>

      <Reveal delay={180}>
        <Glass style={{ alignItems: "center", paddingVertical: 24 }}>
          <Text style={{ color: C.muted, fontWeight: "800", letterSpacing: 1.2, fontSize: 12, marginBottom: 14 }}>{result.career.toUpperCase()} READINESS</Text>
          <Ring value={readiness} colors={color} size={190} stroke={15}>
            <Counter value={readiness} decimals={1} suffix="%" style={{ color: C.text, fontSize: 40, fontWeight: "900" }} />
            <Text style={{ color: C.muted, fontWeight: "700" }}>job ready</Text>
          </Ring>
          <View style={{ flexDirection: "row", marginTop: 18, gap: 10 }}>
            <Badge label={`${verifiedCount}/${core.length} skills verified`} color={verifiedCount ? C.green : C.amber} icon="shield" />
            <Badge label={`~${weeksLeft} weeks left`} color={C.violet} icon="clock" />
          </View>
        </Glass>
      </Reveal>

      <Reveal delay={260}>
        <H2>Best matching careers (formula)</H2>
        <Glass>
          {result.recommendedCareers.map((c, i) => (
            <View key={c.career} style={{ marginBottom: i < result.recommendedCareers.length - 1 ? 12 : 0 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
                <Text style={{ color: C.text, fontWeight: "700" }}>{c.career}</Text>
                <Text style={{ color: C.cyan, fontWeight: "800" }}>{c.match}%</Text>
              </View>
              <Bar value={c.match} />
            </View>
          ))}
        </Glass>
      </Reveal>

      {result.strengths.length > 0 && (
        <Reveal delay={320}>
          <H2>Strengths</H2>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {result.strengths.map((s) => <Badge key={s.skill} label={`${s.skill} ${s.currentLevel}/5`} color={C.green} icon={isVerified(s.skill) ? "shield" : undefined} />)}
          </View>
        </Reveal>
      )}

      <Reveal delay={380}>
        <H2>Skill gaps</H2>
        {result.skillGaps.length === 0 && <Sub>No gaps. You meet every requirement for this role!</Sub>}
        {result.skillGaps.map((g) => (
          <Glass key={g.skill} style={{ padding: 14, marginBottom: 10 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <Text style={{ color: C.text, fontWeight: "800", fontSize: 15 }}>{g.skill}</Text>
              <Text style={{ color: C.amber, fontWeight: "800" }}>{g.currentLevel}/5 → {g.targetLevel}/5</Text>
            </View>
            <Bar value={(g.currentLevel / g.targetLevel) * 100} colors={GRAD.warn} />
          </Glass>
        ))}
      </Reveal>

      <Reveal delay={440}>
        <Glass glow={C.pink}>
          <Text style={{ color: C.pink, fontWeight: "900", letterSpacing: 1.2, fontSize: 12 }}>CAPSTONE PROJECT</Text>
          <Text style={{ color: C.text, marginTop: 6, lineHeight: 21, fontSize: 15 }}>{result.suggestedProject}</Text>
        </Glass>
        <GhostButton title="Try another career" icon="refresh" onPress={() => navigation.navigate("CareerSelect")} />
        <GhostButton title="Edit my skills" icon="edit" onPress={() => navigation.navigate("Setup", { edit: true })} />
      </Reveal>
    </Screen>
  );
}
