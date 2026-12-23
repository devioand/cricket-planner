import { BRAND } from "@/lib/brand";
import { loginCodeEmail, welcomeEmail } from "../templates";

it("shows the code in the subject, the email and its plain text", () => {
  const email = loginCodeEmail("048213", 10);
  for (const part of [email.subject, email.html, email.text]) expect(part).toContain("048213");
  expect(email.text).toContain("10 minutes");
});

it("links the welcome email to the app", () => {
  const email = welcomeEmail();
  expect(email.html).toContain(`href="${BRAND.url}"`);
  expect(email.text).toContain(BRAND.url);
});
