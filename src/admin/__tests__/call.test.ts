import { describe, expect, it, vi } from "vitest";
import { AdminApiError, createCaller } from "../services/call";

const reauth = () => Promise.reject(new AdminApiError("REAUTH_REQUIRED"));

describe("createCaller", () => {
  it("asks for the code and repeats the request once", async () => {
    const send = vi.fn().mockImplementationOnce(reauth).mockResolvedValueOnce("done");
    const askTotp = vi.fn().mockResolvedValue(true);
    const call = createCaller({ send, askTotp, onExpired: vi.fn() });
    await expect(call({ action: "x" })).resolves.toBe("done");
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("does not repeat when the window is closed, nor twice", async () => {
    const closed = vi.fn(reauth);
    await expect(createCaller({ send: closed, askTotp: async () => false, onExpired: vi.fn() })({ action: "x" })).rejects.toMatchObject({ code: "REAUTH_REQUIRED" });
    expect(closed).toHaveBeenCalledTimes(1);
    const still = vi.fn(reauth);
    const askTotp = vi.fn().mockResolvedValue(true);
    await expect(createCaller({ send: still, askTotp, onExpired: vi.fn() })({ action: "x" })).rejects.toMatchObject({ code: "REAUTH_REQUIRED" });
    expect(still).toHaveBeenCalledTimes(2);
    expect(askTotp).toHaveBeenCalledTimes(1);
  });

  it.each(["UNAUTHORIZED", "SESSION_EXPIRED", "MFA_REQUIRED"])("ends the session on %s", async (code) => {
    const onExpired = vi.fn();
    const call = createCaller({ send: () => Promise.reject(new AdminApiError(code)), askTotp: async () => true, onExpired });
    await expect(call({ action: "x" })).rejects.toMatchObject({ code });
    expect(onExpired).toHaveBeenCalledOnce();
  });
});
