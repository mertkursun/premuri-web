import type { ComponentType, LazyExoticComponent, RefObject } from "react";
import type { ScreenKey } from "../phone/registry";
import type { ChipSpec } from "./scene/chipSpecs";
import type { SceneCanvasProps } from "./scene/SceneMount";

/** A phone screen that belongs to one story only. */
export type StoryScreen = ComponentType<{ live?: boolean }>;

export interface SpecStop<Id extends string = string> {
  id: Id;
  /** Coded app screen shown in the panel's phone (see docs/SCREEN-PARITY.md): a registry key, or a screen that ships with the story's own chunk. */
  screen: ScreenKey | StoryScreen;
  isNight: boolean;
  /** Stops where the app uses AI: they share one scene signature and the same tag on every story. */
  isAi: boolean;
}

export interface PlaceholderProps {
  stage: RefObject<HTMLDivElement | null>;
  /** The WebGL scene is on screen: fade this out. */
  isHidden: boolean;
}

/** Everything the shared scroll and static shells need to know about one SceneSpec story. */
export interface StoryConfig<Stop extends SpecStop = SpecStop> {
  /** i18n namespace of the story. */
  ns: string;
  /** Modifier class on the `.s3d` root. */
  className: string;
  stops: readonly Stop[];
  /** Sky colour per camera key (intro + one per stop). */
  sky: readonly string[];
  chips: readonly ChipSpec[];
  /** Lazily loaded scene: the chunk boundary for three.js and the story's objects. */
  Canvas: LazyExoticComponent<ComponentType<SceneCanvasProps>>;
  /** Flat drawing of the opening shot, shown until the scene is ready. */
  Placeholder: ComponentType<PlaceholderProps>;
  /** Flat drawing of one stop for the static story. */
  Map: ComponentType<{ stop: Stop }>;
  /** Stops whose phone waits for a scroll moment (0..1 of the hold) before it plays its result state. */
  phoneMoment: Partial<Record<Stop["id"], number>>;
  /** Stops whose phone never plays its result state. */
  neverLive: readonly Stop["id"][];
  /** Element id on the opening, for links to the start of the story. */
  introAnchor?: string;
  /** Element ids inside stops, for links that land on that stop with the camera already settled there. */
  anchors?: Partial<Record<Stop["id"], string>>;
  /** Stops that are an ending of their own (besides the last one): they carry the store badge and the notes. */
  endings?: readonly Stop["id"][];
  /** Stops whose panel links on to another page (label: `stops.<id>.link`). */
  links?: Partial<Record<Stop["id"], string>>;
}
