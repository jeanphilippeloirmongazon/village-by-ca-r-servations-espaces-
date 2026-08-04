import { describe, expect, it } from "vitest";
import { ForbiddenError, assertRole, hasRole } from "./auth";

describe("hasRole", () => {
  it("ranks admin above manager above reader", () => {
    expect(hasRole("admin", "reader")).toBe(true);
    expect(hasRole("admin", "manager")).toBe(true);
    expect(hasRole("admin", "admin")).toBe(true);
    expect(hasRole("manager", "admin")).toBe(false);
    expect(hasRole("reader", "manager")).toBe(false);
  });

  it("a role always satisfies its own minimum", () => {
    expect(hasRole("reader", "reader")).toBe(true);
    expect(hasRole("manager", "manager")).toBe(true);
  });
});

describe("assertRole", () => {
  it("does not throw when the role meets the minimum", () => {
    expect(() => assertRole("manager", "manager")).not.toThrow();
    expect(() => assertRole("admin", "reader")).not.toThrow();
  });

  it("throws ForbiddenError when the role is below the minimum", () => {
    expect(() => assertRole("reader", "manager")).toThrow(ForbiddenError);
    expect(() => assertRole("manager", "admin")).toThrow(ForbiddenError);
  });
});
