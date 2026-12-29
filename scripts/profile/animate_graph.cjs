const fs = require("node:fs");
const path = require("node:path");

const GRAPH_TITLE = "CONTRIBUIÇÕES";
const GRAPH_USERNAME = "blightghp";
// Janela móvel e recente: em 365 dias, os meses sem registro viravam uma longa
// linha vazia que espremia o trabalho atual num canto.
const WINDOW_WEEKS = 26;
const GRAPHQL_ENDPOINT = "https://api.github.com/graphql";
const outputPath = path.resolve(__dirname, "../../assets/activity_flow.svg");

const WEEK_MS = 7 * 86_400_000;
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
// Paleta do perfil, a mesma do cabeçalho: preto, vermelho e branco.
const INK = {
  surface: "#050507",
  chrome: "#0d0d11",
  grid: "#1d1d23",
  mute: "#26262c",
  faint: "#5d5d66",
  dim: "#8a8a93",
  red: "#e01b24",
  white: "#f2f2f2",
};

// Semanas começam no domingo (UTC), como no calendário do GitHub.
function weekStart(date) {
  const start = new Date(date);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());
  return start;
}

function contributionWindow(now = new Date()) {
  const end = new Date(now);
  end.setUTCHours(23, 59, 59, 999);
  const start = weekStart(end);
  start.setUTCDate(start.getUTCDate() - 7 * (WINDOW_WEEKS - 1));
  return { from: start.toISOString(), to: end.toISOString() };
}

function normalizeContributionDays(calendar) {
  if (!calendar || !Array.isArray(calendar.weeks)) {
    throw new Error("GitHub returned an invalid contribution calendar");
  }

  const days = calendar.weeks
    .flatMap((week) => week?.contributionDays ?? [])
    .map((day) => ({ date: day?.date, count: day?.contributionCount }))
    .sort((left, right) => left.date?.localeCompare(right.date));

  if (days.length === 0 || days.length > 371) {
    throw new Error(`GitHub returned an invalid number of contribution days: ${days.length}`);
  }

  const seen = new Set();
  for (const day of days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day.date)) {
      throw new Error("GitHub returned an invalid contribution date");
    }
    if (!Number.isSafeInteger(day.count) || day.count < 0) {
      throw new Error("GitHub returned an invalid contribution count");
    }
    if (seen.has(day.date)) {
      throw new Error(`GitHub returned duplicate contribution date ${day.date}`);
    }
    seen.add(day.date);
  }

  return days;
}

async function fetchContributionCalendar({
  token,
  username = GRAPH_USERNAME,
  now = new Date(),
  fetchImpl = fetch,
}) {
  if (!token) throw new Error("GITHUB_TOKEN is required to query GitHub GraphQL");
  const { from, to } = contributionWindow(now);
  const query = `
    query Contributions($login: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $login) {
        contributionsCollection(from: $from, to: $to) {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays { date contributionCount }
            }
          }
        }
      }
    }
  `;

  let lastFailure;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetchImpl(GRAPHQL_ENDPOINT, {
        method: "POST",
        headers: {
          accept: "application/vnd.github+json",
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
          "user-agent": "blightghp-profile-workflow",
          "x-github-api-version": "2022-11-28",
        },
        body: JSON.stringify({ query, variables: { login: username, from, to } }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) {
        throw new Error(`GitHub GraphQL returned HTTP ${response.status}`);
      }
      const payload = await response.json();
      if (payload.errors?.length) {
        throw new Error(`GitHub GraphQL failed: ${payload.errors[0].message}`);
      }
      const calendar = payload.data?.user?.contributionsCollection?.contributionCalendar;
      const days = normalizeContributionDays(calendar);
      return { days, total: days.reduce((sum, day) => sum + day.count, 0) };
    } catch (error) {
      lastFailure = error;
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 1_000));
      }
    }
  }
  throw lastFailure;
}

// Soma os dias em WINDOW_WEEKS semanas que terminam na semana do último dia.
function weeklyTotals(days) {
  const current = weekStart(days.at(-1).date).getTime();
  const weeks = Array.from({ length: WINDOW_WEEKS }, (_, index) => ({
    start: new Date(current - (WINDOW_WEEKS - 1 - index) * WEEK_MS),
    count: 0,
  }));
  for (const { date, count } of days) {
    const index = WINDOW_WEEKS - 1 - (current - weekStart(date).getTime()) / WEEK_MS;
    if (index >= 0) weeks[index].count += count;
  }
  return weeks;
}

// Teto redondo do eixo, sempre par para que a linha do meio seja um inteiro.
function niceCeiling(value) {
  if (value <= 10) return Math.max(2, Math.ceil(value / 2) * 2);
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return [1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10]
    .map((step) => Math.round(step * magnitude))
    .find((ceiling) => ceiling >= value);
}

// Coluna com o topo arredondado e a base reta.
function columnPath(x, top, width, baseline) {
  const radius = Math.min(4, baseline - top);
  const n = (value) => Number(value.toFixed(2));
  return `M${x} ${baseline}V${n(top + radius)}Q${x} ${top} ${n(x + radius)} ${top}`
    + `H${n(x + width - radius)}Q${n(x + width)} ${top} ${n(x + width)} ${n(top + radius)}V${baseline}Z`;
}

const shortDate = (isoDate) => `${isoDate.slice(8, 10)}/${isoDate.slice(5, 7)}`;

function renderContributionGraph({ days }) {
  const normalized = normalizeContributionDays({
    weeks: [{ contributionDays: days.map(({ date, count }) => ({
      date,
      contributionCount: count,
    })) }],
  });
  const weeks = weeklyTotals(normalized);
  const total = weeks.reduce((sum, week) => sum + week.count, 0);
  const activeWeeks = weeks.filter((week) => week.count > 0).length;
  const peak = weeks.reduce((best, week) => (week.count > best.count ? week : best));
  const peakDate = peak.start.toISOString().slice(0, 10);
  const lastActive = normalized.findLast((day) => day.count > 0);
  const firstDate = weeks[0].start.toISOString().slice(0, 10);
  const lastDate = normalized.at(-1).date;

  const width = 960;
  const height = 290;
  const plot = { left: 56, right: 932, top: 122, baseline: 250 };
  const band = (plot.right - plot.left) / WINDOW_WEEKS;
  const barWidth = 22;
  const ceiling = niceCeiling(peak.count);
  const round = (value) => Number(value.toFixed(2));
  const yOf = (count) => round(plot.baseline - (count / ceiling) * (plot.baseline - plot.top));
  const centreOf = (index) => round(plot.left + (index + 0.5) * band);
  const last = weeks.length - 1;

  const grid = [0, 0.5, 1]
    .map((ratio) => {
      const y = yOf(ceiling * ratio);
      return `<line x1="${plot.left}" y1="${y}" x2="${plot.right}" y2="${y}" stroke="${INK.grid}" />`
        + `<text x="${plot.left - 10}" y="${y + 4}" text-anchor="end">${ceiling * ratio}</text>`;
    })
    .join("");
  const columns = weeks
    .map((week, index) => {
      const x = round(centreOf(index) - barWidth / 2);
      const kind = index === last ? "week now" : "week";
      if (week.count === 0) {
        return `<rect class="${kind} empty" x="${x}" y="${plot.baseline - 2}" width="${barWidth}" height="2" />`;
      }
      // Uma semana com registro nunca some, por menor que seja perto do pico.
      const top = Math.min(yOf(week.count), plot.baseline - 3);
      return `<path class="${kind}" d="${columnPath(x, top, barWidth, plot.baseline)}" />`;
    })
    .join("\n    ");
  // Só o pico e a semana em curso levam número; o eixo dá conta do resto.
  const values = [...new Set([weeks.indexOf(peak), last])]
    .filter((index) => weeks[index].count > 0)
    .map((index) => `<text class="value" x="${centreOf(index)}" y="${round(yOf(weeks[index].count) - 8)}" text-anchor="middle">${weeks[index].count}</text>`)
    .join("");
  const months = weeks
    .map((week, index) => ({ month: week.start.getUTCMonth(), index }))
    .filter(({ month, index }) => index < last
      && (index === 0 || month !== weeks[index - 1].start.getUTCMonth()))
    .map(({ month, index }) => `<text x="${centreOf(index)}" y="${plot.baseline + 20}" text-anchor="middle">${MONTHS[month]}</text>`)
    .join("");
  const stats = [
    { x: 660, value: total, label: "contribuições" },
    { x: 788, value: `${activeWeeks}/${WINDOW_WEEKS}`, label: "semanas ativas" },
    { x: 932, value: lastActive ? shortDate(lastActive.date) : "—", label: "última atividade" },
  ]
    .map(({ x, value, label }) => `<text class="stat" x="${x}" y="68" text-anchor="end">${value}</text>`
      + `<text class="dim" x="${x}" y="87" text-anchor="end">${label}</text>`)
    .join("");
  const subtitle = total > 0
    ? `últimas ${WINDOW_WEEKS} semanas · pico de ${peak.count} na semana de ${shortDate(peakDate)}`
    : `últimas ${WINDOW_WEEKS} semanas · nenhum registro`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="graph-title graph-desc">
  <title id="graph-title">${GRAPH_TITLE}</title>
  <desc id="graph-desc">${total} contribuições públicas de ${GRAPH_USERNAME} entre ${firstDate} e ${lastDate}, somadas por semana. Pico de ${peak.count} na semana de ${peakDate}.</desc>
  <style>
    text { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace; }
    .title { fill: ${INK.white}; font-size: 18px; font-weight: 700; letter-spacing: 3px; }
    .stat { fill: ${INK.white}; font-size: 23px; font-weight: 700; }
    .dim { fill: ${INK.dim}; font-size: 11.5px; }
    .chrome { fill: ${INK.faint}; font-size: 12.5px; }
    .axis { fill: ${INK.dim}; font-size: 11px; font-variant-numeric: tabular-nums; }
    .value, .now-label { fill: ${INK.white}; font-size: 11.5px; font-weight: 700; }
    .week { fill: ${INK.red}; }
    .week.empty { fill: ${INK.mute}; }
    .week.now { fill: ${INK.white}; }
    .cursor { fill: ${INK.red}; animation: blink 1.1s steps(1, end) infinite; }
    @keyframes blink { 50% { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) {
      .cursor { animation: none; }
    }
  </style>
  <defs>
    <pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse">
      <rect width="4" height="1" fill="#ffffff" opacity="0.045" />
    </pattern>
    <clipPath id="screen"><rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" /></clipPath>
  </defs>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="10" fill="${INK.surface}" stroke="${INK.red}" stroke-opacity="0.45" />
  <g clip-path="url(#screen)">
    <rect width="${width}" height="30" fill="${INK.chrome}" />
    <circle cx="22" cy="15" r="5" fill="${INK.red}" />
    <circle cx="40" cy="15" r="5" fill="${INK.mute}" />
    <circle cx="58" cy="15" r="5" fill="${INK.mute}" />
    <text class="chrome" x="${width / 2}" y="20" text-anchor="middle">${GRAPH_USERNAME}@lexis: ~/producao.log</text>
    <text class="title" x="32" y="66">${GRAPH_TITLE}<tspan class="cursor"> █</tspan></text>
    <text class="dim" x="32" y="87">${subtitle}</text>
    ${stats}
    <g class="axis">${grid}${months}</g>
    ${columns}
    ${values}
    <text class="now-label" x="${centreOf(last)}" y="${plot.baseline + 20}" text-anchor="middle">agora</text>
    <rect width="${width}" height="${height}" fill="url(#scan)" />
  </g>
</svg>
`;
}

async function updateGraph() {
  const graph = await fetchContributionCalendar({ token: process.env.GITHUB_TOKEN });
  const svg = renderContributionGraph(graph);
  fs.writeFileSync(outputPath, svg, "utf8");
  console.log(`updated ${outputPath} with ${graph.total} contributions`);
}

module.exports = {
  GRAPH_TITLE,
  GRAPH_USERNAME,
  WINDOW_WEEKS,
  contributionWindow,
  fetchContributionCalendar,
  normalizeContributionDays,
  renderContributionGraph,
};

if (require.main === module) {
  updateGraph().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
