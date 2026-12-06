import FlatPlaceholder from "../FlatPlaceholder";
import type { PlaceholderProps } from "../storyConfig";
import RoomMap from "./RoomMap";
import { BABY_BOUNDS, BABY_MAX_ZOOM } from "./room";

/** The opening shot of the nursery as a flat SVG, until the 3D chunk has loaded. */
export default function BabyPlaceholder(props: PlaceholderProps) {
  return <FlatPlaceholder {...props} bounds={BABY_BOUNDS} maxZoom={BABY_MAX_ZOOM}>{(viewBox) => <RoomMap stop={null} viewBox={viewBox} className="roommap--fill" />}</FlatPlaceholder>;
}
