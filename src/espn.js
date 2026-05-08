

const WNBA_SCOREBOARD =
  "https://site.api.espn.com/apis/site/v2/sports/basketball/wnba/scoreboard";

/** `YYYYMMDD` for a single-day scoreboard request. */
function formatEspnDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  // No separators: matches ESPN `dates=` query format (e.g. 20250701).
  return `${y}${m}${day}`;
}

/**
 * GET WNBA scoreboard JSON for one calendar day.
 * @param {string} yyyymmdd `YYYYMMDD` from {@link formatEspnDate}.
 */
export async function fetchScoreboard(yyyymmdd) {
  const url = `${WNBA_SCOREBOARD}?dates=${yyyymmdd}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`ESPN ${res.status}: ${url}`);
  return res.json();
}

/**
 * Map ESPN scoreboardto our game shape (teams, scores, final state).

 * @param {unknown} raw Response body from {@link fetchScoreboard}.
 * @returns {import('./types.js').NormalizedGame[]}
 */
export function normalizeGamesFromScoreboard(raw) {
  // ESPN lists each game under `events`; each event has one primary `competitions[0]`.
  const events = Array.isArray(raw?.events) ? raw.events : [];
  /** @type {import('./types.js').NormalizedGame[]} */
  const out = [];

  for (const ev of events) {
    const comp = ev?.competitions?.[0];
    if (!comp) continue;

    const teams = Array.isArray(comp.competitors) ? comp.competitors : [];
    const home = teams.find((t) => t.homeAway === "home");
    const away = teams.find((t) => t.homeAway === "away");
    if (!home?.team || !away?.team) continue;

    const statusType = comp.status?.type?.name ?? "";
    const state = comp.status?.type?.state ?? "";
    const completed = state === "post" || statusType === "STATUS_FINAL";

    const homeScore = Number(home.score ?? 0);
    const awayScore = Number(away.score ?? 0);
    const margin = Math.abs(homeScore - awayScore);
    const totalPoints = homeScore + awayScore;

    const winnerAbbr =
      completed && homeScore !== awayScore
        ? homeScore > awayScore
          ? home.team.abbreviation
          : away.team.abbreviation
        : null;

    const tipoff =
      comp.date ?? comp.startDate ?? ev.date ?? new Date().toISOString();

    out.push({
      gameId: String(ev.id ?? comp.id ?? `${away.team.abbreviation}-${home.team.abbreviation}-${tipoff}`),
      tipoff,
      homeAbbr: home.team.abbreviation,
      awayAbbr: away.team.abbreviation,
      homeScore,
      awayScore,
      completed,
      winnerAbbr,
      margin,
      totalPoints,
      statusDetail: comp.status?.type?.shortDetail ?? "",
    });
  }

  return out;
}

/**
 * @param {import('./types.js').NormalizedGame[]} games
 * @param {number} limit
 */
export function selectNextGames(games, limit = 6) {
  const sorted = [...games].sort(
    (a, b) => new Date(a.tipoff).getTime() - new Date(b.tipoff).getTime(),
  );

  const upcoming = sorted.filter((g) => !g.completed);
  if (upcoming.length >= limit) return upcoming.slice(0, limit);

  const mixed = sorted.filter(
    (g, i, arr) => arr.findIndex((x) => x.gameId === g.gameId) === i,
  );
  return mixed.slice(0, limit);
}

/**
 * Merge scoreboards day-by-day until six upcoming games are available (or `maxDays`).
 * @param {Date} [start]
 * @param {number} [maxDays]
 */
export async function fetchNextFourSlate(start = new Date(), maxDays = 28) {
  const need = 6;
  /** @type {Map<string, import('./types.js').NormalizedGame>} */
  const byId = new Map();

  for (let i = 0; i < maxDays; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const raw = await fetchScoreboard(formatEspnDate(d));
    const batch = normalizeGamesFromScoreboard(raw);
    for (const g of batch) {
      if (!byId.has(g.gameId)) byId.set(g.gameId, g);
    }
    const slate = selectNextGames([...byId.values()], need);
    if (slate.length >= need) return slate.slice(0, need);
  }

  return selectNextGames([...byId.values()], need);
}

/**
 * Recent final games for art parameters (last `daySpan` days, up to `maxGames`).
 * @param {number} daySpan
 * @param {number} maxGames
 */
export async function fetchRecentFinalGames(daySpan = 10, maxGames = 12) {
  /** @type {import('./types.js').NormalizedGame[]} */
  const finals = [];
  const today = new Date();

  for (let i = 1; i <= daySpan && finals.length < maxGames; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    let raw;
    try {
      raw = await fetchScoreboard(formatEspnDate(d));
    } catch {
      continue;
    }
    const batch = normalizeGamesFromScoreboard(raw).filter((g) => g.completed);
    for (const g of batch) {
      if (!finals.some((x) => x.gameId === g.gameId)) finals.push(g);
    }
  }

  return finals.slice(0, maxGames);
}
