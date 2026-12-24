import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake, DbError } from "./fakeSupabase";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { BUSY_PAUSE_MS, done, run } = await import("../services/call");
const { inviteStaff } = await import("../services/invites");
const { acknowledgeConfidentiality } = await import("../services/orgSession");

const busy = { code: "P0001", message: "ORG_BUSY" };
const refusal = (status: number, error: string) => ({ data: null, error: { context: new Response(JSON.stringify({ error }), { status }) } });

/* 20270110000026: ORG_BUSY = the server gave up waiting for a lock, nothing was written. */
describe("a busy server", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fake = createFake();
  });
  afterEach(() => vi.useRealTimers());

  it("is asked once more, after a pause", async () => {
    const request = vi.fn().mockResolvedValueOnce({ data: null, error: busy }).mockResolvedValue({ data: null, error: null });
    const result = run(request, done);
    await vi.advanceTimersByTimeAsync(BUSY_PAUSE_MS - 1);
    expect(request).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toEqual({ ok: true, data: true });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("is not asked a third time", async () => {
    const request = vi.fn().mockResolvedValue({ data: null, error: busy });
    const result = run(request, done);
    await vi.runAllTimersAsync();
    expect(await result).toMatchObject({ ok: false, error: { code: "ORG_BUSY", messageKey: "errors.org.ORG_BUSY" } });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["a lost connection", () => Promise.reject(new TypeError("Failed to fetch"))],
    ["another refusal", () => Promise.resolve({ data: null, error: { code: "P0001", message: "NOT_FOUND" } })],
    ["the same word with another code", () => Promise.resolve({ data: null, error: { code: "57014", message: "ORG_BUSY" } })],
    ["an answer of the wrong shape", () => Promise.resolve({ data: "x", error: null })],
  ])("%s is never repeated", async (_name, answer) => {
    const request = vi.fn(answer);
    const result = run(request, () => null);
    await vi.runAllTimersAsync();
    expect((await result).ok).toBe(false);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("is asked again by the calls that do not go through run()", async () => {
    let calls = 0;
    fake.state.rpcs.ack_org_confidentiality = () => {
      calls += 1;
      if (calls === 1) throw new DbError("ORG_BUSY");
      return null;
    };
    const ack = acknowledgeConfidentiality("o1");
    await vi.runAllTimersAsync();
    expect(await ack).toEqual({ ok: true, data: true });
    const invoke = vi.spyOn(fake.client.functions, "invoke").mockImplementation(() => Promise.resolve(refusal(409, "ORG_BUSY")) as never);
    const invite = inviteStaff("o1", "caregiver", ["a@example.com"]);
    await vi.runAllTimersAsync();
    expect(await invite).toMatchObject({ ok: false, error: { code: "ORG_BUSY" } });
    expect(invoke).toHaveBeenCalledTimes(2);
  });
});
