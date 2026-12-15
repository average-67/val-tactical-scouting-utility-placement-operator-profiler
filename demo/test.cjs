const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

const html = readFileSync(`${__dirname}/index.html`, "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(script);

function page(url, saved = {}) {
  const elements = new Map();
  const requests = [];
  const values = new Map(Object.entries(saved));
  const node = (tag = "div") => {
    const element = {
      tagName: tag.toUpperCase(),
      nodeType: 1,
      children: [],
      append(...children) { this.children.push(...children); },
      replaceChildren(...children) { this.children = children; },
      querySelector(selector) {
        if (selector === ".body") return (this.body ||= node());
        return null;
      },
      listeners: {},
      addEventListener(name, fn) { this.listeners[name] = fn; },
    };
    return element;
  };
  const document = {
    createElement: node,
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, node());
      return elements.get(id);
    },
  };
  const context = {
    URL,
    URLSearchParams,
    location: new URL(url),
    document,
    api: { health: {}, teams: [], reference: {}, filters: { windows: [] }, overview: { maps: [] }, matchup: {} },
    sessionStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
    fetch: async (target, options) => {
      requests.push({ target, options });
      let data = {};
      if (target.includes("/maps/operator")) data = context.timing;
      else if (target.includes("/operator?")) data = context.operator;
      else if (target.endsWith("/api/health")) data = context.api.health;
      else if (target.endsWith("/api/teams")) data = context.api.teams;
      else if (target.endsWith("/api/reference")) data = context.api.reference;
      else if (target.includes("/filters")) data = context.api.filters;
      else if (target.includes("/overview")) data = context.api.overview;
      else if (target.includes("/matchup")) data = context.api.matchup;
      return { ok: true, json: async () => data };
    },
    btoa: (value) => Buffer.from(value).toString("base64"),
    timing: null,
    operator: null,
  };
  vm.createContext(context);
  vm.runInContext(
    `${script.replace(/\nconnect\(\);\s*$/, "")}\nglobalThis.testHooks = { get, rate, ev, heat, say, ApiError, renderOperator, renderMatchup, connect, savePassword, S, setMapView(fn) { mapView = fn; } };`,
    context,
  );
  return { context, elements, requests, values };
}

function text(value) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(text).join("");
  return `${value?.textContent || ""}${(value?.children || []).map(text).join("")}`;
}

test("a saved password is not sent to an API origin from the page URL", async () => {
  const { context, elements, requests, values } = page(
    "https://demo.example/?api=https%3A%2F%2Fattacker.example",
    { password: "saved-secret", "password-origin": "https://api.example" },
  );

  await context.testHooks.get("/api/health");

  assert.equal(elements.get("password").value, "");
  assert.equal(values.has("password"), false);
  assert.equal(requests[0].options.headers.Authorization, undefined);
});

test("changing the API origin clears its old password before saving the new one", async () => {
  const { context, elements, requests, values } = page(
    "https://demo.example/?api=https%3A%2F%2Fapi.example",
    { password: "old-secret", "password-origin": "https://api.example" },
  );
  const api = elements.get("api");

  api.value = "https://other.example";
  api.listeners.input();
  assert.equal(elements.get("password").value, "");
  assert.equal(values.has("password"), false);

  elements.get("password").value = "new-secret";
  context.testHooks.savePassword();
  assert.equal(values.get("password"), "new-secret");
  assert.equal(values.get("password-origin"), "https://other.example");
  await context.testHooks.get("/api/health");
  assert.match(requests[0].options.headers.Authorization, /^Basic /);
});

test("the Operator timing map receives defender positions only", async () => {
  const { context } = page("https://demo.example/");
  const rows = [];
  context.testHooks.S.map = "ascent";
  context.testHooks.S.window = "all";
  context.timing = {
    windows: [],
    layer: {
      columns: ["cell", "side", "count"],
      names: { side: ["attacker", "defender"] },
      rows: [[1, 0, 3], [2, 1, 5]],
    },
  };
  context.operator = {
    hold: {
      attacker: { x: 0, n: 1, unit: "rounds" },
      defender: { x: 0, n: 1, unit: "rounds" },
    },
    by_map: [],
    by_buy: {},
    changes_hands: { x: 0, n: 0, unit: "maps" },
    won_with: { x: 0, n: 0, unit: "rounds" },
    won_without: { x: 0, n: 0, unit: "rounds" },
    opening_duels: { x: 0, n: 0, unit: "rounds" },
    league_opening_duels: { x: 0, n: 0, unit: "rounds" },
  };
  context.testHooks.setMapView(async (_map, options) => {
    rows.push(...options.rows);
    return {};
  });

  await context.testHooks.renderOperator();

  assert.deepEqual(JSON.parse(JSON.stringify(rows)), [[2, 5]]);
});

test("reconnecting with no teams clears selection and the old report", async () => {
  const { context, elements } = page("https://demo.example/");
  const { S } = context.testHooks;
  Object.assign(S, {
    us: "old-us", them: "old-them", map: "old-map", window: "old-window",
    ability: "old-ability", side: "defender", names: { "old-them": "Old team" }, ref: { old: true },
  });
  for (const id of ["overview", "utility", "operator", "habits", "veto", "players", "matchup", "sheet"]) {
    context.document.getElementById(id).querySelector(".body").append("stale report");
  }
  context.document.getElementById("evidence").textContent = "stale evidence";
  context.api.health = { played: 0, teams: 0, data_cut: "", status: "no_data" };
  context.api.teams = [];
  context.api.reference = { fresh: true };

  await context.testHooks.connect();

  assert.deepEqual(
    JSON.parse(JSON.stringify({
      us: S.us, them: S.them, map: S.map, window: S.window, ability: S.ability, side: S.side, names: S.names, ref: S.ref,
    })),
    { us: "", them: "", map: "", window: "", ability: "", side: "", names: {}, ref: { fresh: true } },
  );
  for (const id of ["us", "them", "map", "window"]) {
    assert.equal(elements.get(id).value, "");
    assert.deepEqual(elements.get(id).children, []);
  }
  for (const id of ["overview", "utility", "operator", "habits", "veto", "players", "matchup", "sheet"]) {
    assert.deepEqual(elements.get(id).querySelector(".body").children, []);
  }
  assert.equal(elements.get("evidence").textContent, "");
  assert.match(elements.get("health").textContent, /0 teams/);
});

test("hidden rates and privacy errors differ from missing data", () => {
  const { context } = page("https://demo.example/");
  const { rate, ev, heat, say, ApiError } = context.testHooks;
  const hidden = { x: 0, n: 0, unit: "maps", hidden: true };

  assert.equal(text(rate(hidden)), "Too few games");
  assert.equal(text(rate(null)), "No data");
  assert.equal(text(ev(hidden)), "Too few games");
  assert.equal(text(ev(null)), "No data");
  assert.equal(text(heat(hidden)), "Too few games");
  assert.equal(text(heat(null)), "No data");
  assert.equal(say(new ApiError(404, "below_privacy_floor")), "Too few games to show this finding.");
  assert.equal(say(new ApiError(404, "team_not_found")), "No such team.");
});

test("nearby cast rates render as nodes with x/n", async () => {
  const { context } = page("https://demo.example/");
  Object.assign(context.testHooks.S, { us: "cloud9", them: "alpha", window: "all" });
  context.api.matchup = {
    team: { maps: [] },
    opponent: { maps: [] },
    habits: [],
    counters: [
      {
        map: "lotus",
        ability: "tripwire",
        hit: { x: 2, n: 3, unit: "rounds" },
        clear_with: [{ ability: "smoke", count: { x: 3, n: 4, unit: "casts" } }],
      },
    ],
  };

  const report = text(await context.testHooks.renderMatchup());

  assert.match(report, /Smoke 3\/4 casts/);
  assert.doesNotMatch(report, /\[object Object\]/);
});
test("the page calls only routes of the contract and none of the removed fields", () => {
  const paths = Object.keys(JSON.parse(readFileSync(`${__dirname}/../contract/openapi.json`, "utf8")).paths);
  const used = [
    ...[...script.matchAll(/\b(?:team|mine)\("([a-z/-]+)"/g)].map((m) => `/api/teams/{team}/${m[1]}`),
    ...[...script.matchAll(/get\(["](\/api\/[a-z/]+)["]/g)].map((m) => m[1]),
  ];
  assert.ok(used.length > 8);
  for (const route of used) assert.ok(paths.includes(route), `${route} is not in the contract`);
  for (const gone of ["/outline", ".repeats", ".chips", "s.habit", ".games", "t.league", "WORDS.habit["]) {
    assert.ok(!script.includes(gone), `${gone} is no longer in the API`);
  }
});
