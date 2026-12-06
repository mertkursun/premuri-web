import { createContext, useContext } from "react";

/** The shared live map behind the home page and the care story (see WorldStage). */
export interface WorldInfo {
  /** A WebGL map is (being) mounted behind the page: motion is on, WebGL works and the scene has not failed. */
  isLive: boolean;
  /** Its first frame is on screen. */
  isReady: boolean;
}

export const WorldContext = createContext<WorldInfo>({ isLive: false, isReady: false });
export const useWorld = (): WorldInfo => useContext(WorldContext);
