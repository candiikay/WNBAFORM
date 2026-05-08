import { selectNextGames } from "./espn.js";

const ESPN_WNBA_SCOREBOARD =
  "https://site.api.espn.com/apis/site/v2/sports/basketball/wnba/scoreboard";

const WNBA_CURATED_PALETTES = {
  NYL: ["#8ec8ea", "#000000", "#ff671f"],
  IND: ["#002d62", "#e03a3e", "#fdbb30"],
  LVA: ["#000000", "#a6192e", "#bac3c9"],
  CON: ["#f05a28", "#0c2340", "#9eb8d4"],
  MIN: ["#1d3a8a", "#4594cc", "#f4c542"],
  PHX: ["#201747", "#e56db1", "#f26649"],
  SEA: ["#1f3350", "#fe5000", "#fec52e"],
  CHI: ["#418fde", "#020f3a", "#ffd100"],
  ATL: ["#c8102e", "#5091cd", "#000000"],
  WAS: ["#e03a3e", "#002b5c", "#c4ced4"],
  DAL: ["#ffb81c", "#0c2340", "#f26649"],
  LAS: ["#552583", "#fdb927", "#0c0c0c"],
  GSV: ["#5d2e8c", "#000000", "#ffc72c"],
};

const STATIC_ROWS = [
  ["Liberty", "Fever", "NYL", "IND", "SAT", [2026, 4, 2, 19, 0], "#5c6f80", "#8a6a4a"],
  ["Aces", "Sun", "LVA", "CON", "SUN", [2026, 4, 3, 20, 0], "#6b5048", "#7a5048"],
  ["Lynx", "Mercury", "MIN", "PHX", "MON", [2026, 4, 4, 23, 30], "#3d4f68", "#6a5580"],
  ["Storm", "Sky", "SEA", "CHI", "TUE", [2026, 4, 5, 22, 0], "#4a5a5e", "#5c5a58"],
  ["Mystics", "Dream", "WAS", "ATL", "WED", [2026, 4, 6, 23, 0], "#6b5558", "#7a5050"],
  ["Sparks", "Wings", "LAS", "DAL", "THU", [2026, 4, 7, 2, 0], "#5a4868", "#6a6248"],
];

const STATIC_SCHEDULE = STATIC_ROWS.map((row, i) => {
  const [home, away, homeAbbr, awayAbbr, day, utc, homeColor, awayColor] = row;
  const [y, mo, d, h, mi] = utc;
  const hp = WNBA_CURATED_PALETTES[homeAbbr];
  const ap = WNBA_CURATED_PALETTES[awayAbbr];
  return {
    id: `static-${i}`,
    gameId: `static-${i}`,
    eventId: null,
    home,
    away,
    homeAbbr,
    awayAbbr,
    day,
    homeScore: 0,
    awayScore: 0,
    completed: false,
    winnerAbbr: null,
    margin: 0,
    totalPoints: 0,
    statusDetail: "Demo slate · connect for live ESPN",
    startTime: new Date(Date.UTC(y, mo, d, h, mi)).toISOString(),
    homeColor,
    awayColor,
    homeColorRaw: hp[0],
    awayColorRaw: ap[0],
    homePalette: [...hp],
    awayPalette: [...ap],
  };
});

const DAY_NAMES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function padRange(start, days) {
  const fmt = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}${m}${day}`;
  };
  const end = new Date(start);
  end.setDate(end.getDate() + days);
  return `${fmt(start)}-${fmt(end)}`;
}

export function muteTeamColor(hex) {
  if (!hex || typeof hex !== "string") return "#6b6560";
  let h = hex.replace(/^#/, "");
  if (h.length === 3) {
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  }
  const num = parseInt(h, 16);
  if (Number.isNaN(num)) return "#6b6560";
  let r = (num >> 16) & 255;
  let g = (num >> 8) & 255;
  let b = num & 255;
  const lr = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  r = Math.round(r * 0.68 + lr * 0.32);
  g = Math.round(g * 0.68 + lr * 0.32);
  b = Math.round(b * 0.68 + lr * 0.32);
  const mix = 0.07;
  const cream = { r: 237, g: 232, b: 224 };
  r = Math.round(r * (1 - mix) + cream.r * mix);
  g = Math.round(g * (1 - mix) + cream.g * mix);
  b = Math.round(b * (1 - mix) + cream.b * mix);
  const out = ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  return `#${out}`;
}

function hexToRgb(hex) {
  let h = String(hex || "").replace(/^#/, "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const num = parseInt(h, 16);
  if (Number.isNaN(num) || h.length !== 6) return { r: 107, g: 101, b: 96 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgbToHex(rgb) {
  const c = (x) =>
    Math.max(0, Math.min(255, Math.round(x)))
      .toString(16)
      .padStart(2, "0");
  return `#${c(rgb.r)}${c(rgb.g)}${c(rgb.b)}`;
}

function mixRgb(a, b, t) {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

function colorDistance(a, b) {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

function normalizeTeamHex(hex) {
  if (!hex || typeof hex !== "string") return "#6b6560";
  let h = hex.replace(/^#/, "").trim();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6) return "#6b6560";
  const num = parseInt(h, 16);
  if (Number.isNaN(num)) return "#6b6560";
  return `#${h.toLowerCase()}`;
}

function lightenHex(hex, t) {
  const white = { r: 255, g: 255, b: 255 };
  return rgbToHex(mixRgb(hexToRgb(hex), white, t));
}

function darkenHex(hex, t) {
  const nearBlack = { r: 18, g: 20, b: 22 };
  return rgbToHex(mixRgb(hexToRgb(hex), nearBlack, t));
}

function saturateHex(hex, amt) {
  const rgb = hexToRgb(hex);
  const lum = 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
  const out = {
    r: rgb.r + (rgb.r - lum) * amt,
    g: rgb.g + (rgb.g - lum) * amt,
    b: rgb.b + (rgb.b - lum) * amt,
  };
  return rgbToHex({
    r: Math.max(0, Math.min(255, out.r)),
    g: Math.max(0, Math.min(255, out.g)),
    b: Math.max(0, Math.min(255, out.b)),
  });
}

function spreadPaletteTriplet(p0, p1, p2, minD = 46) {
  let h0 = normalizeTeamHex(p0);
  let h1 = normalizeTeamHex(p1);
  let h2 = normalizeTeamHex(p2);
  const lum = (hex) => {
    const { r, g, b } = hexToRgb(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const apart = (a, b, darkenB) => {
    if (colorDistance(hexToRgb(a), hexToRgb(b)) >= minD) return b;
    return lum(a) > 120
      ? darkenHex(a, darkenB ? 0.38 : 0.22)
      : lightenHex(a, 0.26);
  };
  h1 = apart(h0, h1, true);
  h2 = apart(h0, h2, false);
  if (colorDistance(hexToRgb(h1), hexToRgb(h2)) < minD) {
    h2 = saturateHex(lightenHex(h1, 0.2), 0.18);
  }
  if (colorDistance(hexToRgb(h1), hexToRgb(h2)) < minD) {
    h2 = darkenHex(h0, 0.36);
  }
  if (colorDistance(hexToRgb(h0), hexToRgb(h2)) < minD) {
    h2 = lightenHex(h0, 0.24);
  }
  return [h0, h1, h2].map(normalizeTeamHex);
}

export function artPaletteFromEspnTeam(team) {
  const abbr = String(team?.abbreviation || "")
    .trim()
    .toUpperCase();
  if (abbr && WNBA_CURATED_PALETTES[abbr]) {
    const [a, b, c] = WNBA_CURATED_PALETTES[abbr].map((hex) =>
      normalizeTeamHex(hex),
    );
    return spreadPaletteTriplet(a, b, c, 44);
  }

  let p0 = saturateHex(normalizeTeamHex(team?.color || "666666"), 0.1);
  let p1 = normalizeTeamHex(team?.alternateColor || "");
  const rgb0 = hexToRgb(p0);
  const rgb1 = p1 ? hexToRgb(p1) : null;
  if (!p1 || !rgb1 || colorDistance(rgb0, rgb1) < 32) {
    p1 = darkenHex(p0, 0.22);
  }
  if (colorDistance(hexToRgb(p0), hexToRgb(p1)) < 30) {
    p1 = lightenHex(p0, 0.14);
  }
  p1 = saturateHex(p1, 0.1);
  let p2 = rgbToHex(mixRgb(hexToRgb(p0), hexToRgb(p1), 0.32));
  if (colorDistance(hexToRgb(p0), hexToRgb(p2)) < 28) {
    p2 = lightenHex(p0, 0.16);
  }
  p2 = saturateHex(p2, 0.1);
  return spreadPaletteTriplet(p0, p1, p2, 44);
}

export function artPaletteForSide(game, side) {
  const key = side === "home" ? "homePalette" : "awayPalette";
  const rawKey = side === "home" ? "homeColorRaw" : "awayColorRaw";
  const fallbackHex = side === "home" ? game?.homeColor : game?.awayColor;
  const pal = game?.[key];
  if (Array.isArray(pal) && pal.length >= 3) {
    const [a, b, c] = pal.slice(0, 3).map((h) => normalizeTeamHex(h));
    return spreadPaletteTriplet(a, b, c, 42);
  }
  if (Array.isArray(pal) && pal.length === 2) {
    const a = normalizeTeamHex(pal[0]);
    const b = normalizeTeamHex(pal[1]);
    const c = rgbToHex(mixRgb(hexToRgb(a), hexToRgb(b), 0.35));
    return spreadPaletteTriplet(a, b, c, 42);
  }
  const base = normalizeTeamHex(game?.[rawKey] || fallbackHex || "#6b6560");
  return spreadPaletteTriplet(base, lightenHex(base, 0.18), darkenHex(base, 0.26), 42);
}

export function artPaletteForPick(game, pickDirection) {
  return artPaletteForSide(game, pickDirection === "left" ? "away" : "home");
}

function parseEspnEvents(data) {
  const events = data?.events;
  if (!Array.isArray(events) || events.length === 0) return [];

  const games = [];
  for (const ev of events) {
    const comp = ev.competitions?.[0];
    const teams = comp?.competitors;
    if (!teams || teams.length < 2) continue;

    const home = teams.find((c) => c.homeAway === "home");
    const away = teams.find((c) => c.homeAway === "away");
    if (!home?.team || !away?.team) continue;

    const ab = (t) => String(t?.abbreviation || "").trim();
    if (!ab(home.team) || !ab(away.team)) continue;

    const d = new Date(comp.date || ev.date);
    const day = DAY_NAMES[d.getUTCDay()];
    const homeScore = Number(home.score ?? 0);
    const awayScore = Number(away.score ?? 0);
    const statusType = comp.status?.type?.name ?? "";
    const state = comp.status?.type?.state ?? "";
    const completed = state === "post" || statusType === "STATUS_FINAL";
    const winnerAbbr =
      completed && homeScore !== awayScore
        ? homeScore > awayScore
          ? home.team.abbreviation
          : away.team.abbreviation
        : null;

    games.push({
      id: String(ev.id),
      gameId: String(ev.id),
      eventId: ev.id,
      home: home.team.shortDisplayName || home.team.name,
      away: away.team.shortDisplayName || away.team.name,
      homeAbbr: home.team.abbreviation,
      awayAbbr: away.team.abbreviation,
      day,
      homeScore,
      awayScore,
      completed,
      winnerAbbr,
      margin: Math.abs(homeScore - awayScore),
      totalPoints: homeScore + awayScore,
      statusDetail: comp.status?.type?.shortDetail ?? "",
      homeColor: muteTeamColor(home.team.color || "888888"),
      awayColor: muteTeamColor(away.team.color || "888888"),
      homePalette: artPaletteFromEspnTeam(home.team),
      awayPalette: artPaletteFromEspnTeam(away.team),
      homeColorRaw: normalizeTeamHex(home.team.color || "888888"),
      awayColorRaw: normalizeTeamHex(away.team.color || "888888"),
      startTime: comp.date || ev.date,
    });
  }

  games.sort(
    (a, b) =>
      new Date(String(a.startTime)).getTime() -
      new Date(String(b.startTime)).getTime(),
  );
  return games;
}

export async function fetchSchedule() {
  const start = new Date();
  start.setDate(start.getDate() - 1);
  const ranges = [
    padRange(start, 10),
    padRange(new Date(start.getTime() + 11 * 86400000), 14),
  ];

  for (const dates of ranges) {
    const url = `${ESPN_WNBA_SCOREBOARD}?dates=${dates}&limit=100`;
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      const games = parseEspnEvents(data);
      if (games.length > 0) return games;
    } catch {}
  }

  return STATIC_SCHEDULE;
}

export async function fetchNextNormalizedSlate(limit = 6) {
  const rows = await fetchSchedule();
  const sorted = [...rows].sort(
    (a, b) =>
      new Date(String(a.startTime)).getTime() -
      new Date(String(b.startTime)).getTime(),
  );
  const normalized = sorted.map(scheduleRowToNormalized);
  return selectNextGames(normalized, limit);
}

function scheduleRowToNormalized(row) {
  const gameId = String(row.gameId ?? row.id);
  const tipoff = String(
    row.startTime ?? row.tipoff ?? new Date().toISOString(),
  );
  const homeAbbr = String(row.homeAbbr ?? "");
  const awayAbbr = String(row.awayAbbr ?? "");
  return {
    gameId,
    tipoff,
    homeAbbr,
    awayAbbr,
    homeScore: Number(row.homeScore ?? 0),
    awayScore: Number(row.awayScore ?? 0),
    completed: Boolean(row.completed),
    winnerAbbr:
      row.winnerAbbr === null || row.winnerAbbr === undefined
        ? null
        : String(row.winnerAbbr),
    margin: Number(row.margin ?? 0),
    totalPoints: Number(row.totalPoints ?? 0),
    statusDetail: String(row.statusDetail ?? ""),
    homePalette: Array.isArray(row.homePalette)
      ? row.homePalette.slice()
      : undefined,
    awayPalette: Array.isArray(row.awayPalette)
      ? row.awayPalette.slice()
      : undefined,
    homeColor: typeof row.homeColor === "string" ? row.homeColor : undefined,
    awayColor: typeof row.awayColor === "string" ? row.awayColor : undefined,
    homeColorRaw:
      typeof row.homeColorRaw === "string" ? row.homeColorRaw : undefined,
    awayColorRaw:
      typeof row.awayColorRaw === "string" ? row.awayColorRaw : undefined,
  };
}

