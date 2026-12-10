import { feature, neighbors } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import worldAtlasRaw from 'world-atlas/countries-50m.json';
import { COUNTRY_BY_ID, resolveAtlasFeatureId } from './countries';

export interface AtlasProperties {
  name?: string;
}

export interface ParsedAtlasFeature {
  key: string;
  countryId: string | null;
  rawName: string;
  feature: Feature<Geometry, AtlasProperties>;
}

const topology = worldAtlasRaw as unknown as Topology<{
  countries: GeometryCollection<AtlasProperties>;
}>;

const parsedFeatureCollection = feature(
  topology,
  topology.objects.countries
) as FeatureCollection<Geometry, AtlasProperties>;

/**
 * All world-atlas/countries-50m.json features excluding Antarctica (010),
 * parsed once at module load for WorldMap, HubMapBackdrop, Heatmap, and Silhouettes.
 */
export const ATLAS_FEATURES: ParsedAtlasFeature[] = (() => {
  const out: ParsedAtlasFeature[] = [];
  parsedFeatureCollection.features.forEach((f, idx) => {
    const rawId = f.id;
    const rawName = f.properties?.name ?? '';
    const padded =
      rawId !== undefined && rawId !== null ? String(rawId).padStart(3, '0') : '';
    if (padded === '010' || rawName === 'Antarctica') return;
    const countryId = resolveAtlasFeatureId(rawId, rawName);
    out.push({
      key: `${countryId ?? 'terr'}-${idx}`,
      countryId,
      rawName,
      feature: f,
    });
  });
  return out;
})();

/**
 * Lookup of GeoJSON FeatureCollection per country ID for crisp single-country silhouettes.
 */
export const FEATURES_BY_COUNTRY_ID: Record<string, FeatureCollection<Geometry, AtlasProperties>> = (() => {
  const grouped: Record<string, Feature<Geometry, AtlasProperties>[]> = {};
  for (const item of ATLAS_FEATURES) {
    if (!item.countryId) continue;
    if (!grouped[item.countryId]) grouped[item.countryId] = [];
    grouped[item.countryId].push(item.feature);
  }
  const map: Record<string, FeatureCollection<Geometry, AtlasProperties>> = {};
  for (const [id, feats] of Object.entries(grouped)) {
    map[id] = { type: 'FeatureCollection', features: feats };
  }
  return map;
})();

/**
 * Exact land-border neighbor graph computed directly from world-atlas TopoJSON
 * using topojson-client neighbors(), augmented with verified microstate border pairs.
 */
export const BORDER_NEIGHBORS: Record<string, string[]> = (() => {
  const geoms = topology.objects.countries.geometries;
  const rawAdjacency = neighbors(geoms);
  const graph: Record<string, Set<string>> = {};

  const link = (a: string, b: string) => {
    if (a === b || !COUNTRY_BY_ID[a] || !COUNTRY_BY_ID[b]) return;
    if (!graph[a]) graph[a] = new Set();
    if (!graph[b]) graph[b] = new Set();
    graph[a].add(b);
    graph[b].add(a);
  };

  geoms.forEach((g, idx) => {
    const propsA = g.properties as AtlasProperties | undefined;
    const idA = resolveAtlasFeatureId(g.id, propsA?.name);
    if (!idA) return;
    for (const neighborIdx of rawAdjacency[idx] ?? []) {
      const ng = geoms[neighborIdx];
      if (!ng) continue;
      const propsB = ng.properties as AtlasProperties | undefined;
      const idB = resolveAtlasFeatureId(ng.id, propsB?.name);
      if (idB) link(idA, idB);
    }
  });

  // Explicit microstate & tiny-border pair guarantees
  const guaranteedPairs: Array<[string, string]> = [
    ['336', '380'], // Vatican City - Italy
    ['674', '380'], // San Marino - Italy
    ['492', '250'], // Monaco - France
    ['020', '250'], // Andorra - France
    ['020', '724'], // Andorra - Spain
    ['438', '756'], // Liechtenstein - Switzerland
    ['438', '040'], // Liechtenstein - Austria
    ['426', '710'], // Lesotho - South Africa
    ['748', '710'], // Eswatini - South Africa
    ['748', '508'], // Eswatini - Mozambique
    ['096', '458'], // Brunei - Malaysia
    ['270', '686'], // Gambia - Senegal
    ['275', '376'], // Palestine - Israel
    ['275', '400'], // Palestine - Jordan
    ['275', '818'], // Palestine - Egypt
    ['XKX', '688'], // Kosovo - Serbia
    ['XKX', '008'], // Kosovo - Albania
    ['XKX', '499'], // Kosovo - Montenegro
    ['XKX', '807'], // Kosovo - North Macedonia
  ];
  for (const [a, b] of guaranteedPairs) {
    link(a, b);
  }

  const out: Record<string, string[]> = {};
  for (const [id, set] of Object.entries(graph)) {
    out[id] = Array.from(set).sort();
  }
  return out;
})();

/**
 * Returns country IDs that have at least 1 land neighbor (ideal for Borders & Neighbors quiz).
 */
export function getLandBorderedCountryIds(poolIds: Set<string>): string[] {
  return Array.from(poolIds).filter((id) => {
    const n = BORDER_NEIGHBORS[id];
    if (!n || n.length === 0) return false;
    // Require at least 1 neighbor inside the active region pool
    return n.some((nbId) => poolIds.has(nbId));
  });
}
