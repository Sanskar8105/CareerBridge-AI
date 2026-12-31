import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, ActivityIndicator, AppState, Linking, Alert } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Screen, Title, Sub, H2, Label, Glass, GlowButton, GhostButton, Badge, Chip, Ring, Burst, Reveal, Tap, success, C, GRAD } from "../ui";
import Icon from "../components/Icon";
import { useApp } from "../AppContext";
import { addDays, dateStr } from "../theme";
import { ensureNotificationPermission, sendTestReminder, notificationsSupported } from "../notifications";

const TIMES = [[8, 0, "8:00 AM"], [12, 0, "12:00 PM"], [18, 0, "6:00 PM"], [20, 0, "8:00 PM"], [21, 30, "9:30 PM"]];
const MIN_TASK_MS = 30000; // the link must be opened and some time must pass before a task can be confirmed

function Task({ n, icon, color, title, subtitle, done, children }) {
  return (
    <Glass glow={done ? C.green : undefined} style={{ padding: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 }}>
        <View style={{ width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: (done ? C.green : color) + "26", borderWidth: 1, borderColor: (done ? C.green : color) + "88" }}>
          <Icon name={done ? "check" : icon} size={21} color={done ? C.green : color} strokeWidth={2.6} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1.2 }}>TASK {n}</Text>
          <Text style={{ color: C.text, fontWeight: "800", fontSize: 16 }}>{title}</Text>
        </View>
        {done && <Badge label="DONE" color={C.green} />}
      </View>
      <Text style={{ color: C.muted, lineHeight: 20, marginBottom: 4 }}>{subtitle}</Text>
      {!done && children}
    </Glass>
  );
}

export default function DailyScreen({ navigation }) {
  const { daily, ensureDaily, completeTask, streak, streakNow, doneToday, settings, setSettings, user, result, effective } = useApp();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [burst, setBurst] = useState(0);
  const [opened, setOpened] = useState({}); // task -> timestamp the link was opened
  const [returned, setReturned] = useState({}); // task -> user came back to the app
  const [now, setNow] = useState(Date.now());
  const wasDone = useRef(doneToday);

  const load = useCallback((force = false) => {
    setLoading(true);
    setError("");
    ensureDaily(force).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [ensureDaily]);

  useFocusEffect(useCallback(() => { if (result) load(false); }, [result]));

  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") setReturned((r) => ({ ...r, ...Object.fromEntries(Object.keys(opened).map((k) => [k, true])) }));
    });
    return () => sub.remove();
  }, [opened]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (doneToday && !wasDone.current) { setBurst((b) => b + 1); success(); }
    wasDone.current = doneToday;
  }, [doneToday]);

  const openLink = (task, url) => {
    Linking.openURL(url).then(() => setOpened((o) => ({ ...o, [task]: Date.now() }))).catch(() => Alert.alert("Could not open the link", url));
  };
  const ready = (task) => opened[task] && returned[task] && now - opened[task] >= MIN_TASK_MS;
  const wait = (task) => (opened[task] ? Math.max(0, Math.ceil((MIN_TASK_MS - (now - opened[task])) / 1000)) : null);

  const today = daily && daily.date === dateStr() ? daily : null;
  const done = today ? today.done : { watch: false, practice: false, quiz: false };
  const count = Object.values(done).filter(Boolean).length;
  const c = today?.content;

  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(new Date(), i - 6);
    return { key: dateStr(d), label: "SMTWTFS"[d.getDay()], hit: !!streak.history[dateStr(d)], isToday: i === 6 };
  });

  const toggleReminders = async () => {
    if (!settings.remindersOn && notificationsSupported) {
      const ok = await ensureNotificationPermission();
      if (!ok) Alert.alert("Notifications are off", "Allow notifications for this app in your phone settings to receive daily reminders.");
    }
    setSettings({ remindersOn: !settings.remindersOn });
  };
  const preview = async () => {
    const ok = await sendTestReminder(user.name);
    Alert.alert(ok ? "Reminder on its way" : "Couldn't send", ok ? "Lock your phone or leave the app. It arrives in about 5 seconds." : notificationsSupported ? "Notifications are not allowed for this app. Enable them in your phone settings." : "Push-style reminders are not available in Expo Go. Build a development build or APK to enable them.");
  };

  return (
    <Screen tab>
      <Burst fire={burst} />
      <Reveal>
        <Title>Daily mission</Title>
        <Sub>15 focused minutes a day. Finish all three tasks to grow your streak.</Sub>
      </Reveal>

      <Reveal delay={80}>
        <Glass glow={doneToday ? C.green : C.amber} style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <Ring value={(count / 3) * 100} size={96} stroke={9} colors={doneToday ? GRAD.good : GRAD.warn}>
            <Text style={{ color: C.text, fontWeight: "900", fontSize: 24 }}>{count}/3</Text>
          </Ring>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Icon name="flame" size={22} color={streakNow ? C.amber : C.muted} fill={streakNow ? C.amber : "none"} />
              <Text style={{ color: streakNow ? C.amber : C.muted, fontSize: 24, fontWeight: "900" }}>{streakNow} day streak</Text>
            </View>
            <Text style={{ color: C.muted, marginTop: 2 }}>Best: {streak.best} day{streak.best === 1 ? "" : "s"}</Text>
            <View style={{ flexDirection: "row", gap: 6, marginTop: 10 }}>
              {week.map((d) => (
                <View key={d.key} style={{ alignItems: "center" }}>
                  <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: d.hit ? C.amber : "rgba(255,255,255,0.07)", borderWidth: d.isToday ? 1.5 : 0, borderColor: C.cyan }}>
                    {d.hit && <Icon name="check" size={13} color="#05060f" strokeWidth={3.5} />}
                  </View>
                  <Text style={{ color: C.muted, fontSize: 10, marginTop: 3, fontWeight: "700" }}>{d.label}</Text>
                </View>
              ))}
            </View>
          </View>
        </Glass>
      </Reveal>

      {!result && <Sub>Finish your analysis first.</Sub>}
      {loading && !today && <ActivityIndicator size="large" color={C.cyan} style={{ marginVertical: 30 }} />}
      {!!error && !today && (
        <Glass glow={C.red}>
          <Text style={{ color: C.red, lineHeight: 20, marginBottom: 6 }}>{error}</Text>
          <GhostButton title="Retry" icon="refresh" onPress={() => load(true)} />
        </Glass>
      )}

      {today && c && (
        <>
          <Reveal delay={140}>
            <Label>Today's focus</Label>
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 12 }}>
              <Badge label={today.skill} color={C.cyan} />
              <Badge label={`your level ${effective[today.skill] ?? 0}/5`} color={C.violet} />
            </View>
          </Reveal>

          <Reveal delay={200}>
            <Task n={1} icon="play" color={C.red} title="Watch a lesson" done={done.watch} subtitle={`${c.video.title} (about ${c.video.minutes} min). Opens YouTube search results picked for your level.`}>
              <GlowButton title="Open YouTube" icon="external" colors={GRAD.warn} onPress={() => openLink("watch", c.video.url)} />
              <GhostButton
                title={ready("watch") ? "I watched it" : opened.watch ? (wait("watch") > 0 ? `Watch for ${wait("watch")}s more…` : "Come back to the app to confirm") : "Open the lesson first"}
                icon="check" color={C.green} disabled={!ready("watch")}
                onPress={() => completeTask("watch")}
              />
            </Task>
          </Reveal>

          <Reveal delay={260}>
            {c.practice ? (
              <Task n={2} icon="bolt" color={C.violet} title={`Practice on ${c.practice.name}`} done={done.practice} subtitle={`${c.practice.note}. Spend about ${c.practice.minutes} minutes practicing ${today.skill}.`}>
                <GlowButton title={`Open ${c.practice.name}`} icon="external" colors={GRAD.hot} onPress={() => openLink("practice", c.practice.url)} />
                <GhostButton
                  title={ready("practice") ? "I practiced" : opened.practice ? (wait("practice") > 0 ? `Practice for ${wait("practice")}s more…` : "Come back to the app to confirm") : "Open the app first"}
                  icon="check" color={C.green} disabled={!ready("practice")}
                  onPress={() => completeTask("practice")}
                />
              </Task>
            ) : null}
          </Reveal>

          <Reveal delay={320}>
            <Task n={3} icon="spark" color={C.cyan} title="Quick quiz" done={done.quiz} subtitle={`3 questions on ${today.skill}. ${today.quizScore ? `Score: ${today.quizScore}` : "Score at least 2 out of 3 to complete the task."}`}>
              <GlowButton title="Start quiz" icon="spark" onPress={() => navigation.navigate("Quiz", { mode: "daily" })} />
            </Task>
          </Reveal>
        </>
      )}

      <Reveal delay={380}>
        <H2>Reminders</H2>
        <Glass>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
              <Icon name="bell" size={20} color={C.cyan} />
              <Text style={{ color: C.text, fontWeight: "700", flex: 1 }}>Nudge me if I skip a day</Text>
            </View>
            <Chip label={settings.remindersOn ? "ON" : "OFF"} active={settings.remindersOn} onPress={toggleReminders} color={C.green} />
          </View>
          {!notificationsSupported && (
            <Text style={{ color: C.amber, fontSize: 13, lineHeight: 19, marginTop: 10 }}>
              Phone notifications aren't available in Expo Go. Everything else works, and you'll still see the missed-day banner here and on Home. Use a development build or APK for real reminders.
            </Text>
          )}
          {settings.remindersOn && notificationsSupported && (
            <>
              <Label style={{ marginTop: 12 }}>Remind me at</Label>
              <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                {TIMES.map(([h, m, lbl]) => <Chip key={lbl} label={lbl} active={settings.hour === h && settings.minute === m} onPress={() => setSettings({ hour: h, minute: m })} />)}
              </View>
              <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19 }}>If today's mission isn't finished by then, you'll get a notification. It's skipped automatically on days you finish.</Text>
              <GhostButton title="Send me a test reminder" icon="bell" color={C.cyan} onPress={preview} />
            </>
          )}
        </Glass>
      </Reveal>
    </Screen>
  );
}
