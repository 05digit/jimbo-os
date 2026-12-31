import React from 'react';

interface JokerFallbackProps {
  name: string;
  className?: string;
}

export const JokerFallback: React.FC<JokerFallbackProps> = ({ name, className = 'w-10 h-10' }) => {
  const hash = Math.abs(name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0));
  const colorSchemes = [
    { left: '#fe5f55', right: '#009dff', bell: '#f3b958' },
    { left: '#4bc292', right: '#f3b958', bell: '#fe5f55' },
    { left: '#8867a5', right: '#fe5f55', bell: '#f3b958' },
    { left: '#009dff', right: '#4bc292', bell: '#f3b958' },
  ];
  const scheme = colorSchemes[hash % colorSchemes.length];

  return (
    <div
      className={`relative rounded-[7px] overflow-hidden bg-[#232b2d] flex items-center justify-center p-1 select-none ${className}`}
    >
      <svg
        viewBox="0 0 64 64"
        className="w-full h-full"
        style={{ imageRendering: 'pixelated' }}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M32 20C26 12 14 10 10 18C8 22 12 26 18 24C24 22 28 24 32 28Z"
          fill={scheme.left}
        />
        <circle cx="9" cy="18" r="3" fill={scheme.bell} />
        <path
          d="M32 20C38 12 50 10 54 18C56 22 52 26 46 24C40 22 36 24 32 28Z"
          fill={scheme.right}
        />
        <circle cx="55" cy="18" r="3" fill={scheme.bell} />
        <rect x="22" y="25" width="20" height="5" rx="1" fill="#f0ebd8" />
        <ellipse cx="32" cy="36" rx="11" ry="11" fill="#fcf9ee" stroke="#1d2426" strokeWidth="1.5" />
        <path d="M28 33L30 35L28 37L26 35Z" fill="#1d2426" />
        <path d="M36 33L38 35L36 37L34 35Z" fill="#1d2426" />
        <path d="M27 40C29 43 35 43 37 40" stroke="#b83b33" strokeWidth="2" strokeLinecap="round" />
        <circle cx="25" cy="38" r="1.5" fill="#fe5f55" opacity="0.6" />
        <circle cx="39" cy="38" r="1.5" fill="#fe5f55" opacity="0.6" />
        <path d="M22 47L26 53L32 47L38 53L42 47L32 45Z" fill={scheme.left} />
        <path d="M26 47L32 54L38 47Z" fill={scheme.right} />
        <circle cx="32" cy="54" r="1.5" fill={scheme.bell} />
      </svg>
    </div>
  );
};
