import { afterEach, describe, expect, it, vi } from "vitest";
import { edgeFunctionUrl, readSupabaseUrl } from "../config/publicEnv";
import { EMPTY_LEAD, LEAD_TIMEOUT_MS, NOTE_MAX, buildLeadPayload, submitLead, validateLead, type LeadValues } from "../lib/orgLead";

const filled: LeadValues = { ...EMPTY_LEAD, orgName: "Sarmaşık Evde Bakım", contactName: "Deniz Kaya", email: "Deniz@Sarmasik.example", orgType: "home_care" };
const answer = (status: number) => vi.fn(async () => new Response("{}", { status })) as unknown as typeof fetch;

afterEach(() => vi.unstubAllEnvs());

describe("validateLead", () => {
  it("accepts the required fields alone", () => {
    expect(validateLead(filled)).toEqual({});
  });

  it("names every missing required field", () => {
    expect(validateLead(EMPTY_LEAD)).toEqual({ orgName: "required", contactName: "required", email: "required", orgType: "required" });
  });

  it("applies the server's length limits after trimming", () => {
    expect(validateLead({ ...filled, orgName: " A " }).orgName).toBe("length");
    expect(validateLead({ ...filled, orgName: "A".repeat(121) }).orgName).toBe("length");
    expect(validateLead({ ...filled, orgName: "A".repeat(120) }).orgName).toBeUndefined();
    expect(validateLead({ ...filled, contactName: "D".repeat(81) }).contactName).toBe("length");
  });

  it.each(["deniz", "deniz@kurum", "deniz@kurum.c", "a b@kurum.com", "deniz@@kurum.com"])("refuses the address %s", (email) => {
    expect(validateLead({ ...filled, email }).email).toBeDefined();
  });

  it("takes an empty phone and a well-formed one, refuses the rest", () => {
    expect(validateLead({ ...filled, phone: "" }).phone).toBeUndefined();
    expect(validateLead({ ...filled, phone: "+90 212 555 01 23" }).phone).toBeUndefined();
    expect(validateLead({ ...filled, phone: "12345" }).phone).toBe("length");
    expect(validateLead({ ...filled, phone: "ara beni lütfen" }).phone).toBe("invalid");
  });

  it("refuses choices outside the lists", () => {
    expect(validateLead({ ...filled, orgType: "hospital" }).orgType).toBe("invalid");
    expect(validateLead({ ...filled, patientBand: "1-2000" }).patientBand).toBe("invalid");
    expect(validateLead({ ...filled, staffBand: "many" }).staffBand).toBe("invalid");
    expect(validateLead({ ...filled, patientBand: "500+", staffBand: "200+" })).toEqual({});
  });

  it("limits the note to 500 characters and lets line breaks through", () => {
    expect(validateLead({ ...filled, note: "x".repeat(NOTE_MAX) }).note).toBeUndefined();
    expect(validateLead({ ...filled, note: "x".repeat(NOTE_MAX + 1) }).note).toBe("length");
    expect(validateLead({ ...filled, note: "Bir satır\nİkinci satır" }).note).toBeUndefined();
    expect(validateLead({ ...filled, note: "gizli\u202eyön" }).note).toBe("invalid");
  });
});

describe("buildLeadPayload", () => {
  it("sends exactly the required keys, the locale and an empty hidden field", () => {
    const payload = buildLeadPayload(filled, "tr");
    expect(Object.keys(payload).sort()).toEqual(["contactName", "email", "locale", "orgName", "orgType", "website"]);
    expect(payload).toEqual({ orgName: "Sarmaşık Evde Bakım", contactName: "Deniz Kaya", email: "deniz@sarmasik.example", orgType: "home_care", locale: "tr", website: "" });
  });

  it("adds the optional fields only when they are filled, trimmed", () => {
    const payload = buildLeadPayload({ ...filled, orgName: "  Sarmaşık   Evde Bakım ", phone: " +90 212 555 01 23 ", patientBand: "21-50", staffBand: "11-50", note: "  Merhaba  " }, "en");
    expect(payload).toEqual({
      orgName: "Sarmaşık Evde Bakım", contactName: "Deniz Kaya", email: "deniz@sarmasik.example", orgType: "home_care", locale: "en",
      phone: "+90 212 555 01 23", patientBand: "21-50", staffBand: "11-50", note: "Merhaba", website: "",
    });
  });

  it("holds only keys the function accepts", () => {
    const accepted = ["orgName", "contactName", "email", "phone", "orgType", "patientBand", "staffBand", "note", "locale", "website"];
    const payload = buildLeadPayload({ ...filled, phone: "+90 212 555 01 23", patientBand: "1-20", staffBand: "1-10", note: "Not" }, "tr");
    expect(Object.keys(payload).every((key) => accepted.includes(key))).toBe(true);
  });
});

describe("submitLead", () => {
  it.each([[200, "ok"], [400, "invalid"], [429, "limited"], [503, "unavailable"], [500, "unavailable"], [404, "unavailable"]] as const)("reads %i as %s", async (status, outcome) => {
    expect(await submitLead("https://project.example/functions/v1/org-lead", buildLeadPayload(filled, "tr"), answer(status))).toBe(outcome);
  });

  it("reads a network failure as unavailable", async () => {
    const send = vi.fn(async () => { throw new TypeError("Failed to fetch"); }) as unknown as typeof fetch;
    expect(await submitLead("https://project.example/functions/v1/org-lead", buildLeadPayload(filled, "tr"), send)).toBe("unavailable");
  });

  it("gives up after the time limit and reads it as unavailable", async () => {
    const limit = vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
      const stop = new AbortController();
      setTimeout(() => stop.abort(new DOMException("timed out", "TimeoutError")), ms / 1000);
      return stop.signal;
    });
    /* An answer that never comes: only the signal ends the request. */
    const send = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    })) as unknown as typeof fetch;
    try {
      expect(await submitLead("https://project.example/functions/v1/org-lead", buildLeadPayload(filled, "tr"), send)).toBe("unavailable");
      expect(limit).toHaveBeenCalledWith(LEAD_TIMEOUT_MS);
      expect(LEAD_TIMEOUT_MS).toBe(15000);
    } finally {
      limit.mockRestore();
    }
  });

  it("posts JSON in the body only: nothing in the address, no cookies, no referrer", async () => {
    const send = vi.fn(async () => new Response("{}", { status: 200 }));
    const payload = buildLeadPayload(filled, "tr");
    await submitLead("https://project.example/functions/v1/org-lead", payload, send as unknown as typeof fetch);
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://project.example/functions/v1/org-lead");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(init.credentials).toBe("omit");
    expect(init.referrerPolicy).toBe("no-referrer");
    expect(JSON.parse(init.body as string)).toEqual(payload);
  });
});

describe("the function address", () => {
  it("comes from the console's public variable", () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://project.example/");
    expect(readSupabaseUrl()).toBe("https://project.example");
    expect(edgeFunctionUrl("org-lead")).toBe("https://project.example/functions/v1/org-lead");
  });

  it.each(["", "not an address"])("is absent when the variable is %j", (value) => {
    vi.stubEnv("VITE_SUPABASE_URL", value);
    expect(edgeFunctionUrl("org-lead")).toBeNull();
  });
});
