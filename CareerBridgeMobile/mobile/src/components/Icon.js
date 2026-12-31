import React from "react";
import Svg, { Path, Circle, Rect, Polygon } from "react-native-svg";

// Feather-style stroke icons, drawn on a 24x24 grid.
const P = {
  home: [["p", "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"], ["p", "M9 22V12h6v10"]],
  map: [["p", "M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4z"], ["p", "M8 2v16"], ["p", "M16 6v16"]],
  bolt: [["p", "M13 2L3 14h9l-1 8 10-12h-9l1-8z"]],
  shield: [["p", "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"], ["p", "M9 12l2 2 4-4"]],
  user: [["p", "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"], ["c", 12, 7, 4]],
  flame: [["p", "M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-9z"]],
  check: [["p", "M20 6L9 17l-5-5"]],
  plus: [["p", "M12 5v14M5 12h14"]],
  edit: [["p", "M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"]],
  trash: [["p", "M3 6h18"], ["p", "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"], ["p", "M10 11v6M14 11v6"], ["p", "M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"]],
  up: [["p", "M12 19V5M5 12l7-7 7 7"]],
  down: [["p", "M12 5v14M19 12l-7 7-7-7"]],
  play: [["g", "5 3 19 12 5 21 5 3"]],
  external: [["p", "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"], ["p", "M15 3h6v6"], ["p", "M10 14L21 3"]],
  file: [["p", "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"], ["p", "M14 2v6h6"], ["p", "M16 13H8M16 17H8M10 9H8"]],
  link: [["p", "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"], ["p", "M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"]],
  bell: [["p", "M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"], ["p", "M13.73 21a2 2 0 0 1-3.46 0"]],
  lock: [["r", 3, 11, 18, 11, 2], ["p", "M7 11V7a5 5 0 0 1 10 0v4"]],
  x: [["p", "M18 6L6 18M6 6l12 12"]],
  spark: [["p", "M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"]],
  refresh: [["p", "M23 4v6h-6"], ["p", "M1 20v-6h6"], ["p", "M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"]],
  clock: [["c", 12, 12, 10], ["p", "M12 6v6l4 2"]],
  left: [["p", "M19 12H5M12 19l-7-7 7-7"]],
  send: [["p", "M22 2L11 13"], ["p", "M22 2l-7 20-4-9-9-4 20-7z"]],
  cpu: [["r", 4, 4, 16, 16, 2], ["r", 9, 9, 6, 6, 1], ["p", "M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"]],
  chat: [["p", "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"]],
  activity: [["p", "M22 12h-4l-3 9L9 3l-3 9H2"]],
  upload: [["p", "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"], ["p", "M17 8l-5-5-5 5"], ["p", "M12 3v12"]],
  chart: [["p", "M12 20V10M18 20V4M6 20v-4"]],
  logout: [["p", "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"], ["p", "M16 17l5-5-5-5"], ["p", "M21 12H9"]],
};

export default function Icon({ name, size = 22, color = "#fff", strokeWidth = 2, fill = "none" }) {
  const parts = P[name] || [];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {parts.map((p, i) => {
        const common = { stroke: color, strokeWidth, strokeLinecap: "round", strokeLinejoin: "round", fill };
        if (p[0] === "p") return <Path key={i} d={p[1]} {...common} />;
        if (p[0] === "c") return <Circle key={i} cx={p[1]} cy={p[2]} r={p[3]} {...common} />;
        if (p[0] === "r") return <Rect key={i} x={p[1]} y={p[2]} width={p[3]} height={p[4]} rx={p[5]} {...common} />;
        return <Polygon key={i} points={p[1]} {...common} />;
      })}
    </Svg>
  );
}
