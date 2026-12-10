import React, { useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { X } from 'lucide-react';
import { ATLAS_FEATURES } from '../data/atlas';
import { COUNTRIES, COUNTRY_BY_ID } from '../data/countries';
import { CountryMasteryStat } from '../types/game';
import { getCountryAccuracy } from '../services/profileStore';
import { FlagBadge } from './FlagBadge';

interface WorldMasteryHeatmapProps {
  countryStats: Record<string, CountryMasteryStat>;
}

function getMasteryFill(acc: number | null): string {
  if (acc === null) return 'var(--map-land)';
  if (acc >= 95) return '#10B981'; // Emerald
  if (acc >= 80) return '#38BDF8'; // Sky
  if (acc >= 50) return '#F59E0B'; // Amber
  return '#EF4444'; // Rose
}

export const WorldMasteryHeatmap: React.FC<WorldMasteryHeatmapProps> = ({
  countryStats,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { paths, pins } = useMemo(() => {
    const w = 960;
    const h = 480;
    const proj = geoNaturalEarth1().fitExtent(
      [
        [14, 14],
        [w - 14, h - 14],
      ],
      {
        type: 'MultiPoint',
        coordinates: [
          [-168, -55],
          [178, 72],
        ],
      }
    );
    const pathGen = geoPath(proj);
    const rendered = ATLAS_FEATURES.map((f) => ({
      key: f.key,
      countryId: f.countryId,
      d: pathGen(f.feature) || '',
    })).filter((x) => Boolean(x.d));

    const microPins = COUNTRIES.filter((c) => c.isMicrostate && c.pinCoords)
      .map((c) => {
        const pt = proj(c.pinCoords!);
        if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return null;
        return { id: c.id, x: pt[0], y: pt[1] };
      })
      .filter((p): p is { id: string; x: number; y: number } => Boolean(p));

    return { paths: rendered, pins: microPins };
  }, []);

  const selectedCountry = selectedId ? COUNTRY_BY_ID[selectedId] : null;
  const selectedStat = selectedId ? countryStats[selectedId] : undefined;
  const selectedAcc = getCountryAccuracy(selectedStat);

  const exploredCount = Object.keys(countryStats).length;
  const masteredCount = Object.values(countryStats).filter(
    (s) => (getCountryAccuracy(s) ?? 0) >= 85
  ).length;

  return (
    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            World Mastery Heatmap
          </h2>
          <p className="text-xs text-[var(--text-secondary)] font-mono tabular-nums mt-0.5">
            {exploredCount}/{COUNTRIES.length} seen · {masteredCount} mastered (85%+)
          </p>
        </div>

        {/* Clean unboxed legend with explicit labels */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#10B981]" />
            95–100%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#38BDF8]" />
            80–94%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#F59E0B]" />
            50–79%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#EF4444]" />
            &lt;50%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-[var(--map-land)] border border-[var(--border-strong)]" />
            Unplayed
          </span>
        </div>
      </div>

      <div className="relative bg-[var(--map-ocean)]">
        <svg
          viewBox="0 0 960 480"
          className="w-full h-auto block"
          role="img"
          aria-label="Interactive World Mastery Heatmap"
        >
          <g>
            {paths.map((p) => {
              const acc = p.countryId ? getCountryAccuracy(countryStats[p.countryId]) : null;
              const isSelected = p.countryId && selectedId === p.countryId;
              return (
                <path
                  key={p.key}
                  d={p.d}
                  fill={p.countryId ? getMasteryFill(acc) : 'var(--map-land-inactive)'}
                  stroke={isSelected ? 'var(--text-primary)' : 'var(--map-stroke)'}
                  strokeWidth={isSelected ? 1.4 : 0.45}
                  className={p.countryId ? 'cursor-pointer transition-opacity hover:opacity-85' : ''}
                  onClick={() => p.countryId && setSelectedId(p.countryId)}
                />
              );
            })}
          </g>
          <g>
            {pins.map((pin) => {
              const acc = getCountryAccuracy(countryStats[pin.id]);
              return (
                <g
                  key={`hm-pin-${pin.id}`}
                  transform={`translate(${pin.x},${pin.y})`}
                  className="cursor-pointer"
                  onClick={() => setSelectedId(pin.id)}
                >
                  <circle
                    r={3.2}
                    fill={getMasteryFill(acc)}
                    stroke="var(--map-pin-stroke)"
                    strokeWidth={0.8}
                  />
                  <circle r={11} fill="transparent" />
                </g>
              );
            })}
          </g>
        </svg>

        {selectedCountry && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <FlagBadge
                iso2={selectedCountry.iso2}
                countryName={selectedCountry.name}
                className="w-10 h-7 rounded"
              />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {selectedCountry.name}
                  <span className="font-normal text-[var(--text-secondary)]">
                    {' '}· {selectedCountry.capital}
                  </span>
                </div>
                <div className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                  {selectedStat
                    ? `${selectedAcc}% accuracy · ${selectedStat.attempts} solved · ${selectedStat.misses} mistakes`
                    : 'Not attempted yet'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              aria-label="Close country stat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
