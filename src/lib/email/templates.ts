// Every email the app sends. They share one frame, so a new one only needs its
// own words. Email apps ignore most modern CSS, hence tables and inline styles.

import { BRAND } from "@/lib/brand";

export interface Email {
  subject: string;
  html: string;
  text: string;
}

const GROUND = "#2B0B13";
const SURFACE = "#47141F";
const LINE = "#6C1D30";
const CREAM = "#FBF3DF";
const SOFT = "#F5D2DC";
const MUTED = "#E9A9BB";
const GOLD = "#DFB958";

const HEADING = "Archivo,'Arial Black','Helvetica Neue',Arial,sans-serif";
const BODY = "Rubik,'Helvetica Neue',Helvetica,Arial,sans-serif";

const title = (words: string) =>
  `<h1 style="margin:0 0 12px;font-family:${HEADING};font-weight:800;font-size:26px;line-height:1.1;letter-spacing:-0.5px;text-transform:uppercase;color:${CREAM};">${words}</h1>`;

const paragraph = (words: string, color = SOFT, size = 16) =>
  `<p style="margin:0;font-family:${BODY};font-size:${size}px;line-height:1.55;color:${color};">${words}</p>`;

const button = (href: string, label: string) => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td align="center" bgcolor="${GOLD}" style="border-radius:16px;background:${GOLD};">
<a href="${href}" style="display:block;padding:18px 24px;font-family:${HEADING};font-weight:800;font-size:17px;letter-spacing:0.4px;text-transform:uppercase;text-decoration:none;color:${GROUND};">${label}</a>
</td></tr></table>`;

/** The shared look: the logo, a card with the message, and a quiet footer. */
function frame({ subject, preview, body, footer }: { subject: string; preview: string; body: string; footer: string }) {
  const [first, second] = BRAND.wordmark;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:${GROUND};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preview}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${GROUND}" style="background:${GROUND};"><tr>
<td align="center" style="padding:32px 16px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
<tr><td style="padding:0 4px 24px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px;"><img src="${BRAND.url}/icons/icon-192.png" width="44" height="44" alt="" style="display:block;border:1px solid ${LINE};border-radius:12px;"></td>
<td style="font-family:${HEADING};font-weight:800;font-size:21px;letter-spacing:-0.4px;color:${CREAM};">${first}<span style="color:${GOLD};">${second}</span></td>
</tr></table>
</td></tr>
<tr><td bgcolor="${SURFACE}" style="background:${SURFACE};border:1px solid ${LINE};border-radius:24px;padding:32px 24px;">
${body}
</td></tr>
<tr><td style="padding:24px 8px 0;">
${paragraph(footer, MUTED, 13)}
</td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}

const NO_REPLIES = "This address can’t receive replies.";

/** `minutes` is how long the code lasts. */
export function loginCodeEmail(code: string, minutes: number): Email {
  const subject = `${code} is your ${BRAND.name} code`;
  const ignore = "Didn’t ask for this? You can ignore it. Nobody can get in without the code, so don’t share it.";
  return {
    subject,
    html: frame({
      subject,
      preview: `It works once, for ${minutes} minutes.`,
      body: `${title("You’re nearly in")}
${paragraph(`Type this code in ${BRAND.name} to log in.`)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;"><tr>
<td align="center" bgcolor="${GOLD}" style="background:${GOLD};border-radius:18px;padding:24px 8px;">
<span style="font-family:${HEADING};font-weight:800;font-size:42px;line-height:1;letter-spacing:8px;padding-left:8px;color:${GROUND};white-space:nowrap;">${code}</span>
</td></tr></table>
${paragraph(`It works once, for ${minutes} minutes.`, MUTED, 14)}`,
      footer: `${ignore}<br>${NO_REPLIES}`,
    }),
    text: `Your ${BRAND.name} code is ${code}\n\nIt works once, for ${minutes} minutes.\n\n${ignore}\n${NO_REPLIES}`,
  };
}

export function welcomeEmail(): Email {
  const subject = `Welcome to ${BRAND.name}`;
  const steps = [
    ["Get your people together", "Two is enough to start. More is better."],
    ["Pick a game", "A cup, a series, or a quick one like Hold the Crease."],
    ["Play and keep score", "Every win goes on your record, whoever’s team you’re in."],
  ];
  return {
    subject,
    html: frame({
      subject,
      preview: "Get your people together. We’ll keep the score.",
      body: `${title("You’re in")}
${paragraph("Get your people together, get moving, and let us keep the score.")}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 8px;">
${steps
  .map(
    ([what, why], i) => `<tr>
<td valign="top" width="40" style="padding:0 0 20px;font-family:${HEADING};font-weight:800;font-size:28px;line-height:1;color:${GOLD};">${i + 1}</td>
<td valign="top" style="padding:0 0 20px;">${paragraph(`<strong style="color:${CREAM};">${what}</strong>`)}${paragraph(why, MUTED, 14)}</td>
</tr>`,
  )
  .join("\n")}
</table>
${button(BRAND.url, "Start a game")}`,
      footer: `You’re getting this because this email was used to join ${BRAND.name}.<br>${NO_REPLIES}`,
    }),
    text: `You’re in.\n\n${steps.map(([what, why], i) => `${i + 1}. ${what}. ${why}`).join("\n")}\n\nStart a game: ${BRAND.url}\n\n${NO_REPLIES}`,
  };
}
