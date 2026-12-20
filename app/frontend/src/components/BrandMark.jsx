import React, { useId } from "react";

// havoK skull mark (same artwork as assets/branding/logo/mark.svg).
// Gradient ids are per-instance so several marks can share a page.
export default function BrandMark({ size = 24, className, title = "havoK LLM" }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const bg = `havok-bg-${uid}`;
  const chrome = `havok-chrome-${uid}`;
  const jaw = `havok-jaw-${uid}`;
  const eye = `havok-eye-${uid}`;
  const glow = `havok-glow-${uid}`;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={title}>
      <defs>
        <radialGradient id={bg} cx="50%" cy="36%" r="78%">
          <stop offset="0" stopColor="#ff5a24" />
          <stop offset="0.48" stopColor="#d31d05" />
          <stop offset="1" stopColor="#420200" />
        </radialGradient>
        <linearGradient id={chrome} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#939ca7" />
          <stop offset="0.42" stopColor="#3a424b" />
          <stop offset="1" stopColor="#0a0d10" />
        </linearGradient>
        <linearGradient id={jaw} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#525a64" />
          <stop offset="1" stopColor="#0d1115" />
        </linearGradient>
        <radialGradient id={eye} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff3d6" />
          <stop offset="0.32" stopColor="#ff8a3a" />
          <stop offset="0.72" stopColor="#ff1e0a" />
          <stop offset="1" stopColor="#8f0500" />
        </radialGradient>
        <filter id={glow} x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="100" height="100" rx="20" fill={`url(#${bg})`} />

      {/* embers */}
      <path d="M6 84c8-10 7-18 14-26 1 8 6 12 4 20 5-6 5-13 11-18-1 9 4 13 1 21 4-3 6-7 11-9-3 8-2 14-7 20z" fill="#ff7a33" opacity="0.28" />
      <path d="M76 92c4-7 3-12 8-17 0 6 3 9 1 14 3-3 4-8 8-11-1 7 2 10 0 15z" fill="#ffb066" opacity="0.22" />

      {/* skull */}
      <path
        d="M50 11c-19.5 0-32 14.5-32 31 0 10.5 5.5 18 13 22v9.5c0 5.2 4.2 9.5 9.5 9.5h19c5.3 0 9.5-4.3 9.5-9.5V64c7.5-4 13-11.5 13-22 0-16.5-12.5-31-32-31z"
        fill={`url(#${chrome})`}
        stroke="#04060a"
        strokeWidth="2.2"
      />

      {/* cranial plate highlights */}
      <path d="M29 32c3.5-8.5 11.5-14.5 21-14.5" fill="none" stroke="#b6c0ca" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
      <path d="M71 32c-2.5-6-7-10.5-12.5-12.8" fill="none" stroke="#05080c" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />

      {/* eye sockets */}
      <ellipse cx="36.5" cy="41.5" rx="10.8" ry="9.8" fill="#04060a" />
      <ellipse cx="63.5" cy="41.5" rx="10.8" ry="9.8" fill="#04060a" />
      <circle cx="36.5" cy="42.5" r="4.7" fill={`url(#${eye})`} filter={`url(#${glow})`} />
      <circle cx="63.5" cy="42.5" r="4.7" fill={`url(#${eye})`} filter={`url(#${glow})`} />

      {/* nose cavity */}
      <path d="M50 45.5l-5.2 12.5h10.4z" fill="#04060a" />

      {/* cheek shading */}
      <path d="M24 55c1.2 4.5 4 8 7.5 10.2M76 55c-1.2 4.5-4 8-7.5 10.2" fill="none" stroke="#04060a" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />

      {/* jaw and teeth */}
      <path
        d="M33.5 66h33v7.5a7 7 0 0 1-7 7h-19a7 7 0 0 1-7-7z"
        fill="#04060a"
        stroke={`url(#${jaw})`}
        strokeWidth="1.6"
      />
      <g fill="#cdd5dd">
        <rect x="36" y="66.5" width="5.4" height="7.4" rx="1.2" />
        <rect x="42.8" y="66.5" width="5.4" height="7.4" rx="1.2" />
        <rect x="49.6" y="66.5" width="5.4" height="7.4" rx="1.2" />
        <rect x="56.4" y="66.5" width="5.4" height="7.4" rx="1.2" />
      </g>
      <path d="M33.5 66h33" stroke="#6d7681" strokeWidth="1.2" opacity="0.8" />
    </svg>
  );
}
