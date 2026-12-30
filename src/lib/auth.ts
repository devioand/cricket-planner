import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { after } from "next/server";
import { CODE_MINUTES, madeCode } from "./auth-flow/codes";
import { pool } from "./db";
import { sendEmail } from "./email/send";
import { welcomeEmail } from "./email/templates";

/**
 * Better Auth server instance.
 *
 * People log in with a code sent to their email; the first one makes their
 * account. Passwords only remain for accounts made before codes existed. The
 * first code login on such an account removes its password and signs out its
 * other devices, because nobody had ever proved they owned that email.
 *
 * `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` are read from the environment.
 */
export const auth = betterAuth({
  database: pool,

  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
  },

  session: {
    expiresIn: 60 * 60 * 24 * 90, // 90 days, so codes are rarely needed
    updateAge: 60 * 60 * 24, // refresh the session once per day
    cookieCache: {
      // Cache the session in a signed cookie to avoid a DB hit on every request.
      enabled: true,
      maxAge: 5 * 60, // 5 minutes
    },
  },

  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          after(() =>
            sendEmail(user.email, welcomeEmail()).catch((e) => console.error("Couldn't send the welcome email:", e)),
          );
        },
      },
    },
  },

  disabledPaths: [
    // Names and photos are saved by our own actions, which check them.
    "/update-user",
    // Codes are only sent by the login action, which limits and reports them.
    "/email-otp/send-verification-otp",
    "/email-otp/check-verification-otp",
    "/email-otp/verify-email",
    "/email-otp/request-password-reset",
    "/email-otp/reset-password",
    "/forget-password/email-otp",
    "/email-otp/request-email-change",
    "/email-otp/change-email",
  ],

  // Must stay last: lets Better Auth set cookies from Next.js server actions.
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: CODE_MINUTES * 60,
      allowedAttempts: 5,
      // Asking again sends the same code, so whichever email they open works.
      storeOTP: "encrypted",
      resendStrategy: "reuse",
      // Per network, not per person: friends at a ground share one.
      rateLimit: { window: 60, max: 30 },
      sendVerificationOTP: async ({ otp }) => {
        const made = madeCode.getStore();
        if (made) made.code = otp;
      },
    }),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
