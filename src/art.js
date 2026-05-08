/**
 * Watercolor-style share card (canvas 2D): blooms from recent-final stats, slate rows, FORM footer.
 * @module art
 */

/** Seeded PRNG: stable across reloads for the same payload. */
function seededRandom(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 1_000_000) / 1_000_000;
  };
}

/**
 * @param {import('./types.js').ArtPayload} payload
 * @param {HTMLCanvasElement} [target]
 */
export function renderWatercolorArt(payload, target) {
  const W = 1200;
  const H = 630;
  const canvas =
    target ??
    (typeof document !== "undefined"
      ? document.createElement("canvas")
      : /** @type {HTMLCanvasElement} */ ({}));

  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const seed =
    payload.title +
    payload.slate.map((g) => g.gameId).join("") +
    Object.values(payload.picksByGameId).join("");
  const rnd = seededRandom(seed);

  // Paper, radial blooms (stats tweak density), grain, headline band
  ctx.fillStyle = "#f0ebe3";
  ctx.fillRect(0, 0, W, H);

  const finals = payload.recentFinals;
  const avgMargin =
    finals.length > 0
      ? finals.reduce((s, g) => s + g.margin, 0) / finals.length
      : 14;
  const avgTotal =
    finals.length > 0
      ? finals.reduce((s, g) => s + g.totalPoints, 0) / finals.length
      : 160;

  const palettes = [
    { hue: 168, sat: 38, spread: 22 },
    { hue: 215, sat: 28, spread: 18 },
    { hue: 42, sat: 55, spread: 20 },
    { hue: 350, sat: 42, spread: 14 },
    { hue: 255, sat: 22, spread: 12 },
  ];

  const blooms = Math.min(42, 20 + Math.round(avgMargin));
  ctx.globalCompositeOperation = "multiply";

  for (let i = 0; i < blooms; i++) {
    const cx = rnd() * W;
    const cy = rnd() * H;
    const r = 36 + rnd() * 170 * (0.55 + avgTotal / 220);
    const pal = palettes[i % palettes.length];
    const hue = pal.hue + (rnd() - 0.5) * pal.spread;
    const sat = pal.sat + rnd() * 12;
    const light = 48 + rnd() * 18;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const alpha = 0.06 + rnd() * 0.12 + avgMargin / 500;
    g.addColorStop(0, `hsla(${hue},${sat}%,${light}%,${alpha})`);
    g.addColorStop(
      0.55,
      `hsla(${hue + 6},${Math.max(15, sat - 8)}%,${light + 4}%,${alpha * 0.45})`,
    );
    g.addColorStop(1, "hsla(40,20%,90%,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grain on paper
  for (let i = 0; i < 7000; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const s = rnd() * 1.8;
    ctx.fillStyle = `rgba(55,48,40,${0.02 + rnd() * 0.05})`;
    ctx.fillRect(x, y, s, s);
  }

  ctx.globalCompositeOperation = "source-over";

  const band = ctx.createLinearGradient(0, H * 0.06, 0, H * 0.4);
  band.addColorStop(0, "rgba(255, 252, 246, 0.72)");
  band.addColorStop(1, "rgba(240, 235, 227, 0)");
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, W, H * 0.42);

  ctx.font = "italic 500 46px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = "#1c1b1a";
  ctx.fillText(payload.title, 48, 78);

  ctx.font = "500 11px system-ui, sans-serif";
  ctx.fillStyle = "rgba(80, 76, 70, 0.85)";
  const sub =
    finals.length > 0
      ? `RECENT FINALS · AVG MARGIN ${avgMargin.toFixed(1)} · AVG TOTAL ${avgTotal.toFixed(0)}`
      : "ADD RECENT GAMES TO DEEPEN THE WASH";
  ctx.fillText(sub, 48, 110);

  // Matchup rows (rounded chips + pick caption)
  let py = 152;
  ctx.font = "italic 500 20px Georgia, 'Times New Roman', serif";
  for (const g of payload.slate) {
    const pick = payload.picksByGameId[g.gameId];
    const label = `${g.awayAbbr} @ ${g.homeAbbr}`;
    const chip =
      pick === g.homeAbbr
        ? `Take: ${g.homeAbbr}`
        : pick === g.awayAbbr
          ? `Take: ${g.awayAbbr}`
          : "—";

    const bx = 48;
    const by = py;
    const bw = 540;
    const bh = 52;

    ctx.globalCompositeOperation = "multiply";
    const wash = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    wash.addColorStop(0, "rgba(53, 80, 122, 0.16)");
    wash.addColorStop(0.45, "rgba(180, 140, 70, 0.12)");
    wash.addColorStop(1, "rgba(90, 75, 110, 0.1)");
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 10);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";

    ctx.strokeStyle = "rgba(28, 27, 26, 0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 10);
    ctx.stroke();

    ctx.fillStyle = "#1c1b1a";
    ctx.fillText(label, bx + 16, by + 24);
    ctx.fillStyle = "rgba(80, 76, 70, 0.92)";
    ctx.font = "500 12px system-ui, DM Sans, sans-serif";
    ctx.fillText(chip, bx + 16, by + 42);
    ctx.font = "italic 500 20px Georgia, 'Times New Roman', serif";
    py += bh + 14;
  }

  ctx.font = "500 11px system-ui, DM Sans, sans-serif";
  ctx.fillStyle = "rgba(111, 106, 98, 0.75)";
  ctx.fillText("FORM · WNBA · ESPN API · LOCAL", 48, H - 32);

  return canvas;
}

/** Polyfill older browsers for roundRect if missing */
if (
  typeof CanvasRenderingContext2D !== "undefined" &&
  !CanvasRenderingContext2D.prototype.roundRect
) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rad = typeof r === "number" ? r : 0;
    this.beginPath();
    this.moveTo(x + rad, y);
    this.lineTo(x + w - rad, y);
    this.quadraticCurveTo(x + w, y, x + w, y + rad);
    this.lineTo(x + w, y + h - rad);
    this.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    this.lineTo(x + rad, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - rad);
    this.lineTo(x, y + rad);
    this.quadraticCurveTo(x, y, x + rad, y);
    this.closePath();
  };
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {string} filename
 */
export function downloadPng(canvas, filename = "wnba-weekly-form.png") {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }, "image/png");
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {string} title
 * @param {string} [filename]
 */
export async function sharePngIfSupported(canvas, title, filename) {
  const nav = /** @type {Navigator & { share?: unknown; canShare?: (d: ShareData) => boolean }} */ (
    navigator
  );
  if (typeof nav.share !== "function") return false;

  const blob = await new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png"),
  );
  if (!blob) return false;

  const name = filename ?? "wnba-weekly-form.png";
  const file = new File([blob], name, { type: "image/png" });
  const shareData = { files: [file], title };
  if (typeof nav.canShare === "function" && !nav.canShare(shareData)) return false;
  await nav.share(shareData);
  return true;
}
