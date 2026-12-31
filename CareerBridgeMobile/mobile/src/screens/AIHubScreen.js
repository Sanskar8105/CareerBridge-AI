import React from "react";
import { View, Text } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Screen, Title, Sub, H2, Glass, Reveal, Tap, Badge, C, GRAD } from "../ui";
import Icon from "../components/Icon";
import { TechBadge, useAIStatus } from "../components/AIBits";

const FEATURES = [
  { key: "AIMentor", icon: "chat", title: "AI Mentor", desc: "Chat with an LLM that knows your skill gaps, readiness and streak.", tags: ["LLM"], colors: GRAD.primary },
  { key: "AIRoadmap", icon: "map", title: "AI Roadmap", desc: "An LLM writes a personal study plan. Compare it with the rule-based one and apply it.", tags: ["LLM"], colors: GRAD.hot },
  { key: "Resume", icon: "file", title: "Resume Analyzer", desc: "Paste or upload a resume. The LLM extracts skills and an ML matcher cross-checks them.", tags: ["LLM", "ML"], colors: GRAD.good },
  { key: "MLInsights", icon: "chart", title: "ML Insights", desc: "Career prediction, dropout risk and the model cards, all from trained scikit-learn models.", tags: ["ML"], colors: GRAD.warn },
];

export default function AIHubScreen({ navigation }) {
  const { status, error, reload } = useAIStatus();
  const llm = status && status.llm;
  const ml = status && status.ml;

  return (
    <Screen tab>
      <Reveal>
        <Title>AI Lab</Title>
        <Sub>Everything on this tab is powered by a real LLM API or a trained machine-learning model, and each result says which one.</Sub>
      </Reveal>

      <Reveal delay={80}>
        <Glass glow={llm && llm.configured ? C.green : C.amber}>
          <Text style={{ color: C.muted, fontWeight: "800", letterSpacing: 1.2, fontSize: 12, marginBottom: 10 }}>ENGINE STATUS</Text>
          {error ? (
            <>
              <Text style={{ color: C.red, lineHeight: 20 }}>{error}</Text>
              <Tap onPress={reload} style={{ marginTop: 10 }}><Text style={{ color: C.cyan, fontWeight: "800" }}>Retry</Text></Tap>
            </>
          ) : !status ? (
            <Text style={{ color: C.muted }}>Checking…</Text>
          ) : (
            <>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {llm.configured
                  ? <Badge icon="spark" color={C.green} label={`LLM READY · ${llm.provider} · ${llm.model}`} />
                  : <Badge icon="lock" color={C.amber} label="LLM: NO API KEY" />}
                <Badge icon="chart" color={ml.ready ? C.green : C.amber} label={ml.ready ? `ML READY · ${ml.models.length} models` : "ML LOADING"} />
              </View>
              {!llm.configured && (
                <Text style={{ color: C.muted, lineHeight: 20, marginTop: 10 }}>
                  The LLM features need an API key. Copy <Text style={{ color: C.cyan }}>ai-service/.env.example</Text> to <Text style={{ color: C.cyan }}>.env</Text>, add your key, and restart the AI service. ML features already work.
                </Text>
              )}
            </>
          )}
        </Glass>
      </Reveal>

      {FEATURES.map((f, i) => (
        <Reveal key={f.key} delay={140 + i * 70}>
          <Tap onPress={() => navigation.navigate(f.key)}>
            <Glass style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <LinearGradient colors={f.colors} style={{ width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" }}>
                <Icon name={f.icon} size={24} color="#fff" />
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontWeight: "800", color: C.text }}>{f.title}</Text>
                <Text style={{ color: C.muted, marginTop: 3, lineHeight: 19 }}>{f.desc}</Text>
                <View style={{ flexDirection: "row", gap: 6, marginTop: 8 }}>
                  {f.tags.map((t) => <TechBadge key={t} kind={t} />)}
                </View>
              </View>
              <Icon name="external" size={18} color={C.muted} />
            </Glass>
          </Tap>
        </Reveal>
      ))}

      <Reveal delay={460}>
        <H2>How it works</H2>
        <Glass>
          <Text style={{ color: C.muted, lineHeight: 21 }}>
            App → Express backend → FastAPI AI service →{"\n"}
            <Text style={{ color: C.violet, fontWeight: "800" }}>LLM API</Text> (Anthropic / OpenAI / Gemini) and{"\n"}
            <Text style={{ color: C.green, fontWeight: "800" }}>scikit-learn models</Text> (RandomForest, LogisticRegression, TF-IDF).
          </Text>
        </Glass>
      </Reveal>
    </Screen>
  );
}
