import { safePath } from "../safe-path";

it("keeps pages of this app", () => {
  expect(safePath("/people")).toBe("/people");
  expect(safePath("/cup/1?tab=table")).toBe("/cup/1?tab=table");
});

it.each(["https://evil.test", "//evil.test", "/\\evil.test", "/\t/evil.test", "/.//evil.test", "javascript:alert(1)", "/login", "", undefined, ["/a"]])(
  "goes home instead of %p",
  (path) => expect(safePath(path)).toBe("/"),
);
