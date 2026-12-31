import React, { useState } from "react";
import { View, Text, Alert } from "react-native";
import { Screen, Title, Sub, GlowButton, Reveal, Glass, C } from "../ui";
import Input from "../components/Input";
import { useApp } from "../AppContext";

const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
const NAME_REGEX = /^[a-zA-Z][a-zA-Z .'-]{1,39}$/;

export default function LoginScreen({ navigation }) {
  const { setUser, user } = useApp();
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);

  const submit = () => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!NAME_REGEX.test(cleanName))
      return Alert.alert("Invalid name", "Enter your real name (2-40 letters, no numbers).");
    if (!GMAIL_REGEX.test(cleanEmail))
      return Alert.alert("Invalid email", "Please enter a valid @gmail.com address, e.g. name@gmail.com");

    setUser({ name: cleanName, email: cleanEmail });
    navigation.replace("Setup");
  };

  return (
    <Screen style={{ paddingTop: 50 }}>
      <Reveal>
        <Text style={{ color: C.cyan, fontWeight: "800", letterSpacing: 2, fontSize: 12, marginBottom: 10 }}>WELCOME</Text>
        <Title>Let's build your{"\n"}career bridge</Title>
        <Sub>Tell us who you are. Your progress is saved on this device, and your email links any documents you upload.</Sub>
      </Reveal>
      <Reveal delay={150}>
        <Glass style={{ padding: 18 }}>
          <Input placeholder="Full name" value={name} onChangeText={setName} />
          <Input
            placeholder="Email (name@gmail.com)"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <GlowButton title="Continue" onPress={submit} />
        </Glass>
      </Reveal>
    </Screen>
  );
} 