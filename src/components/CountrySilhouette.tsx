import React, { useMemo } from 'react';
import { geoArea, geoCentroid, geoDistance, geoMercator, geoNaturalEarth1, geoPath } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry, Polygon, Position } from 'geojson';
import { FEATURES_BY_COUNTRY_ID } from '../data/atlas';

interface CountrySilhouetteProps {
  countryId: string;
  countryName: string;
  isRevealed?: boolean;
  isSolved?: boolean;
}

/**
 * Filters distant overseas territories (> 22 deg from the main landmass centroid)
 * so silhouettes like France, Netherlands, UK, Norway, and Spain remain crisp and recognizable.
 */
function buildCleanSilhouetteCollection(
  fc: FeatureCollection<Geometry>
): FeatureCollection<Geometry> {
  const polygons: Array<{ rings: Position[][]; area: number; centroid: [number, number] }> = [];

  for (const feat of fc.features) {
    if (!feat.geometry) continue;
    if (feat.geometry.type === 'Polygon') {
      const polyFeat: Feature<Polygon> = {
        type: 'Feature',
        properties: {},
        geometry: feat.geometry,
      };
      polygons.push({
        rings: feat.geometry.coordinates,
        area: geoArea(polyFeat),
        centroid: geoCentroid(polyFeat),
      });
    } else if (feat.geometry.type === 'MultiPolygon') {
      for (const coords of feat.geometry.coordinates) {
        const polyFeat: Feature<Polygon> = {
          type: 'Feature',
          properties: {},
          geometry: { type: 'Polygon', coordinates: coords },
        };
        polygons.push({
          rings: coords,
          area: geoArea(polyFeat),
          centroid: geoCentroid(polyFeat),
        });
      }
    }
  }

  if (polygons.length <= 1) return fc;

  polygons.sort((a, b) => b.area - a.area);
  const main = polygons[0];
  // Max distance ~0.48 radians (~27 deg) keeps archipelagos (Japan, Indonesia, Philippines, NZ)
  // while pruning trans-oceanic overseas departments (e.g. French Guiana, Aruba)
  const maxRad = 0.48;
  const kept = polygons.filter(
    (p, idx) => idx === 0 || geoDistance(p.centroid, main.centroid) <= maxRad
  );

  return {
    type: 'FeatureCollection',
    features: kept.map((p) => ({
      type: 'Feature',
      properties: {},
      geometry: { type: 'Polygon', coordinates: p.rings },
    })),
  };
}

export const CountrySilhouette: React.FC<CountrySilhouetteProps> = ({
  countryId,
  countryName,
  isRevealed = false,
  isSolved = false,
}) => {
  const pathD = useMemo(() => {
    const rawFc = FEATURES_BY_COUNTRY_ID[countryId];
    if (!rawFc) return '';

    const cleanFc = buildCleanSilhouetteCollection(rawFc);
    const centroid = geoCentroid(cleanFc);
    const width = 420;
    const height = 280;

    // Rotate projection to center on the country's longitude so antimeridian countries (Russia, Fiji, USA) never split
    const useNatural = Math.abs(centroid[1]) > 58 || countryId === '643' || countryId === '124';
    const proj = (useNatural ? geoNaturalEarth1() : geoMercator())
      .rotate([-centroid[0], 0])
      .fitExtent(
        [
          [26, 22],
          [width - 26, height - 22],
        ],
        cleanFc
      );

    return geoPath(proj)(cleanFc) || '';
  }, [countryId]);

  const fill = isSolved
    ? '#10B981'
    : isRevealed
    ? '#EF4444'
    : 'var(--accent)';

  return (
    <div className="w-full max-w-[440px] aspect-[3/2] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center p-3 sm:p-4 overflow-hidden">
      <svg
        viewBox="0 0 420 280"
        className="w-full h-full block"
        role="img"
        aria-label={`Outline silhouette of ${isSolved || isRevealed ? countryName : 'mystery country'}`}
      >
        <path
          d={pathD}
          fill={fill}
          fillOpacity={isSolved ? 0.9 : 0.85}
          stroke="var(--text-primary)"
          strokeOpacity={0.35}
          strokeWidth={1.4}
          strokeLinejoin="round"
          className={`transition-colors duration-200 ${isRevealed ? 'map-target-pulse' : ''}`}
        />
      </svg>
    </div>
  );
};
