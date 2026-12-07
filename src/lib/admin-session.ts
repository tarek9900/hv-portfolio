import { createHmac, timingSafeEqual } from "node:crypto";
export function signSession(password: string, now = Date.now()): string {
  const expiry = String(now + 8 * 60 * 60 * 1000);
  return expiry + "." + createHmac("sha256", password).update("heidi-admin:" + expiry).digest("hex");
}
export function verifySession(token: string | undefined, password: string, now = Date.now()): boolean {
  if (!token || !password) return false;
  const [expiry, signature, extra] = token.split(".");
  if (extra || !/^\d+$/.test(expiry) || !/^[a-f0-9]{64}$/.test(signature ?? "")) return false;
  if (Number(expiry) <= now || Number(expiry) > now + 8 * 60 * 60 * 1000) return false;
  const expected = createHmac("sha256", password).update("heidi-admin:" + expiry).digest();
  return timingSafeEqual(Buffer.from(signature, "hex"), expected);
}
