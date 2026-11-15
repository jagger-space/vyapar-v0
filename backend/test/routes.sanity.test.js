import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.DATABASE_URL ??= "postgresql://test:test@127.0.0.1:5432/shop_pos_test";
process.env.JWT_SECRET ??= "integration-test-secret-that-is-long-enough";
process.env.NODE_ENV = "test";

const { buildApp } = await import("../src/app.js");

let app;

before(async () => {
  app = await buildApp({
    databaseUrl: process.env.DATABASE_URL,
    logger: false,
  });
  await app.ready();
});

after(async () => {
  await app.close();
});

test("health endpoint returns a request ID", async () => {
  const response = await app.inject({ method: "GET", url: "/health" });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { ok: true });
  assert.match(response.headers["x-request-id"], /^[0-9a-f-]{36}$/i);
});

test("unknown routes use the JSON 404 contract", async () => {
  const response = await app.inject({ method: "GET", url: "/missing-route" });
  assert.equal(response.statusCode, 404);
  assert.deepEqual(response.json(), { error: { code: "NOT_FOUND" } });
});

const protectedRouteSanityChecks = [
  ["admin routes", "DELETE", "/api/admin/inventory"],
  ["system reset route", "DELETE", "/api/admin/system/reset"],
  ["auth routes", "GET", "/api/auth/me"],
  ["bills routes", "GET", "/api/bills"],
  ["bill verification route", "POST", "/api/bills/verify"],
  ["bill verification history route", "GET", "/api/bills/verifications"],
  ["categories routes", "GET", "/api/categories"],
  ["insights routes", "GET", "/api/insights/dashboard"],
  ["products routes", "GET", "/api/products"],
  ["settings routes", "GET", "/api/settings/bill-template/meta"],
  ["users routes", "GET", "/api/users"],
];

for (const [name, method, url] of protectedRouteSanityChecks) {
  test(`${name} are registered and protected`, async () => {
    const response = await app.inject({ method, url });
    assert.equal(response.statusCode, 401);
    assert.equal(response.json().error.code, "UNAUTHORIZED");
  });
}

test("login is limited to ten attempts per minute per IP", async () => {
  const statuses = [];
  for (let attempt = 0; attempt < 11; attempt += 1) {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      remoteAddress: "198.51.100.25",
      payload: {},
    });
    statuses.push(response.statusCode);
  }

  assert.deepEqual(statuses.slice(0, 10), Array(10).fill(400));
  assert.equal(statuses[10], 429);
});
