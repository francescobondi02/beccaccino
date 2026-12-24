const PETAL = "M-4-14Q-15-24 0-29Q15-24 4-14L0-10Z";
const ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

// The denara coin from the favicon, redrawn as a flat SVG with a hard offset shadow and a
// rim highlight, like the semi-3D cards. Decorative: the brand name sits beside it.
export default function BeccaMark({ size = 40 }: { size?: number }) {
  return (
    <svg className="becca-mark" width={size} height={size} viewBox="-44 -44 92 92" aria-hidden="true" focusable="false">
      <circle cx="5" cy="6" r="38" fill="currentColor" />
      <g stroke="#27291e" strokeWidth=".9" strokeLinejoin="round">
        <circle r="38" fill="#e5b951" />
        <circle r="35" fill="#f4d580" />
        <circle r="32" fill="#29372f" />
        {ANGLES.map((angle) => (
          <path key={angle} d={PETAL} fill="#e7b840" transform={`rotate(${angle})`} />
        ))}
        <path d="m0-16 5 7 10-1-5 10 5 10-10-1-5 7-5-7-10 1 5-10-5-10 10 1Z" fill="#b83626" />
        <circle r="7" fill="#e9ba43" />
        <circle r="4" fill="#c84529" />
        <circle r="1.2" fill="#242e27" />
      </g>
      <path d="M-29-17A33 33 0 0 1-15-30" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}
