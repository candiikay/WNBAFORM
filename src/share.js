/**
 * Poster at 1200×630 using the same `drawField` pipeline as the main ink canvas.
 * @module share
 */

import { drawField, inkLayoutForCanvas } from "./ink-wash.js";

/** @typedef {import('./types.js').NormalizedGame} NormalizedGame */

const POSTER_W = 1200;
const POSTER_H = 630;

/**
 * Map normalized slate → minimal game objects for `ink-wash`.
 * @param {NormalizedGame[]} slate
 */
function inkGamesFromSlate(slate) {
  return slate.map((g) => ({
    id: g.gameId,
    tipoff: g.tipoff,
    awayAbbr: g.awayAbbr,
    homeAbbr: g.homeAbbr,
    homePalette: g.homePalette,
    awayPalette: g.awayPalette,
    homeColor: g.homeColor,
    awayColor: g.awayColor,
    homeColorRaw: g.homeColorRaw,
    awayColorRaw: g.awayColorRaw,
  }));
}

/**
 * Abbrev picks → left/right for `drawField`.
 * @param {NormalizedGame[]} slate
 * @param {Record<string, string>} picksByGameId
 */
function inkPicksFromAbbrev(slate, picksByGameId) {
  /** @type {Record<string, "left" | "right">} */
  const out = {};
  for (const g of slate) {
    const p = picksByGameId[g.gameId];
    if (p === g.awayAbbr) out[g.gameId] = "left";
    else if (p === g.homeAbbr) out[g.gameId] = "right";
  }
  return out;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {NormalizedGame[]} slate
 * @param {Record<string, string>} picksByGameId
 */
export function renderFormForShare(canvas, slate, picksByGameId) {
  if (!canvas) return canvas;
  canvas.width = POSTER_W;
  canvas.height = POSTER_H;
  const n = slate.length;
  if (n === 0) {
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, POSTER_W, POSTER_H);
      ctx.fillStyle = "#f4f1ea";
      ctx.fillRect(0, 0, POSTER_W, POSTER_H);
    }
    return canvas;
  }
  const games = inkGamesFromSlate(slate);
  const picks = inkPicksFromAbbrev(slate, picksByGameId);
  const layout = inkLayoutForCanvas(n, POSTER_W, POSTER_H);
  drawField(canvas, games, picks, layout, 0);
  return canvas;
}
