import { Country } from '../types/game';

/**
 * Strips accents/diacritics, punctuation, and extra whitespace for forgiving speedrun typing.
 */
export function normalizeGeoText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`.(),\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const COUNTRY_ALIASES: Record<string, string[]> = {
  '840': ['usa', 'us', 'united states of america', 'america'],
  '826': ['uk', 'britain', 'great britain', 'england'],
  '784': ['uae', 'emirates'],
  '203': ['czech republic'],
  '384': ['ivory coast', 'cote divoire'],
  '180': ['democratic republic of the congo', 'drc', 'congo kinshasa', 'dr congo'],
  '178': ['congo', 'congo brazzaville'],
  '410': ['korea', 'republic of korea'],
  '408': ['dprk'],
  '748': ['swaziland'],
  '132': ['cape verde'],
  '626': ['east timor'],
  '104': ['burma'],
  '807': ['macedonia'],
  '070': ['bosnia'],
  '140': ['car'],
  '336': ['vatican', 'holy see'],
  '659': ['st kitts and nevis', 'st kitts'],
  '662': ['st lucia'],
  '670': ['st vincent and the grenadines', 'st vincent'],
  '780': ['trinidad'],
  '028': ['antigua'],
  '678': ['sao tome'],
  '583': ['fsm', 'federated states of micronesia'],
  '792': ['turkiye'],
  '643': ['russian federation'],
  '528': ['holland'],
};

const CAPITAL_ALIASES: Record<string, string[]> = {
  '840': ['washington', 'washington dc', 'dc'],
  '144': ['colombo', 'kotte', 'sri jayawardenepura'],
  '710': ['cape town', 'bloemfontein'],
  '068': ['la paz'],
  '096': ['bandar seri begawan', 'bsb'],
  '442': ['luxembourg'],
  '414': ['kuwait'],
  '320': ['guatemala'],
  '484': ['mexico'],
  '591': ['panama'],
  '336': ['vatican'],
  '804': ['kiev'],
  '398': ['nur sultan', 'nursultan'],
  '204': ['cotonou'],
  '384': ['abidjan'],
  '458': ['kl'],
  '356': ['delhi'],
  '174': ['moroni'],
  '498': ['chisinau', 'kishinev'],
};

export function matchesCountryTarget(
  input: string,
  country: Country,
  field: 'name' | 'capital'
): boolean {
  const norm = normalizeGeoText(input);
  if (norm.length < 2) return false;

  const primary = normalizeGeoText(field === 'name' ? country.name : country.capital);
  if (norm === primary) return true;

  const aliases = (field === 'name' ? COUNTRY_ALIASES[country.id] : CAPITAL_ALIASES[country.id]) ?? [];
  for (const alias of aliases) {
    if (norm === normalizeGeoText(alias)) return true;
  }

  return false;
}
