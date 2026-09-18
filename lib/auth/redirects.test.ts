import { describe, expect, it } from "vitest";
import { safeReturnPath } from "./redirects";

describe("safeReturnPath", () => {
  it.each(["/admin", "/stories?region=varrow", "/admin/stories/01M2TZKSEBK34CDNVPEPEKE6DF/edit"])("allows %s", (path) => {
    expect(safeReturnPath(path)).toBe(path);
  });

  it.each([
    "https://evil.example",
    "//evil.example/admin",
    "/\\evil.example",
    "javascript:alert(1)",
    "admin",
    "/admin\n",
    "",
    undefined,
    42,
  ])("rejects %j", (value) => {
    expect(safeReturnPath(value, "/fallback")).toBe("/fallback");
  });
});
