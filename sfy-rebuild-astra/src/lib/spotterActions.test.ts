import { describe, it, expect } from "vitest";
import { parseSpotterAction, actionHref, actionConfirmation } from "./spotterActions";

describe("parseSpotterAction", () => {
  it("validates navigate screens", () => {
    expect(parseSpotterAction("navigate", { screen: "workout" })).toEqual({ name: "navigate", screen: "workout" });
    expect(parseSpotterAction("navigate", { screen: "WORKOUT" })).toEqual({ name: "navigate", screen: "workout" });
    expect(parseSpotterAction("navigate", { screen: "settings" })).toEqual({ name: "navigate", screen: "settings" });
    expect(parseSpotterAction("navigate", { screen: "billing" })).toBeNull();
    expect(parseSpotterAction("navigate", {})).toBeNull();
  });

  it("validates adjust_workout modes and clips notes", () => {
    const a = parseSpotterAction("adjust_workout", { mode: "pain", note: "x".repeat(500) });
    expect(a).not.toBeNull();
    if (a?.name === "adjust_workout") expect(a.note).toHaveLength(200);
    expect(parseSpotterAction("adjust_workout", { mode: "vibes", note: "" })).toBeNull();
  });

  it("parses reset_workout (no args) and routes to the reset deep link", () => {
    expect(parseSpotterAction("reset_workout", {})).toEqual({ name: "reset_workout" });
    expect(actionHref({ name: "reset_workout" })).toBe("/workout?reset=1");
    expect(actionConfirmation({ name: "reset_workout" })).toMatch(/back|original|authored/i);
  });

  it("validates nutrition levels", () => {
    expect(parseSpotterAction("set_nutrition_level", { level: 2, reason: "asked" })).toMatchObject({ level: 2 });
    expect(parseSpotterAction("set_nutrition_level", { level: 7, reason: "" })).toBeNull();
  });

  it("rejects unknown tools", () => {
    expect(parseSpotterAction("delete_account", {})).toBeNull();
  });
});

describe("actionHref", () => {
  it("routes navigate and adjust correctly", () => {
    expect(actionHref({ name: "navigate", screen: "today" })).toBe("/dashboard");
    expect(actionHref({ name: "adjust_workout", mode: "time", note: "25 min" })).toBe("/workout?adjust=time&note=25%20min");
    expect(actionHref({ name: "set_nutrition_level", level: 1, reason: "" })).toBeNull();
  });
});

describe("actionConfirmation", () => {
  it("always returns user-readable copy", () => {
    expect(actionConfirmation({ name: "navigate", screen: "nutrition" })).toContain("Nutrition");
    expect(actionConfirmation({ name: "adjust_workout", mode: "pain", note: "knee" })).toContain("undo");
  });
});
