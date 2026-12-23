"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { CODE_MINUTES, madeCode } from "@/lib/auth-flow/codes";
import { sendEmail } from "@/lib/email/send";
import { loginCodeEmail } from "@/lib/email/templates";
import { withinHourlyLimits } from "@/lib/repositories/rate-limit";

export type SendCodeResult = "sent" | "bad-email" | "too-many" | "failed";

/** Email a login code. Says the same whether or not the account exists. */
export async function sendCodeAction(rawEmail: string): Promise<SendCodeResult> {
  const email = String(rawEmail).trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:"]+$/.test(email)) return "bad-email";
  try {
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    // A whole team can log in from one ground's wifi, so that limit is roomy.
    const allowed = await withinHourlyLimits([
      { key: `code:email:${email}`, max: 6 },
      { key: `code:ip:${ip}`, max: 40 },
    ]);
    if (!allowed) return "too-many";

    const made: { code?: string } = {};
    await madeCode.run(made, () => auth.api.sendVerificationOTP({ body: { email, type: "sign-in" } }));
    if (!made.code) throw new Error("No login code was made");
    await sendEmail(email, loginCodeEmail(made.code, CODE_MINUTES));
    return "sent";
  } catch (e) {
    console.error("Couldn't send a login code:", e);
    return "failed";
  }
}
