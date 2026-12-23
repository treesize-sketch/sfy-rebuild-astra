import { describe, expect, it } from "vitest";
import {
  FAQ_GROUPS,
  MONEY_FAQ,
  PRICING_FAQ,
  WEEK22_GUARANTEE_FAQ_A,
  WEEK22_GUARANTEE_FAQ_Q,
  WEEK22_GUARANTEE_SHORT,
} from "./faq";

describe("FAQ Money", () => {
  const money = FAQ_GROUPS.find((g) => g.id === "money");
  const training = FAQ_GROUPS.find((g) => g.id === "the-training");

  it("leads with the three approved money questions", () => {
    expect(FAQ_GROUPS[0]?.id).toBe("money");
    expect(money).toBeDefined();
    expect(money!.items).toBe(MONEY_FAQ);
    expect(training!.items.at(-1)?.id).toBe("after-week-22");
    expect(training!.items.find((i) => i.id === "men-or-women")?.a).toBe(
      "Both. It's for anyone who wants to stay strong, capable and independent for decades. The tests and the program are the same; the loads are yours.",
    );
    expect(money!.items.map((i) => i.q)).toEqual([
      "Will I be charged during the free week?",
      WEEK22_GUARANTEE_FAQ_Q,
      "How is this different from hiring a trainer?",
    ]);
    expect(WEEK22_GUARANTEE_FAQ_Q).toBe("What if it doesn't work for me?");
    expect(money!.items[0]?.a).toBe(
      "No. Monthly and annual start with 7 days free. You add a card at the start and Stripe holds it. We never see it. We email you before the free week ends. Cancel in Settings before then and you pay nothing. If you don't cancel, your card is charged for the plan you picked when the free week ends. The 22-week pass is one payment and never renews.",
    );
    const g = money!.items.find((i) => i.id === "guarantee");
    expect(g?.a).toBe(WEEK22_GUARANTEE_FAQ_A);
    expect(g?.a).toBe(
      "Retest at Week 22. If your Youthspan score hasn't improved and you did the work, you get a full refund.",
    );
    expect(money!.items[2]?.a).toBe(
      "A month of SFY costs less than one session with most trainers. You get the program I've coached for twenty years, every workout written by me, adjusted to your day. What you don't get at this price is me watching your sets.",
    );
    expect(WEEK22_GUARANTEE_SHORT).toBe(
      "Retest at Week 22. If your Youthspan score hasn't improved and you did the work, full refund.",
    );
    expect(g?.a).not.toMatch(/30 days|money-back|\d+%/i);
    expect(WEEK22_GUARANTEE_SHORT).not.toMatch(/30 days|money-back|\d+%/i);
  });

  it("strips em dashes from the money answers and the rest of the FAQ", () => {
    const rest = FAQ_GROUPS.slice(1).flatMap((group) => group.items);
    for (const item of [...MONEY_FAQ, ...rest, ...PRICING_FAQ]) {
      expect(item.q).not.toMatch(/—/);
      expect(item.a).not.toMatch(/—/);
      expect(item.a).not.toMatch(/\$29/);
      expect(item.a).not.toMatch(/\$249/);
    }
  });
});
