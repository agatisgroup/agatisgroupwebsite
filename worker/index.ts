/**
 * Contact API: emails enquiries and hands out the WhatsApp link. Both need a
 * valid Turnstile token, so the inbox address and number never reach a page.
 */
interface Env {
  EMAIL: {
    send(message: {
      to: string;
      from: { email: string; name: string };
      replyTo: string;
      subject: string;
      text: string;
    }): Promise<unknown>;
  };
  CONTACT_LIMIT: RateLimiter;
  WHATSAPP_LIMIT: RateLimiter;
  ALLOWED_ORIGIN: string;
  TURNSTILE_SECRET_KEY: string;
  CONTACT_TO: string;
  WHATSAPP_NUMBER: string;
  /** Only set in .dev.vars. Test keys return no real hostname or action. */
  ENVIRONMENT?: string;
}

interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

type Body = Record<string, unknown>;

/** An error whose message is safe to show to visitors. */
class PublicError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

const MAX_BODY_BYTES = 32_000;
const SENDER = { email: "website@agatisgroup.com", name: "Agatis Group website" };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      const { pathname } = new URL(request.url);
      const handler = { "/api/contact": contact, "/api/whatsapp": whatsapp }[pathname];
      if (!handler) throw new PublicError(404, "Not found.");
      if (request.method !== "POST") throw new PublicError(405, "Method not allowed.");
      if (request.headers.get("Origin") !== env.ALLOWED_ORIGIN) {
        throw new PublicError(403, "This request didn't come from our website.");
      }

      const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
      const limiter = pathname === "/api/contact" ? env.CONTACT_LIMIT : env.WHATSAPP_LIMIT;
      if (!(await limiter.limit({ key: networkOf(ip) })).success) {
        throw new PublicError(429, "Too many attempts. Please wait a minute and try again.");
      }

      return json(200, { ok: true, ...(await handler(await readBody(request), env, ip)) });
    } catch (error) {
      if (error instanceof PublicError) {
        return json(error.status, { ok: false, error: error.message });
      }
      console.error("Contact API failed", error);
      return json(500, { ok: false, error: "Something went wrong. Please try again later." });
    }
  },
};

async function contact(body: Body, env: Env, ip: string) {
  // Hidden from people, so anything here means a bot. This is reported as an
  // error, not a fake success, in case a browser ever autofills it.
  if (body.website) throw new PublicError(400, "Your message couldn't be sent.");

  const name = oneLine(field(body, "name", "your name", 100));
  const email = field(body, "email", "your email", 254);
  const company = oneLine(field(body, "company", "your company", 150, false));
  const message = field(body, "message", "a message", 5000);
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email)) {
    throw new PublicError(400, "Please enter a valid email address.");
  }

  await verifyHuman(body.token, "contact", env, ip);
  await env.EMAIL.send({
    to: env.CONTACT_TO,
    from: SENDER,
    replyTo: email,
    subject: `Website enquiry from ${name}`,
    text: [
      `Name: ${name}`,
      `Email: ${email}`,
      ...(company ? [`Company: ${company}`] : []),
      "",
      message,
      "",
      "--",
      "Sent from the contact form on www.agatisgroup.com. Reply to answer the sender.",
    ].join("\n"),
  });
  return {};
}

async function whatsapp(body: Body, env: Env, ip: string) {
  await verifyHuman(body.token, "whatsapp", env, ip);
  return { url: `https://wa.me/${env.WHATSAPP_NUMBER}` };
}

async function verifyHuman(token: unknown, action: string, env: Env, ip: string) {
  const failed = new PublicError(403, "The security check failed. Please try again.");
  if (typeof token !== "string" || !token || token.length > 2048) throw failed;

  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: ip }),
  });
  const result = await response.json<{
    success: boolean;
    hostname?: string;
    action?: string;
    "error-codes"?: string[];
  }>();
  if (!result.success) {
    console.warn("Turnstile rejected a token", result["error-codes"]);
    throw failed;
  }
  if (env.ENVIRONMENT === "development") return;
  if (result.hostname !== new URL(env.ALLOWED_ORIGIN).hostname || result.action !== action) {
    console.warn("Turnstile token was for another page", result.hostname, result.action);
    throw failed;
  }
}

async function readBody(request: Request): Promise<Body> {
  const invalid = new PublicError(400, "The request wasn't valid.");
  if (Number(request.headers.get("Content-Length") ?? Infinity) > MAX_BODY_BYTES) {
    throw new PublicError(413, "Your message is too long.");
  }
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw invalid;
  return body as Body;
}

function field(body: Body, key: string, label: string, max: number, required = true): string {
  const raw = body[key];
  const value = typeof raw === "string" ? raw.trim() : "";
  if (required && !value) throw new PublicError(400, `Please enter ${label}.`);
  if (value.length > max) {
    throw new PublicError(400, `Please shorten ${label} to ${max} characters or fewer.`);
  }
  return value;
}

/** One IPv6 user controls a whole /64 block, so count the block, not the address. */
function networkOf(ip: string): string {
  if (!ip.includes(":")) return ip;
  const groups = ip.split("::")[0].split(":");
  return [...groups, "0", "0", "0", "0"].slice(0, 4).join(":");
}

/** Stops line breaks from adding fake headers or fields to the email. */
const oneLine = (value: string) => value.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ");

const json = (status: number, data: object) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
