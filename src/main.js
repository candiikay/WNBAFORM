/**
 * App entry: load slate from API, persist picks, ink-wash canvas + share poster.
 */

import { fetchNextNormalizedSlate } from "./api.js";
import { teamPresentation } from "./teams.js";
import { downloadPng, sharePngIfSupported } from "./art.js";
import { drawField, inkLayoutForCanvas } from "./ink-wash.js";
import { renderFormForShare } from "./share.js";

/** localStorage blob: slate game ids + picks map (survives refresh). */
const STORAGE_KEY = "form-simplified:picks:v1";

/** @type {import('./types.js').NormalizedGame[]} */
let currentSlate = [];
/** @type {Record<string, string>} */
let picksByGameId = {};

/**
 * Tipoff range string for the slate header.
 * @param {import('./types.js').NormalizedGame[]} slate
 */
function formatWeekRange(slate) {
  if (!slate.length) return "—";
  const times = slate.map((g) => new Date(g.tipoff).getTime());
  const lo = new Date(Math.min(...times));
  const hi = new Date(Math.max(...times));
  const opts = /** @type {const} */ ({
    month: "short",
    day: "numeric",
  });
  const a = lo.toLocaleDateString("en-US", opts).toUpperCase();
  const b = hi.toLocaleDateString("en-US", opts).toUpperCase();
  return `${a} — ${b}`;
}

/** Cached DOM refs from `index.html`. */
const el = {
  status: /** @type {HTMLElement} */ (document.getElementById("status")),
  progress: /** @type {HTMLElement} */ (document.getElementById("progress")),
  weekRange: /** @type {HTMLElement} */ (document.getElementById("week-label")),
  streakMeta: /** @type {HTMLElement | null} */ (
    document.getElementById("streak-meta")
  ),
  btnRefresh: /** @type {HTMLButtonElement} */ (
    document.getElementById("btn-refresh")
  ),
  setAction: /** @type {HTMLButtonElement} */ (
    document.getElementById("set-action")
  ),
  viewForm: /** @type {HTMLButtonElement} */ (
    document.getElementById("view-form")
  ),
  previewDialog: /** @type {HTMLDialogElement | null} */ (
    document.querySelector("#preview-dialog")
  ),
  previewClose: /** @type {HTMLButtonElement | null} */ (
    document.getElementById("preview-close")
  ),
  shareAction: /** @type {HTMLButtonElement} */ (
    document.getElementById("share-action")
  ),
  previewDl: /** @type {HTMLButtonElement} */ (
    document.getElementById("preview-download")
  ),
  preview: /** @type {HTMLCanvasElement} */ (
    document.getElementById("preview-canvas")
  ),
  inkField: /** @type {HTMLCanvasElement | null} */ (
    document.getElementById("ink-field")
  ),
};

/** Persist current picks and slate ids for reuse after refresh. */
function savePicks() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      updatedAt: new Date().toISOString(),
      slateIds: currentSlate.map((g) => g.gameId),
      picksByGameId,
    }),
  );
}

function pickCount() {
  return currentSlate.filter((g) => picksByGameId[g.gameId]).length;
}

function slatePickTarget() {
  return currentSlate.length;
}

/** Progress strip, week label, streak meta, “ready” state on seal button. */
function updateProgress() {
  const n = pickCount();
  const target = slatePickTarget();
  el.progress.textContent = target === 0 ? "—" : `${n} of ${target}`;
  el.weekRange.textContent = formatWeekRange(currentSlate);
  if (el.streakMeta) {
    const days = daysLabelForSlate(currentSlate);
    if (target === 0) el.streakMeta.textContent = "—";
    else if (n >= target) el.streakMeta.textContent = "Ready to seal";
    else if (days) el.streakMeta.textContent = `First tip · ${days}`;
    else el.streakMeta.textContent = "In progress";
  }
  const allPicked = target > 0 && n >= target;
  el.setAction.classList.toggle("ready", allPicked);
}

/** Disable export/share until a new slate is sealed again. */
function hidePosterActions() {
  el.viewForm.hidden = true;
  el.previewDl.disabled = true;
  el.shareAction.disabled = true;
}

/**
 * Relative label until first tip (“Today”, “N days”).
 * @param {import('./types.js').NormalizedGame[]} slate
 */
function daysLabelForSlate(slate) {
  if (!slate.length) return null;
  const earliest = Math.min(
    ...slate.map((g) => new Date(g.tipoff).getTime()),
  );
  const ms = earliest - Date.now();
  if (ms <= 0) return "Today";
  const d = Math.ceil(ms / 86400000);
  return `${d} day${d === 1 ? "" : "s"}`;
}

/**
 * Map slate rows to the minimal objects `drawField` / `ink-wash` expect.
 * @param {import('./types.js').NormalizedGame[]} slate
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
 * One slate row → away=left, home=right for ink layout.
 * @param {import('./types.js').NormalizedGame[]} slate
 */
function inkPicksFromSlate(slate) {
  /** @type {Record<string, "left" | "right">} */
  const out = {};
  for (const g of slate) {
    const p = picksByGameId[g.gameId];
    if (p === g.awayAbbr) out[g.gameId] = "left";
    else if (p === g.homeAbbr) out[g.gameId] = "right";
  }
  return out;
}

let inkRedrawPending = false;
/** Coalesce resize/refresh to one rAF redraw of the ink canvas. */
function scheduleInkRedraw() {
  if (inkRedrawPending) return;
  inkRedrawPending = true;
  requestAnimationFrame(() => {
    inkRedrawPending = false;
    redrawInkField();
  });
}

/** Size canvas to DPR + CSS box, then paint the full ink field. */
function redrawInkField() {
  const canvas = el.inkField;
  if (!canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cssRect = canvas.getBoundingClientRect();
  const cssW = Math.max(280, Math.floor(cssRect.width));
  let cssHeight = cssRect.height;
  if (cssHeight < 8 || !Number.isFinite(cssHeight))
    cssHeight = canvas.offsetHeight;
  const cssH = Math.max(
    200,
    Math.floor(Math.min(600, cssHeight > 8 ? cssHeight : cssW * 0.55)),
  );
  const W = Math.max(280, Math.floor(cssW * dpr));
  const H = Math.max(200, Math.floor(cssH * dpr));
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }

  const n = currentSlate.length;
  if (n === 0) {
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#f4f1ea";
      ctx.fillRect(0, 0, W, H);
    }
    return;
  }

  const games = inkGamesFromSlate(currentSlate);
  const picks = inkPicksFromSlate(currentSlate);
  const layout = inkLayoutForCanvas(n, W, H);
  drawField(canvas, games, picks, layout, 0);
}

/** Hit-test a row band; left half = away, right = home. */
/**
 * @param {number} clientX
 * @param {number} clientY
 */
function pickFromInkField(clientX, clientY) {
  const canvas = el.inkField;
  if (!canvas || currentSlate.length === 0) return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return;
  const sx = canvas.width / rect.width;
  const sy = canvas.height / rect.height;
  const x = (clientX - rect.left) * sx;
  const y = (clientY - rect.top) * sy;
  const layout = inkLayoutForCanvas(
    currentSlate.length,
    canvas.width,
    canvas.height,
  );
  let row = -1;
  for (let i = 0; i < layout.length; i++) {
    const band = layout[i];
    if (!band) continue;
    if (y >= band.midY - band.height / 2 && y <= band.midY + band.height / 2) {
      row = i;
      break;
    }
  }
  if (row < 0) return;
  const game = currentSlate[row];
  const abbr = x < canvas.width / 2 ? game.awayAbbr : game.homeAbbr;
  picksByGameId[game.gameId] = abbr;
  hidePosterActions();
  savePicks();
  scheduleInkRedraw();
  updateProgress();

  const away = teamPresentation(game.awayAbbr);
  const home = teamPresentation(game.homeAbbr);
  const chose = x < canvas.width / 2 ? away.nickname : home.nickname;
  el.status.textContent = `Leaning ${chose}.${pickCount() >= slatePickTarget() ? " Every band is set." : ""}`;
}

/** Fetch next games, reset picks, refresh UI + ink. */
async function loadSlate() {
  hidePosterActions();
  el.status.textContent = "Pulling up the week's slate…";
  try {
    const slate = await fetchNextNormalizedSlate(6);
    currentSlate = slate;
    picksByGameId = {};
    savePicks();
    const demo =
      slate.length > 0 &&
      slate.every((g) =>
        String(g.statusDetail ?? "").includes("Demo slate"),
      );
    let line =
      slate.length >= 6
        ? "Six on the canvas — wash in the visitor on the left, home on the right."
        : `${slate.length} matchup${slate.length === 1 ? "" : "s"} on offer — same rhythm: visitor left, home right.`;
    if (demo && location.protocol === "file:") {
      line =
        "Demo schedule only from this file URL — run a tiny local server (e.g. python3 -m http.server) so live ESPN can load.";
    }
    el.status.textContent = line;
    scheduleInkRedraw();
    updateProgress();
  } catch (e) {
    el.status.textContent =
      e instanceof Error ? e.message : "Schedule didn't load — refresh in a moment.";
    console.error(e);
  }
}

/** Renders poster preview canvas when every game has a pick. */
function generateArt() {
  const target = slatePickTarget();
  if (currentSlate.length === 0 || pickCount() < target) {
    el.status.textContent = "Set every band on the canvas before you seal.";
    return;
  }

  el.setAction.disabled = true;
  el.status.textContent = "Rendering your form…";
  renderFormForShare(el.preview, currentSlate, picksByGameId);
  el.status.textContent = "Yours to export or share — same wash as the canvas.";
  el.previewDl.disabled = false;
  el.shareAction.disabled = false;
  el.setAction.disabled = false;
  el.viewForm.hidden = false;
}

/** Wire buttons, ink pointer, resize; kick off initial slate load. */
function init() {
  el.btnRefresh.addEventListener("click", () => loadSlate());
  el.setAction.addEventListener("click", () => generateArt());
  el.viewForm.addEventListener("click", () => {
    el.previewDialog?.showModal();
  });
  el.previewClose?.addEventListener("click", () => {
    el.previewDialog?.close();
  });
  el.previewDl.addEventListener("click", () =>
    downloadPng(el.preview, "wnba-weekly-form.png"),
  );
  el.shareAction.addEventListener("click", async () => {
    const ok = await sharePngIfSupported(
      el.preview,
      "WNBA weekly form",
      "wnba-weekly-form.png",
    );
    if (!ok) {
      el.status.textContent =
        "Native sharing isn't available here — Export PNG instead.";
    }
  });

  el.setAction.disabled = false;
  el.previewDl.disabled = true;
  el.shareAction.disabled = true;
  window.addEventListener("resize", scheduleInkRedraw);
  /** Match backing-store size only to this element — never parent height (wrapper includes footer). */
  let inkResizeRo = null;
  if (typeof ResizeObserver !== "undefined" && el.inkField) {
    inkResizeRo = new ResizeObserver(() => scheduleInkRedraw());
    inkResizeRo.observe(el.inkField);
  }

  /** Pointer events fire for mouse, touch, and pen — more reliable than click after refresh on mobile. */
  el.inkField?.addEventListener(
    "pointerdown",
    (ev) => {
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      ev.preventDefault();
      pickFromInkField(ev.clientX, ev.clientY);
    },
    { passive: false },
  );
  window.addEventListener("pageshow", (ev) => {
    if (ev.persisted) loadSlate();
  });
  loadSlate();
}

init();
