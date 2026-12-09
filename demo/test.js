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
  const node = (tag = "div") => ({
    tagName: tag.toUpperCase(),
    nodeType: 1,
    append() {},
    replaceChildren() {},
    listeners: {},
    addEventListener(name, fn) { this.listeners[name] = fn; },
  });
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
    sessionStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
    fetch: async (target, options) => {
      requests.push({ target, options });
      let data = {};
      if (target.includes("/operator/timing")) data = context.timing;
      else if (target.includes("/operator?")) data = context.operator;
      return { ok: true, json: async () => data };
    },
    btoa: (value) => Buffer.from(value).toString("base64"),
    timing: null,
    operator: null,
  };
  vm.createContext(context);
  vm.runInContext(
    `${script.replace(/\nconnect\(\);\s*$/, "")}\nglobalThis.testHooks = { get, renderOperator, savePassword, S, setMapView(fn) { mapView = fn; } };`,
    context,
  );
  return { context, elements, requests, values };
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