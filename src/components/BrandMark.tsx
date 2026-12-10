import React from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
}

export const PinpointIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="16" cy="14" r="9.5" stroke="currentColor" strokeWidth="2" opacity="0.9" />
    <line x1="16" y1="1.5" x2="16" y2="5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <line x1="28.5" y1="14" x2="24.5" y2="14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <line x1="3.5" y1="14" x2="7.5" y2="14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path
      d="M12.2 22.6L16 30L19.8 22.6"
      stroke="var(--accent)"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="16" cy="14" r="3" fill="var(--accent)" />
  </svg>
);

export const BrandMark: React.FC<BrandMarkProps> = ({ size = 'md', showWordmark = true }) => {
  const iconSize = size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-8 h-8' : 'w-6 h-6';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <PinpointIcon className={`${iconSize} text-[var(--text-primary)]`} />
      {showWordmark && (
        <span
          className={`${textSize} font-bold tracking-tight text-[var(--text-primary)]`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Pinpoint
        </span>
      )}
    </span>
  );
};
