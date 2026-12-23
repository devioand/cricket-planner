import { readFileSync } from "node:fs";
import { BRAND } from "../brand";

it("keeps every copy of the name in step", () => {
  expect(BRAND.wordmark.join("")).toBe(BRAND.name);
  expect(readFileSync("public/offline.html", "utf8")).toContain(BRAND.name);
});
