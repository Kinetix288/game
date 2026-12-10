import { getLandBorderedCountryIds, FEATURES_BY_COUNTRY_ID } from '../data/atlas';
import { COUNTRY_BY_ID, getCountriesByRegion } from '../data/countries';
import { AttemptTier, Country, CountryResult, QuizConfig } from '../types/game';
import { seededShuffle } from './prng';

/**
 * Generates the deterministic ordered list of Countries for any quiz mode.
 */
export function buildQuizQueue(config: QuizConfig): Country[] {
  if (config.customIds && config.customIds.length > 0) {
    const customCountries = config.customIds
      .map((id) => COUNTRY_BY_ID[id])
      .filter((c): c is Country => Boolean(c));
    return seededShuffle(customCountries, `${config.seed}-custom`);
  }

  let pool = getCountriesByRegion(config.region);

  if (config.mode === 'borders') {
    const poolSet = new Set(pool.map((c) => c.id));
    const borderedIds = new Set(getLandBorderedCountryIds(poolSet));
    const filtered = pool.filter((c) => borderedIds.has(c.id));
    if (filtered.length > 0) pool = filtered;
  } else if (config.mode === 'silhouette') {
    // Only include countries that have crisp polygon geometry in world-atlas
    const filtered = pool.filter((c) => Boolean(FEATURES_BY_COUNTRY_ID[c.id]) && !c.isMicrostate);
    if (filtered.length >= 4) pool = filtered;
  }

  const shuffled = seededShuffle(pool, `${config.seed}-${config.region}-${config.mode}`);

  // Sudden Death always uses the entire shuffled pool so the streak can run high
  if (config.mode === 'sudden-death-map' || config.mode === 'sudden-death-flags') {
    return shuffled;
  }

  if (config.mode === 'borders') {
    const maxBorders = config.length === 'sprint20' ? 10 : Math.min(20, shuffled.length);
    return shuffled.slice(0, maxBorders);
  }

  if (config.length === 'sprint20' && shuffled.length > 20) {
    return shuffled.slice(0, 20);
  }
  return shuffled;
}

/**
 * Deterministically generates 4 options (1 target + 3 distractors) for Flag & Silhouette Quiz rounds.
 */
export function buildChoiceOptions(
  target: Country,
  regionPool: Country[],
  allPool: Country[],
  seed: string,
  questionIndex: number
): Country[] {
  const sameRegionOthers = regionPool.filter((c) => c.id !== target.id);
  const fallbackOthers = allPool.filter(
    (c) => c.id !== target.id && !sameRegionOthers.some((s) => s.id === c.id)
  );

  const shuffledRegion = seededShuffle(sameRegionOthers, `${seed}-opt-r-${questionIndex}-${target.id}`);
  const distractors = shuffledRegion.slice(0, 3);

  if (distractors.length < 3) {
    const extra = seededShuffle(fallbackOthers, `${seed}-opt-w-${questionIndex}-${target.id}`).slice(
      0,
      3 - distractors.length
    );
    distractors.push(...extra);
  }

  return seededShuffle([target, ...distractors], `${seed}-opt-order-${questionIndex}-${target.id}`);
}

export function getAttemptTier(wrongAttempts: number): AttemptTier {
  if (wrongAttempts <= 0) return 'first';
  if (wrongAttempts === 1) return 'second';
  if (wrongAttempts === 2) return 'third';
  return 'missed';
}

export function computeAccuracy(results: CountryResult[], currentWrongAttempts = 0): number {
  const solvedCount = results.length;
  const totalClicks =
    results.reduce((acc, r) => acc + r.attempts, 0) + currentWrongAttempts;
  if (totalClicks === 0) return 100;
  return Math.max(0, Math.min(100, Math.round((solvedCount / totalClicks) * 100)));
}

export function getTierColor(tier: AttemptTier): string {
  switch (tier) {
    case 'first':
      return '#10B981';
    case 'second':
      return '#F59E0B';
    case 'third':
      return '#F97316';
    case 'missed':
      return '#EF4444';
  }
}

export function getTierLabel(tier: AttemptTier): string {
  switch (tier) {
    case 'first':
      return '1st try';
    case 'second':
      return '2nd try';
    case 'third':
      return '3rd try';
    case 'missed':
      return 'Missed';
  }
}
