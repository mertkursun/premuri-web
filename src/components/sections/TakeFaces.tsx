/** Three drawn sample faces for the demo's care team (illustrations, not photographs of real people). */
interface Face { backdrop: string; skin: string; hair: string; top: string; hairPath: string }

const FACES: readonly Face[] = [
  { backdrop: "#4f6bec", skin: "#f1c9a5", hair: "#3b2a22", top: "#dfe5ff", hairPath: "M9.5 15.5c-.8-6 2.4-9.5 6.5-9.5s7.3 3.500 6.500 9.500c-1.200-2.600-3-4-6.500-4s-5.300 1.400-6.500 4z" },
  { backdrop: "#7a5cf0", skin: "#d9a57c", hair: "#1f1a2e", top: "#ece6ff", hairPath: "M10 13.500c0-4.500 2.600-7.500 6-7.500s6 3 6 7.500c-1.500-2.300-3.500-3.300-6-3.300s-4.500 1-6 3.300z" },
  { backdrop: "#d2559b", skin: "#f4d3b8", hair: "#c9c4d6", top: "#ffe3f1", hairPath: "M8.800 19c-1.300-7.500 2.200-13 7.200-13s8.500 5.500 7.200 13c-.800-4.200-3-7.200-7.200-7.200s-6.400 3-7.200 7.200z" },
];

interface TakeFacesProps { isLit: boolean }

export default function TakeFaces({ isLit }: TakeFacesProps) {
  return (
    <span className="take__faces" aria-hidden="true">
      {FACES.map((face, index) => (
        <svg key={face.backdrop} className="take__face" viewBox="0 0 32 32" style={{ transitionDelay: isLit ? `${0.5 + index * 0.2}s` : "0s" }}>
          <circle cx="16" cy="16" r="16" fill={face.backdrop} />
          <path d="M5 32c0-6.500 4.800-10 11-10s11 3.500 11 10z" fill={face.top} />
          <circle cx="16" cy="14.500" r="6" fill={face.skin} />
          <path d={face.hairPath} fill={face.hair} />
        </svg>
      ))}
    </span>
  );
}
