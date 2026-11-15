import assert from "node:assert/strict";
import { test } from "node:test";
import { createBillVerificationCode, verifyBillVerificationCode } from "../src/utils/billSignature.js";

process.env.BILL_SIGNING_SECRET = "test-only-bill-signing-secret-with-at-least-32-characters";

const token = "123e4567-e89b-42d3-a456-426614174000";

test("bill verification codes round-trip without exposing bill data", () => {
  const code = createBillVerificationCode(token);
  assert.match(code, /^SPX1\./);
  assert.equal(verifyBillVerificationCode(code), token);
  assert.equal(code.includes("customer"), false);
});

test("tampered bill verification codes are rejected", () => {
  const code = createBillVerificationCode(token);
  const tampered = `${code.slice(0, -1)}${code.endsWith("a") ? "b" : "a"}`;
  assert.equal(verifyBillVerificationCode(tampered), null);
  assert.equal(verifyBillVerificationCode("SPX1.invalid.invalid"), null);
});
