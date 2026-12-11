
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import MusicDashboard from "./features/music/components/MusicDashboard";
import "./music.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MusicDashboard />
  </StrictMode>
);
