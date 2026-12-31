import React from "react";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { AppProvider } from "./src/AppContext";
import { C } from "./src/theme";
import TabBar from "./src/TabBar";
import SplashScreen from "./src/screens/SplashScreen";
import OnboardingScreen from "./src/screens/OnboardingScreen";
import LoginScreen from "./src/screens/LoginScreen";
import ProfileScreen from "./src/screens/ProfileScreen";
import CareerSelectScreen from "./src/screens/CareerSelectScreen";
import AnalysisScreen from "./src/screens/AnalysisScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import RoadmapScreen from "./src/screens/RoadmapScreen";
import DailyScreen from "./src/screens/DailyScreen";
import VerifyScreen from "./src/screens/VerifyScreen";
import MeScreen from "./src/screens/MeScreen";
import AIHubScreen from "./src/screens/AIHubScreen";
import AIMentorScreen from "./src/screens/AIMentorScreen";
import AIRoadmapScreen from "./src/screens/AIRoadmapScreen";
import ResumeScreen from "./src/screens/ResumeScreen";
import MLInsightsScreen from "./src/screens/MLInsightsScreen";
import QuizScreen from "./src/screens/QuizScreen";
import { LogBox } from 'react-native';

LogBox.ignoreLogs(['[expo-notifications] Push notifications']);

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, border: "transparent", primary: C.cyan } };

function Main() {
  return (
    <Tabs.Navigator tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, animation: "fade" }}>
      <Tabs.Screen name="Home" component={DashboardScreen} />
      <Tabs.Screen name="Roadmap" component={RoadmapScreen} />
      <Tabs.Screen name="Daily" component={DailyScreen} />
      <Tabs.Screen name="AI" component={AIHubScreen} />
      <Tabs.Screen name="Verify" component={VerifyScreen} />
      <Tabs.Screen name="Me" component={MeScreen} />
    </Tabs.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <NavigationContainer theme={theme}>
          <StatusBar style="light" />
          <Stack.Navigator initialRouteName="Splash" screenOptions={{ headerShown: false, animation: "fade_from_bottom", contentStyle: { backgroundColor: C.bg } }}>
            <Stack.Screen name="Splash" component={SplashScreen} options={{ animation: "fade" }} />
            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Setup" component={ProfileScreen} />
            <Stack.Screen name="CareerSelect" component={CareerSelectScreen} />
            <Stack.Screen name="Analysis" component={AnalysisScreen} options={{ gestureEnabled: false }} />
            <Stack.Screen name="Main" component={Main} options={{ gestureEnabled: false }} />
            <Stack.Screen name="Quiz" component={QuizScreen} options={{ animation: "slide_from_bottom", gestureEnabled: false }} />
            <Stack.Screen name="AIMentor" component={AIMentorScreen} options={{ animation: "slide_from_right" }} />
            <Stack.Screen name="AIRoadmap" component={AIRoadmapScreen} options={{ animation: "slide_from_right" }} />
            <Stack.Screen name="Resume" component={ResumeScreen} options={{ animation: "slide_from_right" }} />
            <Stack.Screen name="MLInsights" component={MLInsightsScreen} options={{ animation: "slide_from_right" }} />
          </Stack.Navigator>
        </NavigationContainer>
      </AppProvider>
    </SafeAreaProvider>
  );
}
