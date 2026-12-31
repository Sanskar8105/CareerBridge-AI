import Constants from "expo-constants";
const MANUAL_API_URL = process.env.EXPO_PUBLIC_API_URL || "";
const devHost = (Constants.expoConfig?.hostUri || "").split(":")[0];
const isTunnel = /\.(exp\.direct|ngrok|trycloudflare)/.test(devHost);

export const API_URL = MANUAL_API_URL || (devHost && !isTunnel ? `http://${devHost}:5000` : "http://localhost:5000");

export const SKILLS = [
  "Python", "SQL", "Excel", "Statistics", "Data Visualization", "Machine Learning",
  "JavaScript", "React", "Node.js", "HTML/CSS", "Databases", "Git",
  "Mobile Development", "UI Design", "Networking", "Security Basics", "Linux",
  "Communication", "Problem Solving",
];

export const DOC_TYPES = ["Certificate", "Resume / CV", "Transcript", "Project / Portfolio"];
