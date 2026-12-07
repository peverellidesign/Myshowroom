// morethere's own marks: drawn for this app, not taken from an icon set.
// A discovery is a stamp; sending one gives it a postmark.
import React from 'react';

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinejoin: 'round', strokeLinecap: 'round' };

// Scoperte: a perforated stamp with its picture.
export const StampMark = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 3.5h14v17H5z" {...line} strokeDasharray="1.6 2.1" />
    <path d="M8.5 7.5h7v7.5h-7z" fill="currentColor" opacity=".9" />
    <path d="M8.5 17.5h7" {...line} />
  </svg>
);

// Circle: two rings that overlap, the people you share with.
export const RingsMark = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="9" cy="12" r="5.2" {...line} />
    <circle cx="15" cy="12" r="5.2" {...line} />
  </svg>
);

// Chat: an envelope with its flap.
export const EnvelopeMark = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3.5 6.5h17v11h-17z" {...line} />
    <path d="m3.8 7 8.2 6 8.2-6" {...line} />
  </svg>
);

// The postmark: two rings with a place and a date, and the wavy cancel lines.
export function Postmark({ top = '', bottom = '', className = '' }) {
  return (
    <svg className={'postmark ' + className} viewBox="0 0 150 110" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.6">
        <circle cx="48" cy="55" r="40" />
        <circle cx="48" cy="55" r="30" />
        <path d="M92 37q8-6 16 0t16 0t16 0M92 49q8-6 16 0t16 0t16 0M92 61q8-6 16 0t16 0t16 0M92 73q8-6 16 0t16 0t16 0" />
      </g>
      <text x="48" y="52" textAnchor="middle" fontSize={top.length > 8 ? 9.5 : 12} fontWeight="800" fill="currentColor" letterSpacing=".5">{top.toUpperCase().slice(0, 12)}</text>
      <text x="48" y="68" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="currentColor">{bottom}</text>
    </svg>
  );
}

// "15.08.19" from a date or timestamp.
export const pmDate = d => { const x = new Date(d); return Number.isNaN(x.getTime()) ? '' : `${String(x.getDate()).padStart(2, '0')}.${String(x.getMonth() + 1).padStart(2, '0')}.${String(x.getFullYear()).slice(2)}`; };
