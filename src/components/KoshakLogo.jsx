import React from 'react';

export default function KoshakLogo({ size = 48, className = '' }) {
  const gradId = React.useId();
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 102 106"
      width={size}
      height={size}
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#F3E5C3" />
          <stop offset="55%" stopColor="#D5B87E" />
          <stop offset="100%" stopColor="#AF8E52" />
        </linearGradient>
      </defs>
      <rect width="102" height="106" rx="24" fill="#0E1726" />
      <path
        fill={`url(#${gradId})`}
        fillRule="evenodd"
        d="M51,10 L71,18.2 L67.5,24.4 L51,17.6 L24.5,26.8 L24.5,51.5 C24.5,68.8 35.6,81.4 51,88.6 L62.2,82.6 L66.2,87.8 L51,96 C31.4,87.4 17.5,72.2 17.5,51.5 L17.5,21.8 Z"
      />
      <path
        fill={`url(#${gradId})`}
        d="M84.5,31.2 L84.5,51.5 C84.5,59.8 82.2,67.1 78.0,73.3 L72.4,68.0 C75.7,63.2 77.5,57.7 77.5,51.5 L77.5,37.8 Z"
      />
      <path
        fill={`url(#${gradId})`}
        fillRule="evenodd"
        d="M51,24.5 L51,45.2 L74.2,21.5 L83.8,24.6 L59.4,49.4 L76.6,76.8 L69.2,82.6 L51,54.8 L51,81.4 C38.6,75.0 30.8,64.8 30.8,51.5 L30.8,31.4 Z M41.2,40.5 C38.3,40.5 36.0,42.8 36.0,45.7 C36.0,47.7 37.1,49.4 38.8,50.3 L37.3,58.5 L45.1,58.5 L43.6,50.3 C45.3,49.4 46.4,47.7 46.4,45.7 C46.4,42.8 44.1,40.5 41.2,40.5 Z"
      />
    </svg>
  );
}
