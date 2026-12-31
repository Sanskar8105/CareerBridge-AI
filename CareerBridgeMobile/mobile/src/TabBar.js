import React, { useEffect, useRef } from "react";
import { View, Text, Animated, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Icon from "./components/Icon";
import { C } from "./theme";
import { useApp } from "./AppContext";
import { tick } from "./ui";

const ICONS = { Home: "home", Roadmap: "map", Daily: "bolt", AI: "cpu", Verify: "shield", Me: "user" };

function Item({ name, focused, onPress, badge }) {
  const a = useRef(new Animated.Value(focused ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: focused ? 1 : 0, useNativeDriver: true, friction: 6, tension: 120 }).start();
  }, [focused]);
  return (
    <Pressable onPress={() => { tick(); onPress(); }} style={{ flex: 1, alignItems: "center", paddingVertical: 8 }}>
      <Animated.View style={{ transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) }] }}>
        <Icon name={ICONS[name]} size={24} color={focused ? C.cyan : C.muted} strokeWidth={focused ? 2.5 : 2} />
        {badge && <View style={{ position: "absolute", right: -4, top: -2, width: 9, height: 9, borderRadius: 5, backgroundColor: C.red, borderWidth: 1.5, borderColor: "#0d1030" }} />}
      </Animated.View>
      <Animated.Text style={{ color: C.cyan, fontSize: 10, fontWeight: "800", marginTop: 2, opacity: a, transform: [{ scale: a }] }}>{name}</Animated.Text>
      <Animated.View style={{ position: "absolute", bottom: 2, width: 18, height: 3, borderRadius: 2, backgroundColor: C.cyan, opacity: a, shadowColor: C.cyan, shadowOpacity: 1, shadowRadius: 6 }} />
    </Pressable>
  );
}

export default function TabBar({ state, navigation }) {
  const insets = useSafeAreaInsets();
  const { doneToday, result } = useApp();
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 14, right: 14, bottom: Math.max(insets.bottom, 10) }}>
      <View style={{ flexDirection: "row", backgroundColor: "rgba(13,16,48,0.94)", borderRadius: 26, borderWidth: 1, borderColor: C.border, paddingHorizontal: 6, shadowColor: C.cyan, shadowOpacity: 0.25, shadowRadius: 20, elevation: 16 }}>
        {state.routes.map((route, i) => {
          const focused = state.index === i;
          return (
            <Item
              key={route.key}
              name={route.name}
              focused={focused}
              badge={route.name === "Daily" && !!result && !doneToday}
              onPress={() => {
                const e = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!focused && !e.defaultPrevented) navigation.navigate(route.name);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}
