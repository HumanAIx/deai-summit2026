import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addTickets, config, fillDetails, fillHolder, installFakeApi, typeA, waitForQuote, type FakeApi } from "../../helpers/checkout-harness";
import { fireEvent, render, screen, waitFor } from "../../test-utils";
import type { CheckoutConfig } from "../../../components/tickets/checkout/types";

// SMS consent plan 2, C2b (docs/plans/sms-consent-2-checkout.md): the SMS tick box under the buyer's phone on DeAI's own checkout.
const { push, refresh, stripe } = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), stripe: { confirmPayment: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock("../../../lib/tickets/private-navigation", () => ({ openPrivateTicketPage: vi.fn() }));
vi.mock("@stripe/stripe-js", () => ({ loadStripe: vi.fn(async () => stripe) }));
vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  PaymentElement: () => <div data-testid="payment-element" />,
  ExpressCheckoutElement: () => <div data-testid="express-element" />,
  useStripe: () => stripe,
  useElements: () => ({}),
}));

const { TicketCheckout } = await import("../../../components/tickets/checkout/TicketCheckout");

const WORDING = "Text me updates about this event and offers from DeAI.";
let api: FakeApi;

const withSms = ({ contact = "optional", on = true }: { contact?: "off" | "optional" | "required"; on?: boolean } = {}): CheckoutConfig => ({ ...config, contact, smsConsent: { on, wording: WORDING } });
const mount = (cfg: CheckoutConfig) => render(<TicketCheckout types={[typeA]} config={cfg} locale="en" localePrefix="" />);
const phone = () => screen.queryByLabelText("Phone number");
const box = () => screen.queryByRole("checkbox", { name: WORDING });
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
const buyer = () => (api.callsTo("/api/tickets/orders")[0]?.body as { buyer: Record<string, unknown> }).buyer;

async function reachContinue() {
  addTickets({ name: "Full pass" });
  await waitForQuote();
  fillDetails();
  fillHolder({ index: 0, name: "Ada", email: "ada@example.com" });
}

beforeEach(() => {
  api = installFakeApi();
});
afterEach(() => vi.unstubAllGlobals());

describe("SMS tick box (DeAI checkout)", () => {
  it("sits under the phone, unticked, with the organiser's wording", async () => {
    mount(withSms());
    await reachContinue();
    expect(box()).not.toBeChecked();
    expect(phone()?.compareDocumentPosition(box() as HTMLElement)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it.each([
    ["switched off", withSms({ on: false })],
    ["phone at checkout off", withSms({ contact: "off" })],
    ["absent on an older API", { ...config, contact: "optional" as const }],
  ])("is hidden when %s", async (_label, cfg) => {
    mount(cfg);
    await reachContinue();
    expect(box()).not.toBeInTheDocument();
  });

  it("ticked with a phone: the order says so", async () => {
    mount(withSms());
    await reachContinue();
    fireEvent.change(phone() as HTMLElement, { target: { value: "+356 2123 4567" } });
    fireEvent.click(box() as HTMLElement);
    submit();
    await screen.findByTestId("payment-element");
    expect(buyer()).toEqual({ name: "Ada Lovelace", email: "ada@example.com", phone: "+356 2123 4567", smsMarketingConsent: true });
  });

  it("not ticked: the order carries no consent", async () => {
    mount(withSms());
    await reachContinue();
    fireEvent.change(phone() as HTMLElement, { target: { value: "+356 2123 4567" } });
    submit();
    await screen.findByTestId("payment-element");
    expect(buyer()).not.toHaveProperty("smsMarketingConsent");
  });

  it("ticked without a phone: the error shows on the phone field and no order is made", async () => {
    mount(withSms());
    await reachContinue();
    fireEvent.click(box() as HTMLElement);
    submit();
    expect(await screen.findByText("Add a phone number to get texts.")).toBeInTheDocument();
    expect(phone()).toHaveAttribute("aria-invalid", "true");
    expect(api.callsTo("/api/tickets/orders")).toHaveLength(0);
  });

  it("unticked again after that error: the phone error goes away and the order can be made", async () => {
    mount(withSms());
    await reachContinue();
    fireEvent.click(box() as HTMLElement);
    submit();
    await screen.findByText("Add a phone number to get texts.");
    fireEvent.click(box() as HTMLElement);
    await waitFor(() => expect(screen.queryByText("Add a phone number to get texts.")).not.toBeInTheDocument());
    submit();
    await screen.findByTestId("payment-element");
    expect(buyer()).not.toHaveProperty("smsMarketingConsent");
  });
});
