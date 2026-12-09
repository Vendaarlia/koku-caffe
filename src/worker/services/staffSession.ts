export const STAFF_COOKIE = "kc_staff";
export const STAFF_SESSION_SECONDS = 43_200;
export const STAFF_COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: "Strict", path: "/" } as const;

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const base64Url = /^[A-Za-z0-9_-]+$/;

export function importStaffKey(secret: string | undefined) {
  if (!secret || secret.length < 32) return null;
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

function encode(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function decode(value: string) {
  return Uint8Array.from(atob(value.replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));
}

function sign(key: CryptoKey, message: string) {
  return crypto.subtle.sign("HMAC", key, encoder.encode(message));
}

export async function signStaffSession(key: CryptoKey, demo: boolean, now = Date.now()) {
  const claims = { role: "staff", exp: Math.floor(now / 1000) + STAFF_SESSION_SECONDS, demo };
  const payload = encode(encoder.encode(JSON.stringify(claims)));
  return `${payload}.${encode(new Uint8Array(await sign(key, payload)))}`;
}

export async function verifyStaffSession(key: CryptoKey, token: string, allowDemo: boolean, now = Date.now()) {
  const [payload, signature, extra] = token.split(".");
  if (extra !== undefined || !payload || !signature || signature.length !== 43 || !base64Url.test(payload) || !base64Url.test(signature)) {
    return false;
  }
  try {
    const bytes = decode(signature);
    if (encode(bytes) !== signature || !await crypto.subtle.verify("HMAC", key, bytes, encoder.encode(payload))) return false;
    const claims: unknown = JSON.parse(decoder.decode(decode(payload)));
    // Cookie lama tanpa penanda tidak bisa dibedakan dari sesi demo.
    return claims !== null && typeof claims === "object" && "role" in claims && claims.role === "staff"
      && "exp" in claims && typeof claims.exp === "number" && Number.isSafeInteger(claims.exp) && now / 1000 < claims.exp
      && "demo" in claims && typeof claims.demo === "boolean" && (!claims.demo || allowDemo);
  } catch {
    return false;
  }
}

// Domain berbeda dari payload cookie. Web Crypto membandingkan tag HMAC tanpa early exit.
export async function pinMatches(key: CryptoKey, expected: string, supplied: string) {
  const tag = await sign(key, `pin:${expected}`);
  return crypto.subtle.verify("HMAC", key, tag, encoder.encode(`pin:${supplied}`));
}

export async function hashLoginIp(key: CryptoKey, ip: string) {
  return encode(new Uint8Array(await sign(key, `kitchen-ip:${ip}`)));
}
