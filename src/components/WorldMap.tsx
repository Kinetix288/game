import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { geoMercator, geoNaturalEarth1, geoPath, GeoPermissibleObjects } from 'd3-geo';
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom, zoomIdentity, ZoomBehavior, ZoomTransform } from 'd3-zoom';
import { ATLAS_FEATURES } from '../data/atlas';
import { COUNTRIES, COUNTRY_BY_ID } from '../data/countries';
import { AttemptTier, Country, Region } from '../types/game';
import { getTierColor } from '../utils/quizEngine';

const REGION_FIT_BOUNDS: Record<
  Region,
  { points: [number, number][]; rotate?: [number, number]; useNaturalEarth?: boolean }
> = {
  World: {
    points: [
      [-168, -55],
      [178, 72],
    ],
    useNaturalEarth: true,
  },
  Europe: {
    points: [
      [-25, 34.2],
      [44, 70.5],
    ],
  },
  Asia: {
    points: [
      [25, -11],
      [149, 55.5],
    ],
  },
  Africa: {
    points: [
      [-25.5, -36],
      [59, 38],
    ],
  },
  'North America': {
    points: [
      [-168, 7],
      [-52, 71.5],
    ],
  },
  'South America': {
    points: [
      [-83, -56],
      [-33.5, 13.5],
    ],
  },
  Oceania: {
    points: [
      [112, -48],
      [-170, 14],
    ],
    rotate: [-160, 0],
    useNaturalEarth: true,
  },
};

export interface WorldMapHandle {
  resetView: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  focusCountry: (countryId: string, scaleOverride?: number) => void;
}

interface WorldMapProps {
  region: Region;
  activeCountryIds: Set<string>;
  solvedTiers: Record<string, AttemptTier>;
  /** Single target ID or set of IDs pulsing in Rose (e.g. 3+ misses or unfound neighbors) */
  pulsingTargetIds: Set<string>;
  /** Highlighted anchor country (used in Borders & Neighbors mode) */
  anchorCountryId?: string | null;
  wrongFlashId: string | null;
  selectedCountryId: string | null;
  isExploreMode: boolean;
  onSelectCountry: (country: Country) => void;
}

export const WorldMap = forwardRef<WorldMapHandle, WorldMapProps>(
  (
    {
      region,
      activeCountryIds,
      solvedTiers,
      pulsingTargetIds,
      anchorCountryId = null,
      wrongFlashId,
      selectedCountryId,
      isExploreMode,
      onSelectCountry,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const svgRef = useRef<SVGSVGElement | null>(null);
    const zoomBehaviorRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);

    const [size, setSize] = useState<{ width: number; height: number }>({
      width: 1000,
      height: 620,
    });
    const [transform, setTransform] = useState<ZoomTransform>(zoomIdentity);
    const [hoveredId, setHoveredId] = useState<string | null>(null);

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const update = () => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
        }
      };
      update();
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    const { projection, pathGen } = useMemo(() => {
      const cfg = REGION_FIT_BOUNDS[region];
      const isCompact = size.width < 640;
      const padX = isCompact ? 14 : 36;
      const padTop = isCompact ? 82 : 84;
      const padBottom = isCompact ? 86 : 64;

      const proj = cfg.useNaturalEarth ? geoNaturalEarth1() : geoMercator();
      if (cfg.rotate) {
        proj.rotate(cfg.rotate);
      }

      const fitGeo: GeoPermissibleObjects = {
        type: 'MultiPoint',
        coordinates: cfg.points,
      };

      const safeW = Math.max(240, size.width);
      const safeH = Math.max(240, size.height);
      proj.fitExtent(
        [
          [padX, padTop],
          [safeW - padX, safeH - padBottom],
        ],
        fitGeo
      );

      return {
        projection: proj,
        pathGen: geoPath(proj),
      };
    }, [region, size.width, size.height]);

    const renderedFeatures = useMemo(() => {
      const areaByCountry: Record<string, number> = {};
      const centroidByCountry: Record<string, [number, number]> = {};

      const items = ATLAS_FEATURES.map((item) => {
        const d = pathGen(item.feature) || '';
        if (item.countryId && activeCountryIds.has(item.countryId) && d) {
          const area = pathGen.area(item.feature);
          areaByCountry[item.countryId] = (areaByCountry[item.countryId] ?? 0) + area;
          if (!centroidByCountry[item.countryId]) {
            const c = pathGen.centroid(item.feature);
            if (Number.isFinite(c[0]) && Number.isFinite(c[1])) {
              centroidByCountry[item.countryId] = c;
            }
          }
        }
        return {
          key: item.key,
          countryId: item.countryId,
          d,
        };
      });

      return { items, areaByCountry, centroidByCountry };
    }, [pathGen, activeCountryIds]);

    const microstatePins = useMemo(() => {
      const areaThreshold = size.width < 640 ? 220 : 180;
      const pins: Array<{ country: Country; x: number; y: number }> = [];

      for (const country of COUNTRIES) {
        if (!activeCountryIds.has(country.id)) continue;
        const polyArea = renderedFeatures.areaByCountry[country.id] ?? 0;
        const needsPin = Boolean(country.isMicrostate) || polyArea < areaThreshold;
        if (!needsPin) continue;

        let pt: [number, number] | null = null;
        if (country.pinCoords) {
          const projected = projection(country.pinCoords);
          if (projected && Number.isFinite(projected[0]) && Number.isFinite(projected[1])) {
            pt = [projected[0], projected[1]];
          }
        }
        if (!pt && renderedFeatures.centroidByCountry[country.id]) {
          pt = renderedFeatures.centroidByCountry[country.id];
        }
        if (pt) {
          pins.push({ country, x: pt[0], y: pt[1] });
        }
      }
      return pins;
    }, [activeCountryIds, projection, renderedFeatures, size.width]);

    useEffect(() => {
      const svgEl = svgRef.current;
      if (!svgEl) return;

      const svgSelection = select(svgEl);
      const zb = zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.85, 16])
        .clickDistance(8)
        .translateExtent([
          [-size.width * 0.75, -size.height * 0.75],
          [size.width * 1.75, size.height * 1.75],
        ])
        .on('zoom', (event) => {
          setTransform(event.transform);
        });

      zoomBehaviorRef.current = zb;
      svgSelection.call(zb);
      svgSelection.on('dblclick.zoom', null);

      return () => {
        svgSelection.on('.zoom', null);
      };
    }, [size.width, size.height]);

    useEffect(() => {
      const svgEl = svgRef.current;
      const zb = zoomBehaviorRef.current;
      if (!svgEl || !zb) return;
      select(svgEl).call(zb.transform, zoomIdentity);
      setTransform(zoomIdentity);
    }, [region]);

    useImperativeHandle(
      ref,
      () => ({
        resetView: () => {
          const svgEl = svgRef.current;
          const zb = zoomBehaviorRef.current;
          if (!svgEl || !zb) return;
          select(svgEl).transition().duration(280).call(zb.transform, zoomIdentity);
        },
        zoomIn: () => {
          const svgEl = svgRef.current;
          const zb = zoomBehaviorRef.current;
          if (!svgEl || !zb) return;
          select(svgEl).transition().duration(180).call(zb.scaleBy, 1.5);
        },
        zoomOut: () => {
          const svgEl = svgRef.current;
          const zb = zoomBehaviorRef.current;
          if (!svgEl || !zb) return;
          select(svgEl).transition().duration(180).call(zb.scaleBy, 0.68);
        },
        focusCountry: (countryId: string, scaleOverride?: number) => {
          const svgEl = svgRef.current;
          const zb = zoomBehaviorRef.current;
          if (!svgEl || !zb) return;

          const country = COUNTRY_BY_ID[countryId];
          let center: [number, number] | null = null;
          if (country?.pinCoords) {
            const p = projection(country.pinCoords);
            if (p && Number.isFinite(p[0]) && Number.isFinite(p[1])) center = [p[0], p[1]];
          }
          if (!center && renderedFeatures.centroidByCountry[countryId]) {
            center = renderedFeatures.centroidByCountry[countryId];
          }
          if (!center) return;

          const targetScale = scaleOverride ?? (country?.isMicrostate ? 4.5 : 2.6);
          const tx = size.width / 2 - center[0] * targetScale;
          const ty = size.height / 2 - center[1] * targetScale;
          const next = zoomIdentity.translate(tx, ty).scale(targetScale);

          select(svgEl).transition().duration(360).call(zb.transform, next);
        },
      }),
      [projection, renderedFeatures.centroidByCountry, size.width, size.height]
    );

    const k = transform.k || 1;
    const strokeWidth = Math.max(0.18, 0.72 / Math.pow(k, 0.68));
    const pinVisualRadius = Math.max(2.1, 5.4 / Math.pow(k, 0.72));
    const pinStrokeWidth = Math.max(0.6, 1.45 / Math.pow(k, 0.72));
    const pinHitRadius = Math.max(6, 22 / k);

    const getPolygonStyle = (countryId: string | null) => {
      if (!countryId || !activeCountryIds.has(countryId)) {
        return {
          fill: 'var(--map-land-inactive)',
          stroke: 'var(--map-stroke-inactive)',
          cursor: 'default',
          className: '',
        };
      }

      if (anchorCountryId === countryId) {
        return {
          fill: 'var(--accent)',
          stroke: 'var(--text-primary)',
          cursor: 'default',
          className: '',
        };
      }

      if (pulsingTargetIds.has(countryId)) {
        return {
          fill: '#EF4444',
          stroke: '#FCA5A5',
          cursor: 'pointer',
          className: 'map-target-pulse',
        };
      }

      if (wrongFlashId === countryId) {
        return {
          fill: '#991B1B',
          stroke: '#F87171',
          cursor: 'pointer',
          className: '',
        };
      }

      if (isExploreMode && selectedCountryId === countryId) {
        return {
          fill: 'var(--accent)',
          stroke: 'var(--text-primary)',
          cursor: 'pointer',
          className: '',
        };
      }

      const tier = solvedTiers[countryId];
      if (tier) {
        return {
          fill: getTierColor(tier),
          stroke: 'var(--map-pin-stroke)',
          cursor: isExploreMode ? 'pointer' : 'default',
          className: '',
        };
      }

      const isHovered = hoveredId === countryId;
      return {
        fill: isHovered ? 'var(--map-land-hover)' : 'var(--map-land)',
        stroke: isHovered ? 'var(--accent)' : 'var(--map-stroke)',
        cursor: 'pointer',
        className: '',
      };
    };

    const getPinStyle = (countryId: string) => {
      if (anchorCountryId === countryId) {
        return { fill: 'var(--accent)', stroke: 'var(--text-primary)', isPulsing: false };
      }
      if (pulsingTargetIds.has(countryId)) {
        return { fill: '#EF4444', stroke: '#FEF2F2', isPulsing: true };
      }
      if (wrongFlashId === countryId) {
        return { fill: '#EF4444', stroke: '#FECACA', isPulsing: false };
      }
      if (isExploreMode && selectedCountryId === countryId) {
        return { fill: 'var(--accent)', stroke: 'var(--text-primary)', isPulsing: false };
      }
      const tier = solvedTiers[countryId];
      if (tier) {
        return { fill: getTierColor(tier), stroke: 'var(--map-pin-stroke)', isPulsing: false };
      }
      const isHovered = hoveredId === countryId;
      return {
        fill: isHovered ? 'var(--accent)' : 'var(--map-pin-idle)',
        stroke: 'var(--map-pin-stroke)',
        isPulsing: false,
      };
    };

    const handleTrigger = (countryId: string | null) => {
      if (!countryId || !activeCountryIds.has(countryId)) return;
      const country = COUNTRY_BY_ID[countryId];
      if (!country) return;
      onSelectCountry(country);
    };

    return (
      <div
        ref={containerRef}
        className="relative w-full h-full bg-[var(--map-ocean)] overflow-hidden select-none"
        style={{ touchAction: 'none' }}
      >
        <svg
          ref={svgRef}
          width={size.width}
          height={size.height}
          viewBox={`0 0 ${size.width} ${size.height}`}
          className="block w-full h-full"
          style={{ touchAction: 'none' }}
          role="application"
          aria-label={`${region} interactive geography map`}
        >
          <rect width={size.width} height={size.height} fill="var(--map-ocean)" />

          <g transform={`translate(${transform.x},${transform.y}) scale(${k})`}>
            <g>
              {renderedFeatures.items.map((feat) => {
                if (!feat.d) return null;
                const style = getPolygonStyle(feat.countryId);
                const interactive = Boolean(feat.countryId && activeCountryIds.has(feat.countryId));
                return (
                  <path
                    key={feat.key}
                    d={feat.d}
                    fill={style.fill}
                    stroke={style.stroke}
                    strokeWidth={strokeWidth}
                    strokeLinejoin="round"
                    className={`transition-colors duration-150 ${style.className}`}
                    style={{ cursor: style.cursor }}
                    onPointerEnter={(e) => {
                      if (interactive && e.pointerType === 'mouse') {
                        setHoveredId(feat.countryId);
                      }
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType === 'mouse' && hoveredId === feat.countryId) {
                        setHoveredId(null);
                      }
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTrigger(feat.countryId);
                    }}
                  />
                );
              })}
            </g>

            <g>
              {microstatePins.map(({ country, x, y }) => {
                const pinStyle = getPinStyle(country.id);
                return (
                  <g
                    key={`pin-${country.id}`}
                    transform={`translate(${x},${y})`}
                    style={{ cursor: 'pointer' }}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse') {
                        setHoveredId(country.id);
                      }
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType === 'mouse' && hoveredId === country.id) {
                        setHoveredId(null);
                      }
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTrigger(country.id);
                    }}
                  >
                    {pinStyle.isPulsing && (
                      <circle
                        r={pinVisualRadius * 1.4}
                        fill="none"
                        stroke="#EF4444"
                        strokeWidth={pinStrokeWidth * 1.2}
                        className="map-pin-pulse-ring"
                      />
                    )}
                    <circle
                      r={pinVisualRadius}
                      fill={pinStyle.fill}
                      stroke={pinStyle.stroke}
                      strokeWidth={pinStrokeWidth}
                      className={
                        pinStyle.isPulsing ? 'map-target-pulse' : 'transition-colors duration-150'
                      }
                    />
                    <circle
                      r={pinHitRadius}
                      fill="transparent"
                      aria-label={isExploreMode ? country.name : 'Map location pin'}
                    />
                  </g>
                );
              })}
            </g>
          </g>
        </svg>

        {isExploreMode && hoveredId && COUNTRY_BY_ID[hoveredId] && (
          <div className="pointer-events-none hidden md:flex items-center gap-2 fixed bottom-5 left-5 z-20 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)]/95 border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]">
            <span className="font-medium">{COUNTRY_BY_ID[hoveredId].name}</span>
            <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
            <span className="text-[var(--text-secondary)]">{COUNTRY_BY_ID[hoveredId].capital}</span>
          </div>
        )}
      </div>
    );
  }
);

WorldMap.displayName = 'WorldMap';
