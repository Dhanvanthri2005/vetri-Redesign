import crypto from "crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "vetri_admin_session";
const DEV_FALLBACK_PASSWORD = "vetri-admin-2026";
const DEFAULT_OWNER_EMAIL = "owner@vetrisignature.in";
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export function getDefaultOwnerEmail(): string {
  const envEmail = process.env.ADMIN_EMAIL?.trim();
  return envEmail && envEmail.length > 0
    ? envEmail.toLowerCase()
    : DEFAULT_OWNER_EMAIL;
}

export function getAdminConfigStatus(): {
  configured: boolean;
  usingDevFallback: boolean;
  defaultEmail: string;
} {
  const envPass = process.env.ADMIN_PASSWORD;
  if (envPass && envPass.trim().length > 0) {
    return {
      configured: true,
      usingDevFallback: false,
      defaultEmail: getDefaultOwnerEmail(),
    };
  }
  if (process.env.NODE_ENV !== "production") {
    return {
      configured: true,
      usingDevFallback: true,
      defaultEmail: getDefaultOwnerEmail(),
    };
  }
  return {
    configured: false,
    usingDevFallback: false,
    defaultEmail: getDefaultOwnerEmail(),
  };
}

function getExpectedPassword(): string | null {
  const envPass = process.env.ADMIN_PASSWORD;
  if (envPass && envPass.trim().length > 0) return envPass.trim();
  if (process.env.NODE_ENV !== "production") return DEV_FALLBACK_PASSWORD;
  return null;
}

function getSigningSecret(): string {
  const explicit = process.env.ADMIN_SESSION_SECRET;
  if (explicit && explicit.trim().length >= 16) return explicit.trim();
  const pw = getExpectedPassword() || "vetri-unconfigured";
  return crypto.createHash("sha256").update(`vetri-secret:${pw}`).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  if (!stored.startsWith("scrypt:")) return false;
  const parts = stored.split(":");
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return safeEqual(derived, expectedHex);
}

export async function verifyOwnerCredentials(
  emailInput: string,
  passwordInput: string,
  settingsOverride?: { ownerEmail?: string; ownerPasswordHash?: string }
): Promise<{ ok: boolean; error?: string }> {
  const candidateEmail = emailInput.trim().toLowerCase();
  const expectedEmail = (
    settingsOverride?.ownerEmail || getDefaultOwnerEmail()
  )
    .trim()
    .toLowerCase();

  if (!candidateEmail || !candidateEmail.includes("@")) {
    return { ok: false, error: "Please enter the owner email address." };
  }

  if (!passwordInput) {
    return { ok: false, error: "Please enter the owner password." };
  }

  if (!safeEqual(candidateEmail, expectedEmail)) {
    return { ok: false, error: "Incorrect email or password." };
  }

  // 1. If owner has set a custom password hash in Settings, verify against it first
  if (settingsOverride?.ownerPasswordHash) {
    if (!verifyPasswordHash(passwordInput, settingsOverride.ownerPasswordHash)) {
      return { ok: false, error: "Incorrect email or password." };
    }
    return { ok: true };
  }

  // 2. If Supabase Auth is configured with an anon key, attempt Supabase Auth password sign-in
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (
    supabaseUrl &&
    supabaseAnonKey &&
    process.env.ADMIN_AUTH_PROVIDER === "supabase"
  ) {
    try {
      const res = await fetch(
        `${supabaseUrl.replace(/\/+$/, "")}/auth/v1/token?grant_type=password`,
        {
          method: "POST",
          headers: {
            apikey: supabaseAnonKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: candidateEmail,
            password: passwordInput,
          }),
        }
      );
      if (res.ok) {
        return { ok: true };
      }
      return { ok: false, error: "Incorrect email or password." };
    } catch {
      return { ok: false, error: "Unable to verify credentials." };
    }
  }

  // 3. Fallback to ADMIN_PASSWORD env var (or dev fallback in non-production)
  const expected = getExpectedPassword();
  if (!expected) {
    return {
      ok: false,
      error:
        "ADMIN_PASSWORD is not set in environment variables. Configure it in your hosting dashboard.",
    };
  }

  if (!safeEqual(passwordInput, expected)) {
    return { ok: false, error: "Incorrect email or password." };
  }
  return { ok: true };
}

export function verifyAdminPassword(
  candidate: string,
  ownerPasswordHash?: string
): {
  ok: boolean;
  error?: string;
} {
  if (ownerPasswordHash) {
    if (!verifyPasswordHash(candidate, ownerPasswordHash)) {
      return { ok: false, error: "Current password is incorrect." };
    }
    return { ok: true };
  }
  const expected = getExpectedPassword();
  if (!expected) {
    return {
      ok: false,
      error:
        "ADMIN_PASSWORD is not set in environment variables. Configure it in your hosting dashboard.",
    };
  }
  if (!candidate) {
    return { ok: false, error: "Please enter the owner password." };
  }
  if (!safeEqual(candidate, expected)) {
    return { ok: false, error: "Incorrect password. Please try again." };
  }
  return { ok: true };
}

export function createSessionToken(email?: string): string {
  const payload = JSON.stringify({
    role: "owner",
    email: email || getDefaultOwnerEmail(),
    exp: Date.now() + SESSION_TTL_MS,
    nonce: crypto.randomBytes(8).toString("hex"),
  });
  const encoded = Buffer.from(payload, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token || !token.includes(".")) return false;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return false;
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  if (!safeEqual(sig, expectedSig)) return false;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as { exp?: number; role?: string };
    return (
      parsed.role === "owner" &&
      typeof parsed.exp === "number" &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function getSessionCookieConfig(token: string, isHttps: boolean) {
  return {
    name: COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps,
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  };
}

export function getClearSessionCookieConfig(isHttps: boolean) {
  return {
    name: COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps,
    path: "/",
    maxAge: 0,
  };
}
