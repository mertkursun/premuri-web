import type { CSSProperties, ReactNode } from "react";
import "./PhoneFrame.css";

interface PhoneFrameProps {
  children: ReactNode;
  /** Accessible description of the mock screen. */
  label: string;
  className?: string;
  style?: CSSProperties;
}

/** iPhone-proportioned frame (1179:2556). Everything inside sizes itself in container units. */
export default function PhoneFrame({ children, label, className = "", style }: PhoneFrameProps) {
  return (
    <div className={`phone ${className}`} style={style} role="img" aria-label={label}>
      <div className="phone__body">
        <div className="phone__screen" aria-hidden="true">
          {children}
          {/* Black pill: hides the dev-client bar and doubles as the Dynamic Island. */}
          <span className="phone__island" />
        </div>
      </div>
    </div>
  );
}
