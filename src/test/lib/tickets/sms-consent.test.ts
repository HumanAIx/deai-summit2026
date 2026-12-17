import { describe, expect, it } from "vitest";
import { configOf } from "@/lib/tickets/checkout-config";
import { checkoutBlockSchema, createOrderBodySchema, type CheckoutBlock } from "@/lib/tickets/schemas";

// SMS consent plan 2, C2b: the SMS box from ep-api, and the buyer's tick kept on its way back.
describe("SMS consent", () => {
  const block: CheckoutBlock = { salesOpen: true, testMode: false, feePayer: "buyer", contact: "optional" };
  const TYPE = "5c1f7a1e-2f4a-4a53-9a3e-0e6f6a4c1b11";
  const order = (buyer: Record<string, unknown>) => ({
    idempotencyKey: "k".repeat(36),
    lines: [{ ticketTypeId: TYPE, quantity: 1 }],
    buyer: { name: "Ada", email: "ada@example.com", ...buyer },
    holders: [{ ticketTypeId: TYPE, name: "Ada", email: "ada@example.com" }],
    newsletter: false,
    acceptTerms: true,
  });

  it("reads the box, absent on an older API", () => {
    expect(checkoutBlockSchema.parse(block).smsConsent).toBeUndefined();
    expect(checkoutBlockSchema.parse({ ...block, smsConsent: { on: true, wording: "Text me" } }).smsConsent).toEqual({ on: true, wording: "Text me" });
  });

  it("passes the box on only when it can show", () => {
    expect(configOf({ checkout: block }).smsConsent).toEqual({ on: false, wording: "" });
    expect(configOf({ checkout: { ...block, smsConsent: { on: true, wording: "Text me" } } }).smsConsent).toEqual({ on: true, wording: "Text me" });
    expect(configOf({ checkout: { ...block, contact: "off", smsConsent: { on: true, wording: "Text me" } } }).smsConsent).toEqual({ on: false, wording: "" });
    expect(configOf({ checkout: { ...block, smsConsent: { on: true, wording: " " } } }).smsConsent).toEqual({ on: false, wording: "" });
  });

  it("keeps the buyer's tick so it reaches ep-api", () => {
    expect(createOrderBodySchema.parse(order({ phone: "+356 2123 4567", smsMarketingConsent: true })).buyer.smsMarketingConsent).toBe(true);
    expect(createOrderBodySchema.safeParse(order({ smsMarketingConsent: "yes" })).success).toBe(false);
  });
});
