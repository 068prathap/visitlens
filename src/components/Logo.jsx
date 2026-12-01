export default function Logo({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="14" cy="14" r="9" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M20.6 20.6 27 27" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
      <g fill="currentColor">
        <rect x="9.4" y="15" width="2.4" height="3.2" rx="0.6" />
        <rect x="12.8" y="12.6" width="2.4" height="5.6" rx="0.6" />
        <rect x="16.2" y="10" width="2.4" height="8.2" rx="0.6" />
      </g>
    </svg>
  );
}
