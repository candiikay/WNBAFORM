/**
 * Shared JSDoc shapes for `NormalizedGame` and `ArtPayload`. No runtime exports.
 */

/**
 * @typedef {Object} NormalizedGame
 * @property {string} gameId
 * @property {string} tipoff
 * @property {string} homeAbbr
 * @property {string} awayAbbr
 * @property {number} homeScore
 * @property {number} awayScore
 * @property {boolean} completed
 * @property {string|null} winnerAbbr
 * @property {number} margin
 * @property {number} totalPoints
 * @property {string} statusDetail
 * @property {string[]} [homePalette]
 * @property {string[]} [awayPalette]
 * @property {string} [homeColor]
 * @property {string} [awayColor]
 * @property {string} [homeColorRaw]
 * @property {string} [awayColorRaw]
 */

/**
 * @typedef {Object} ArtPayload
 * @property {string} title
 * @property {NormalizedGame[]} slate
 * @property {Record<string, string>} picksByGameId
 * @property {NormalizedGame[]} recentFinals
 */

export {};
