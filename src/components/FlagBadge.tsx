import React from 'react';

interface FlagBadgeProps {
  iso2: string;
  countryName: string;
  className?: string;
}

/**
 * Pure infinitely-scalable vector SVG flag powered by bundled flag-icons SVGs.
 * Zero emojis, zero raster blur across retina phones and 4K monitors.
 */
export const FlagBadge: React.FC<FlagBadgeProps> = ({
  iso2,
  countryName,
  className = 'w-12 h-9',
}) => {
  const code = iso2.toLowerCase();
  return (
    <span
      role="img"
      aria-label={`Flag of ${countryName}`}
      className={`fi fi-${code} block rounded-[5px] border border-[var(--border-strong)]/80 bg-[var(--bg-canvas)] overflow-hidden shrink-0 ${className}`}
      style={{ backgroundSize: 'cover', backgroundPosition: '50% 50%' }}
    />
  );
};
