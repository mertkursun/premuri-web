import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import { adminI18n } from "../i18n";
import type { OrgDetail, OwnerInvite } from "../routes/orgs/model";
import { OwnerSection } from "../routes/orgs/OwnerSection";

const onInvite = vi.fn();
const onCancel = vi.fn();
const show = (ownerInvite: OwnerInvite | null, owners: OrgDetail["owners"] = []) =>
  render(
    <I18nextProvider i18n={adminI18n}>
      <OwnerSection org={{ owners, ownerInvite, isDemo: false } as unknown as OrgDetail} isBusy={false} onInvite={onInvite} onCancel={onCancel} />
    </I18nextProvider>,
  );
const invite = (state: OwnerInvite["state"]): OwnerInvite => ({ email: "sahip@example.test", sentAt: "2027-02-26T10:00:00Z", expiresAt: "2027-03-05T10:00:00Z", state });

afterEach(cleanup);

describe("owner section", () => {
  it("shows a waiting invitation, sends it again or withdraws it", () => {
    show(invite("pending"));
    expect(screen.getByText("Davet bekliyor")).toBeTruthy();
    expect(screen.queryByLabelText("Sahip e-postası")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Yeniden gönder" }));
    expect(onInvite).toHaveBeenCalledWith("sahip@example.test");
    fireEvent.click(screen.getByRole("button", { name: "Daveti iptal et" }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("offers the form again, filled, once the invitation ran out", () => {
    show(invite("expired"));
    expect(screen.getByText("Süresi doldu")).toBeTruthy();
    expect((screen.getByLabelText("Sahip e-postası") as HTMLInputElement).value).toBe("sahip@example.test");
  });

  it("shows the owner and no form after it was accepted", () => {
    show(invite("accepted"), [{ name: "Ayşe Yılmaz", email: "sahip@example.test" }]);
    expect(screen.getByText("Kabul edildi")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
