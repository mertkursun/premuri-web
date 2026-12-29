import { parseAmount } from "../../format";

export const EMPTY_FORM = {
  kind: "paid", name: "", legalName: "", taxId: "", contactEmail: "", ownerEmail: "", orgType: "home_care",
  currency: "TRY", patientPrice: "", seatLimit: "100", startsOn: "", endsOn: "", graceDays: "14",
};
export const CURRENCIES = ["TRY", "EUR", "USD", "GBP"] as const;
export type CreateForm = typeof EMPTY_FORM;

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
export const isCount = (value: string, max: number) => /^\d+$/.test(value) && Number(value) <= max;

/** The fields that stop the form from being sent; each has a sentence under `create.invalid`. */
export function invalidFields(form: CreateForm): (keyof CreateForm)[] {
  const bad: (keyof CreateForm)[] = [];
  const need = (field: keyof CreateForm, isValid: boolean) => {
    if (!isValid) bad.push(field);
  };
  need("name", form.name.trim().length >= 2);
  need("legalName", form.legalName.trim().length >= 2);
  need("contactEmail", isEmail(form.contactEmail));
  need("ownerEmail", form.ownerEmail.trim() === "" || isEmail(form.ownerEmail));
  if (form.kind === "paid") {
    need("patientPrice", parseAmount(form.patientPrice) !== null);
    need("seatLimit", isCount(form.seatLimit, 10_000));
    need("startsOn", form.startsOn !== "");
    need("endsOn", form.endsOn === "" || form.endsOn >= form.startsOn);
    need("graceDays", isCount(form.graceDays, 60));
  }
  return bad;
}

export function toInput(form: CreateForm, leadId: string | null) {
  const isPaid = form.kind === "paid";
  return {
    kind: form.kind,
    name: form.name.trim(),
    legalName: form.legalName.trim(),
    taxId: form.taxId.trim() || null,
    contactEmail: form.contactEmail.trim(),
    ownerEmail: form.ownerEmail.trim() || null,
    orgType: form.orgType,
    leadId,
    ...(isPaid
      ? {
          contract: {
            currency: form.currency,
            patientPrice: parseAmount(form.patientPrice),
            seatLimit: Number(form.seatLimit),
            startsOn: form.startsOn,
            endsOn: form.endsOn || null,
            graceDays: Number(form.graceDays),
          },
        }
      : {}),
  };
}
