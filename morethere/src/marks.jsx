// morethere's own tab marks, drawn for this app. Outline at rest, filled when the tab is open.
import React from 'react';

const s = { stroke: 'currentColor', strokeWidth: 1.8, strokeLinejoin: 'round', strokeLinecap: 'round' };

// Scoperte: two cards of a collection, one behind the other.
export const CollectionMark = ({ on = false, size = 25 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <rect x="8.5" y="2.8" width="12" height="14.5" rx="3.2" fill="none" {...s} />
    <rect x="3.5" y="6.7" width="12" height="14.5" rx="3.2" fill={on ? 'currentColor' : '#fff'} {...s} />
  </svg>
);

// Circle: two rings, as in the morethere mark.
export const RingsMark = ({ on = false, size = 25 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    {on && <path d="M12 7.6a5.4 5.4 0 0 1 0 8.8a5.4 5.4 0 0 1 0-8.8Z" fill="currentColor" />}
    <circle cx="8.6" cy="12" r="5.6" fill="none" {...s} />
    <circle cx="15.4" cy="12" r="5.6" fill="none" {...s} />
  </svg>
);

// Chat: a soft bubble with its tail.
export const BubbleMark = ({ on = false, size = 25 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3.6c4.9 0 8.6 3.3 8.6 7.6s-3.7 7.6-8.6 7.6c-1 0-2-.1-2.9-.4L4.4 20.2l1.3-3.9C4.2 14.9 3.4 13.1 3.4 11.2c0-4.3 3.7-7.6 8.6-7.6Z" fill={on ? 'currentColor' : 'none'} {...s} />
  </svg>
);
