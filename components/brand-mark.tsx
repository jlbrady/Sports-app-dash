import { useId } from "react";

/** The SillySportsDash mark: a speed-line "S" with a ball, on deep navy (same art as app/icon.svg). */
export function BrandMark({ size = 34 }: { size?: number }) {
  const gradient = `ssd-bg-${useId().replace(/:/g, "")}`;

  return (
    <svg aria-hidden focusable="false" height={size} viewBox="0 0 64 64" width={size} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={gradient} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#24467e" />
          <stop offset="1" stopColor="#0e1a2e" />
        </linearGradient>
      </defs>
      <rect fill={`url(#${gradient})`} height="64" rx="15" width="64" />
      <path
        d="M44.5 20.5c-2.6-3-6.6-4.6-11.2-4.6-6.9 0-11.6 3.6-11.6 8.9 0 5.1 3.8 7.3 10.6 8.8 5 1.1 6.9 2.4 6.9 4.9 0 2.8-2.7 4.6-6.9 4.6-4.4 0-7.9-1.8-10.3-5"
        fill="none"
        stroke="#ffffff"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="6"
      />
      <path d="M8.5 31h7M6.5 38.5h9.5M10 46h8" stroke="#ffcb05" strokeLinecap="round" strokeWidth="3.2" />
      <circle cx="48" cy="45" fill="#ffcb05" r="5" />
    </svg>
  );
}
