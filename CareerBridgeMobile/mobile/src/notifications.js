import { Platform } from "react-native";
import { dateStr } from "./theme";

const CHANNEL = "daily-missions";
const PREFIX = "cb-daily-";

// expo-notifications needs native code that Expo Go does not include (it crashes at import with
// "Cannot find native module 'ExpoTopicSubscriptionModule'"). Load it defensively so the app still
// runs in Expo Go; reminders then switch on automatically in a development build or APK.
let Notifications = null;
try {
  Notifications = require("expo-notifications");
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
} catch (e) {
  Notifications = null;
}

export const notificationsSupported = !!Notifications;

export async function ensureNotificationPermission() {
  if (!Notifications) return false;
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: "Daily missions",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#22d3ee",
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
    return status === "granted";
  } catch {
    return false;
  }
}

function message(i, name, streak) {
  const who = name ? name.split(" ")[0] : "there";
  if (i === 0) {
    return {
      title: `${who}, you haven't done today's mission yet`,
      body: streak > 0 ? `Your ${streak}-day streak ends at midnight. 15 minutes is all it takes.` : "Start a new streak today: one video, one practice, one quick quiz.",
    };
  }
  const pool = [
    { title: `${who}, your career plan misses you`, body: "Today's mission is ready. Keep the momentum going." },
    { title: "Small steps, big career", body: "Watch, practice, quiz. Fifteen minutes and you're done for today." },
    { title: `Don't break the chain, ${who}`, body: "A quick daily mission keeps your streak alive." },
  ];
  return pool[i % pool.length];
}

// Schedules a reminder at the chosen time for each of the next 7 days. Today's reminder is skipped
// once the daily mission is finished. The app re-runs this on every open and after each completion,
// so a day the user skips always ends with a "you haven't done today's tasks" notification.
export async function scheduleReminders({ enabled, hour, minute, name, streak, doneToday }) {
  if (!Notifications) return 0;
  try {
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      existing.filter((n) => String(n.identifier).startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
    );
    if (!enabled) return 0;
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") return 0;

    const now = new Date();
    let count = 0;
    for (let i = 0; i < 7; i++) {
      const when = new Date();
      when.setDate(when.getDate() + i);
      when.setHours(hour, minute, 0, 0);
      if (when <= now) continue;
      if (i === 0 && doneToday) continue;
      const { title, body } = message(i, name, streak);
      await Notifications.scheduleNotificationAsync({
        identifier: PREFIX + dateStr(when),
        content: { title, body, sound: true },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: CHANNEL },
      });
      count++;
    }
    return count;
  } catch {
    return 0; // notifications must never crash the app (for example, limited support inside Expo Go)
  }
}

// Lets the user preview what a reminder looks like (fires in 5 seconds).
export async function sendTestReminder(name) {
  if (!Notifications) return false;
  try {
    const ok = await ensureNotificationPermission();
    if (!ok) return false;
    const { title, body } = message(0, name, 3);
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL },
    });
    return true;
  } catch {
    return false;
  }
}
