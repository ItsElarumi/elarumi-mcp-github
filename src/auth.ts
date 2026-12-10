import { createHash, timingSafeEqual } from "node:crypto";

export function isValidBearerToken(authorization: string | undefined, expectedToken: string): boolean {
  if (!authorization?.startsWith("Bearer ")) return false;
  const suppliedToken = authorization.slice("Bearer ".length);
  if (suppliedToken.length === 0 || suppliedToken.length > 4096) return false;

  const suppliedHash = createHash("sha256").update(suppliedToken, "utf8").digest();
  const expectedHash = createHash("sha256").update(expectedToken, "utf8").digest();
  return timingSafeEqual(suppliedHash, expectedHash);
}
