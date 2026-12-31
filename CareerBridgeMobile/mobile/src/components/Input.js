import React, { useState } from "react";
import { TextInput, View, StyleSheet } from "react-native";
import { C } from "../theme";

// IMPORTANT: the view hierarchy around the TextInput must never change when it gains focus.
// Toggling shadow/elevation on a parent makes Android re-create that view, which steals focus and
// closes the keyboard instantly. So the focus glow is a separate sibling whose only change is its opacity.
export default function Input({ style, ...props }) {
  const [focus, setFocus] = useState(false);
  const flat = StyleSheet.flatten(style) || {};
  const { marginTop, marginBottom = 12, marginHorizontal, marginLeft, marginRight, ...inner } = flat;
  return (
    <View collapsable={false} style={{ marginTop, marginBottom, marginHorizontal, marginLeft, marginRight }}>
      <View
        pointerEvents="none"
        collapsable={false}
        style={{ position: "absolute", left: -3, right: -3, top: -3, bottom: -3, borderRadius: 19, backgroundColor: C.cyan, opacity: focus ? 0.2 : 0 }}
      />
      <View
        collapsable={false}
        style={[{ borderRadius: 16, borderWidth: 1.5, borderColor: focus ? C.cyan : C.border, backgroundColor: C.glass, paddingHorizontal: 16 }, inner]}
      >
        <TextInput
          placeholderTextColor="#5d6590"
          selectionColor={C.cyan}
          style={{ color: C.text, fontSize: 16, paddingVertical: 14 }}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          {...props}
        />
      </View>
    </View>
  );
}
