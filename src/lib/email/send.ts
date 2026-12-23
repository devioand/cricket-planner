import { BRAND } from "@/lib/brand";
import type { Email } from "./templates";

/**
 * Send one email through Resend. Throws if it wasn't accepted, so callers can
 * tell the person. Without a key, development prints the email instead.
 */
export async function sendEmail(to: string, email: Email): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is not set");
    console.info(`\n[email to ${to}] ${email.subject}\n${email.text}\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: `${BRAND.name} <${BRAND.sender}>`, to: [to], ...email }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend refused the email (${res.status}): ${await res.text()}`);
}
