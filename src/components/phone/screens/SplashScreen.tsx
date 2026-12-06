import { Mark, StatusBar } from "../app/kit";
import "./screens.css";

/** The app's launch screen: the brand mark and wordmark centred on the splash background (app.json: expo-splash-screen, #F2F0FA). */
export default function SplashScreen() {
  return (
    <div className="app t-splash">
      <StatusBar />
      <div className="t-splash__brand">
        <span className="t-splash__mark"><Mark size={48} /></span>
        <span className="t-splash__word">Premuri</span>
      </div>
    </div>
  );
}
