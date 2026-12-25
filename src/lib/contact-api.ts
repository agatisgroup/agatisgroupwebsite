/** Browser side of the contact API in worker/index.ts. */
import { turnstileSitekey } from "../data/site";

const SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
/** Cloudflare's public test key, which always passes. */
const TEST_SITEKEY = "1x00000000000000000000AA";

interface Turnstile {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  remove(widgetId: string): void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

/** An error whose message is safe to show to visitors. */
export class ContactError extends Error {}

let loading: Promise<Turnstile> | undefined;

/** Loads Turnstile on first use, so pages stay fast for everyone else. */
export function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.onload = () => resolve(window.turnstile!);
    script.onerror = () => {
      loading = undefined;
      script.remove();
      reject(
        new ContactError(
          "The security check couldn't load. Please check your connection or ad blocker and try again."
        )
      );
    };
    document.head.append(script);
  });
  return loading;
}

/** Runs the bot check. Visitors only see it if Cloudflare needs a click. */
async function getToken(
  container: HTMLElement,
  action: string,
  onInteractive: () => void
): Promise<string> {
  const turnstile = await loadTurnstile();
  let widgetId = "";
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = () => {
        reject(new ContactError("The security check failed. Please try again."));
        return true;
      };
      widgetId = turnstile.render(container, {
        sitekey: import.meta.env.DEV ? TEST_SITEKEY : turnstileSitekey,
        action,
        appearance: "interaction-only",
        size: "flexible",
        // The site has no dark mode, so don't follow the device theme
        theme: "light",
        retry: "never",
        callback: resolve,
        "before-interactive-callback": onInteractive,
        "error-callback": fail,
        "timeout-callback": fail,
        "unsupported-callback": fail,
      });
    });
  } finally {
    if (widgetId) turnstile.remove(widgetId);
  }
}

export async function callContactApi<T extends object>(
  action: "contact" | "whatsapp",
  data: Record<string, unknown>,
  container: HTMLElement,
  onInteractive: () => void
): Promise<T> {
  const token = await getToken(container, action, onInteractive);
  let result: (T & { ok: true }) | { ok: false; error: string };
  try {
    const response = await fetch(`/api/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, token }),
    });
    result = await response.json();
  } catch {
    throw new ContactError("We couldn't reach the server. Please try again.");
  }
  if (!result.ok) throw new ContactError(result.error);
  return result;
}

export const errorMessage = (error: unknown) =>
  error instanceof ContactError
    ? error.message
    : "Something went wrong. Please try again.";
