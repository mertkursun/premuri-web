import { motion, useTransform, type MotionValue } from "motion/react";
import "./SkyLayer.css";

interface SkyLayerProps {
  /** Story progress 0-1: clouds leave in the first half, stars arrive in the second. */
  progress: MotionValue<number>;
}

/** Parallax sky for the pinned story: drifting clouds by day, two star layers at different depths by night. */
export default function SkyLayer({ progress }: SkyLayerProps) {
  const cloudOpacity = useTransform(progress, [0, 0.3, 0.55], [0.9, 0.7, 0]);
  const cloudX = useTransform(progress, [0, 1], ["0%", "-18%"]);
  const cloudXSlow = useTransform(progress, [0, 1], ["0%", "-8%"]);
  const starOpacity = useTransform(progress, [0.45, 0.85], [0, 1]);
  const farY = useTransform(progress, [0, 1], [0, -70]);
  const nearY = useTransform(progress, [0, 1], [0, -190]);
  return (
    <div className="skylayer" aria-hidden="true">
      <motion.div className="skylayer__clouds" style={{ opacity: cloudOpacity }}>
        <motion.span className="cloud cloud--a" style={{ x: cloudX }} />
        <motion.span className="cloud cloud--b" style={{ x: cloudXSlow }} />
        <motion.span className="cloud cloud--c" style={{ x: cloudX }} />
      </motion.div>
      <motion.div className="skylayer__stars" style={{ opacity: starOpacity }}>
        <motion.div className="stars stars--far" style={{ y: farY }} />
        <motion.div className="stars stars--near" style={{ y: nearY }} />
      </motion.div>
    </div>
  );
}
