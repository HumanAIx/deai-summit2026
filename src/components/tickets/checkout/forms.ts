import { z } from "zod";
import { NO_EXTRA_QUESTIONS, type ExtraQuestions } from "@/lib/tickets/checkout-questions";
import { ANSWER_LIMITS } from "@/lib/tickets/schemas";
import type { ContactMode } from "./types";

/**
 * The checkout's form (rule 37: react-hook-form + zod). Messages are TOKENS, not prose — the components map
 * them to `tickets.checkout.validation.*` in the visitor's language (WCAG 3.3.1 / 3.3.3). Limits mirror ep-api's
 * `createOrderBodySchema`, so a value that passes here is never refused there for its shape.
 */
export type ValidationToken = "required" | "email" | "tooLong" | "terms" | "vat" | "phone" | "smsPhone";

export interface DetailsValues {
  name: string;
  email: string;
  invoice: boolean;
  companyName: string;
  vatNumber: string;
  street: string;
  postalCode: string;
  city: string;
  countryCode: string;
  acceptTerms: boolean;
  /** "How did you hear about us?" (an option value, or "" for no answer) and its free text for "other". */
  heardFrom: string;
  heardFromText: string;
  /** The buyer's phone and address (asked only when the site's `checkout.contact` is optional / required). */
  phone: string;
  buyerStreet: string;
  buyerPostalCode: string;
  buyerCity: string;
  buyerCountryCode: string;
  /** The SMS tick box (only when the site shows it: `checkout.smsConsent.on`). Never ticked by default. */
  smsConsent: boolean;
}

export const EMPTY_DETAILS: DetailsValues = {
  name: "",
  email: "",
  invoice: false,
  companyName: "",
  vatNumber: "",
  street: "",
  postalCode: "",
  city: "",
  countryCode: "",
  acceptTerms: false,
  heardFrom: "",
  heardFromText: "",
  phone: "",
  buyerStreet: "",
  buyerPostalCode: "",
  buyerCity: "",
  buyerCountryCode: "",
  smsConsent: false,
};

/** A VAT number as ep-api stores it: no spaces, dots or dashes, upper case. */
export function normalizeVat({ value }: { value: string }): string {
  return value.replace(/[\s.-]/g, "").toUpperCase();
}

const email = z.string().trim().min(1, "required").max(254, "tooLong").pipe(z.email("email"));
const required = (max: number) => z.string().trim().min(1, "required").max(max, "tooLong");

const detailsShape = {
  name: required(200),
  email,
  invoice: z.boolean(),
  companyName: z.string().trim().max(200, "tooLong"),
  vatNumber: z.string().trim().max(40, "tooLong"),
  street: z.string().trim().max(200, "tooLong"),
  postalCode: z.string().trim().max(20, "tooLong"),
  city: z.string().trim().max(120, "tooLong"),
  countryCode: z.string().trim(),
  acceptTerms: z.boolean(),
  heardFrom: z.string().trim(),
  heardFromText: z.string().trim().max(ANSWER_LIMITS.other, "tooLong"),
  phone: z.string().trim().max(40, "tooLong"),
  buyerStreet: z.string().trim().max(200, "tooLong"),
  buyerPostalCode: z.string().trim().max(20, "tooLong"),
  buyerCity: z.string().trim().max(120, "tooLong"),
  buyerCountryCode: z.string().trim(),
  smsConsent: z.boolean(),
};

/** The buyer's address fields that must all be present once any is (and always when contact is required). */
const BUYER_ADDRESS_REQUIRED = ["buyerStreet", "buyerCity", "buyerCountryCode"] as const;

/** Whether the buyer has typed an address (street, city and country: the three ep-api requires). */
export function hasBuyerAddress({ values }: { values: Pick<DetailsValues, "buyerStreet" | "buyerCity" | "buyerCountryCode"> }): boolean {
  return Boolean(values.buyerStreet?.trim() && values.buyerCity?.trim() && values.buyerCountryCode?.trim());
}

function checkContact({ values, context, contact, smsConsentOn }: { values: DetailsValues; context: z.RefinementCtx; contact: ContactMode; smsConsentOn: boolean }) {
  if (contact === "off") return;
  const phone = String(values.phone ?? "").trim();
  if (contact === "required" && !phone) context.addIssue({ code: "custom", path: ["phone"], message: "required" });
  // SMS consent decision 7: a tick needs a phone, and the error shows on the phone field.
  else if (!phone && smsConsentOn && values.smsConsent) context.addIssue({ code: "custom", path: ["phone"], message: "smsPhone" });
  else if (phone && phone.length < 5) context.addIssue({ code: "custom", path: ["phone"], message: "phone" });
  const touched = [values.buyerStreet, values.buyerPostalCode, values.buyerCity, values.buyerCountryCode].some((value) => String(value ?? "").trim() !== "");
  if (contact === "required" || touched) {
    for (const field of BUYER_ADDRESS_REQUIRED) {
      if (!String(values[field] ?? "").trim()) context.addIssue({ code: "custom", path: [field], message: "required" });
    }
  }
}

function checkDetails({ values, context, termsRequired, contact, smsConsentOn }: { values: DetailsValues; context: z.RefinementCtx; termsRequired: boolean; contact: ContactMode; smsConsentOn: boolean }) {
  if (termsRequired && !values.acceptTerms) context.addIssue({ code: "custom", path: ["acceptTerms"], message: "terms" });
  checkContact({ values, context, contact, smsConsentOn });
  if (!values.invoice) return;
  for (const field of ["companyName", "street", "city", "countryCode"] as const) {
    if (!values[field]) context.addIssue({ code: "custom", path: [field], message: "required" });
  }
  const vat = normalizeVat({ value: String(values.vatNumber ?? "") });
  if (vat && !/^[A-Z0-9]{4,20}$/.test(vat)) context.addIssue({ code: "custom", path: ["vatNumber"], message: "vat" });
}

/** One ticket holder: name + email always, then the answers to the extra questions the site asks (empty strings when not asked). */
export interface HolderValues {
  name: string;
  email: string;
  company: string;
  jobTitle: string;
  dietary: string;
  dietaryOther: string;
  tshirt: string;
  /** "Same address as me" (only offered when contact is on and the buyer entered an address). */
  sameAddress: boolean;
}

export const EMPTY_HOLDER: HolderValues = { name: "", email: "", company: "", jobTitle: "", dietary: "", dietaryOther: "", tshirt: "", sameAddress: false };

function holderSchema({ questions }: { questions: ExtraQuestions }) {
  const optionalText = (max: number) => z.string().trim().max(max, "tooLong");
  return z
    .object({
      name: required(200),
      email,
      company: optionalText(ANSWER_LIMITS.company),
      jobTitle: optionalText(ANSWER_LIMITS.jobTitle),
      dietary: z.string().trim(),
      dietaryOther: optionalText(ANSWER_LIMITS.other),
      tshirt: z.string().trim(),
      sameAddress: z.boolean(),
    })
    .superRefine((values, context) => {
      if (questions.dietary && !questions.dietary.some((option) => option.value === values.dietary)) context.addIssue({ code: "custom", path: ["dietary"], message: "required" });
      if (questions.tshirt && !questions.tshirt.some((option) => option.value === values.tshirt)) context.addIssue({ code: "custom", path: ["tshirt"], message: "required" });
    });
}

/**
 * The one form of the cart step (design: "Tickets & details"): the buyer, an optional company invoice, the terms, and
 * one holder per ticket. Company and job title are optional; dietary needs and T-shirt size are required when asked
 * (their selects have no empty choice that means "none": "No dietary needs" is its own option). Limits mirror ep-api.
 */
export function buildCartSchema({ termsRequired, questions, contact = "off", smsConsentOn = false }: { termsRequired: boolean; questions: ExtraQuestions; contact?: ContactMode; smsConsentOn?: boolean }) {
  return z.object({ ...detailsShape, holders: z.array(holderSchema({ questions })) }).superRefine((values, context) => checkDetails({ values, context, termsRequired, contact, smsConsentOn }), {
    // Also when another field failed: one press of the button shows every missing field at once (terms, invoice too).
    when: (payload) => typeof payload.value === "object" && payload.value !== null,
  });
}

export const cartSchema = buildCartSchema({ termsRequired: false, questions: NO_EXTRA_QUESTIONS });
export type CartFormValues = z.infer<typeof cartSchema>;
