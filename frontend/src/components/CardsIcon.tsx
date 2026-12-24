// Two overlapping playing cards; the hover fan-out lives in arcade.css (.cards-icon).
export default function CardsIcon({ size = 20 }: { size?: number }) {
  return (
    <svg className="cards-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path className="cards-icon-back" d="M9 19H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2" />
      <g className="cards-icon-front">
        <rect x="9" y="5" width="11" height="16" rx="2" />
        <path d="M14.5 10l2 3-2 3-2-3z" fill="currentColor" strokeWidth="1" />
      </g>
    </svg>
  );
}
