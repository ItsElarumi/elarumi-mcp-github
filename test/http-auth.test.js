import test from "node:test";
import assert from "node:assert/strict";
import { isValidBearerToken } from "../dist/auth.js";

const token = "test-token-that-is-long-enough-for-a-unit-test";

test("rejects missing and malformed authorization headers", () => {
  assert.equal(isValidBearerToken(undefined, token), false);
  assert.equal(isValidBearerToken("Basic abc", token), false);
  assert.equal(isValidBearerToken("Bearer ", token), false);
});

test("rejects an incorrect bearer token", () => {
  assert.equal(isValidBearerToken("Bearer wrong-token", token), false);
});

test("accepts the exact bearer token", () => {
  assert.equal(isValidBearerToken(`Bearer ${token}`, token), true);
});

test("rejects oversized bearer values", () => {
  assert.equal(isValidBearerToken(`Bearer ${"x".repeat(4097)}`, token), false);
});
