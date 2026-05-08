/**
 * WNBA nicknames + wash palette keys for watercolor pick blobs.
 * Abbreviations normalized to ESPN-style strings.
 */

/**
 * ESPN-ish abbrev → nickname + wash key (for palette / labels).
 * @type {Record<string, { nickname: string, wash: string }>}
 */
const TEAMS = {
  ATL: { nickname: "DREAM", wash: "wine" },
  CHI: { nickname: "SKY", wash: "indigo" },
  CON: { nickname: "SUN", wash: "honey" },
  DAL: { nickname: "WINGS", wash: "slate" },
  IND: { nickname: "FEVER", wash: "honey" },
  LAS: { nickname: "SPARKS", wash: "indigo" },
  LA: { nickname: "SPARKS", wash: "indigo" },
  LV: { nickname: "ACES", wash: "wine" },
  GS: { nickname: "VALKYRIES", wash: "indigo" },
  GSV: { nickname: "VALKYRIES", wash: "indigo" },
  GOLDENSTATE: { nickname: "VALKYRIES", wash: "indigo" },
  MIN: { nickname: "LYNX", wash: "mint" },
  NY: { nickname: "LIBERTY", wash: "mint" },
  NYL: { nickname: "LIBERTY", wash: "mint" },
  PHX: { nickname: "MERCURY", wash: "wine" },
  SEA: { nickname: "STORM", wash: "forest" },
  TOR: { nickname: "TEMPO", wash: "slate" },
  TEMPO: { nickname: "TEMPO", wash: "slate" },
  WAS: { nickname: "MYSTICS", wash: "sage" },
  WSH: { nickname: "MYSTICS", wash: "sage" },
};

/**
 * @param {string} abbr
 * @returns {{ nickname: string, wash: string }}
 */
export function teamPresentation(abbr) {
  const k = String(abbr || "")
    .toUpperCase()
    .replace(/\s+/g, "");
  const row = TEAMS[k];
  if (row) return { nickname: row.nickname, wash: row.wash };
  return { nickname: k || "TEAM", wash: "slate" };
}
