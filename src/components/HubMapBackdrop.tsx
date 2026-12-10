import React, { useMemo } from 'react';
import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { ATLAS_FEATURES } from '../data/atlas';

/**
 * Faint, low-contrast vector world map + subtle coordinate graticule backdrop
 * behind the Quick-Start Hub so the home screen feels atmospheric and cartographic
 * without ever competing with foreground readability.
 */
export const HubMapBackdrop: React.FC = () => {
  const { graticulePath, landPaths } = useMemo(() => {
    const width = 1440;
    const height = 760;
    const projection = geoNaturalEarth1().fitExtent(
      [
        [24, 30],
        [width - 24, height - 30],
      ],
      {
        type: 'MultiPoint',
        coordinates: [
          [-168, -55],
          [178, 74],
        ],
      }
    );
    const path = geoPath(projection);
    const graticule = path(geoGraticule10()) || '';
    const lands = ATLAS_FEATURES.map((f) => ({
      key: f.key,
      d: path(f.feature) || '',
    })).filter((x) => Boolean(x.d));

    return { graticulePath: graticule, landPaths: lands };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <svg
        viewBox="0 0 1440 760"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full opacity-90"
      >
        <defs>
          <radialGradient id="hub-map-vignette" cx="50%" cy="42%" r="65%">
            <stop offset="0%" stopColor="var(--bg-canvas)" stopOpacity="0.15" />
            <stop offset="70%" stopColor="var(--bg-canvas)" stopOpacity="0.58" />
            <stop offset="100%" stopColor="var(--bg-canvas)" stopOpacity="0.96" />
          </radialGradient>
        </defs>

        {/* Faint latitude / longitude coordinate grid */}
        <path
          d={graticulePath}
          fill="none"
          stroke="var(--backdrop-grid)"
          strokeWidth="0.9"
        />

        {/* Soft landmass silhouettes */}
        <g>
          {landPaths.map((item) => (
            <path
              key={item.key}
              d={item.d}
              fill="var(--backdrop-land)"
              stroke="var(--backdrop-stroke)"
              strokeWidth="0.65"
            />
          ))}
        </g>

        {/* Soft vignette to keep center & edges calm and legible */}
        <rect width="1440" height="760" fill="url(#hub-map-vignette)" />
      </svg>
    </div>
  );
};
