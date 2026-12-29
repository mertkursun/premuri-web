import { parseAmount } from "../../format";

export const EMPTY_FORM = {
  kind: "trial", name: "", legalName: "", taxId: "", contactEmail: "", ownerEmail: "", orgType: "home_care",
  planCode: "", currency: "TRY", validFrom: "", patientPrice: "", seatPrice: "", monthlyMinimum: "0",
  seatLimit: "", startsOn: "", endsOn: "", graceDays: "14",
};
export type CreateForm = typeof EMPTY_FORM;

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const isCount = (value: string, max: number) => /^\d+$/.test(value) && Number(value) <= max;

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
    need("planCode", /^[a-z0-9_]{2,40}$/.test(form.planCode));
    need("currency", /^[A-Z]{3}$/.test(form.currency));
    need("validFrom", form.validFrom !== "");
    need("patientPrice", parseAmount(form.patientPrice) !== null);
    need("seatPrice", parseAmount(form.seatPrice) !== null);
    need("monthlyMinimum", parseAmount(form.monthlyMinimum) !== null);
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
          plan: {
            code: form.planCode,
            currency: form.currency,
            validFrom: form.validFrom,
            patientPrice: parseAmount(form.patientPrice),
            seatPrice: parseAmount(form.seatPrice),
            monthlyMinimum: parseAmount(form.monthlyMinimum),
          },
          contract: {
            seatLimit: Number(form.seatLimit),
            startsOn: form.startsOn,
            endsOn: form.endsOn || null,
            graceDays: Number(form.graceDays),
          },
        }
      : {}),
  };
}
