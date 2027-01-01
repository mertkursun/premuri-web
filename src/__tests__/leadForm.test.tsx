import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LeadForm from "../components/enterprise/LeadForm";
import i18n from "../i18n";
import en from "../i18n/locales/en/enterprise.json";
import tr from "../i18n/locales/tr/enterprise.json";
import { registerStoryNs } from "../i18n/storyNs";

registerStoryNs("enterprise", { tr, en });
const URL = "https://project.example/functions/v1/org-lead";
const send = vi.fn();
const answer = (status: number) => send.mockResolvedValue(new Response("{}", { status }));
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const fillRequired = () => {
  fill("Kurum adı", "Sarmaşık Evde Bakım");
  fill("Kurum türü", "care_home");
  fill("Adınız ve soyadınız", "Deniz Kaya");
  fill("İş e-postanız", "deniz@sarmasik.example");
};
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Talebi gönder" }));
const sentBody = (): Record<string, unknown> => JSON.parse((send.mock.calls[0] as [string, RequestInit])[1].body as string) as Record<string, unknown>;

beforeEach(async () => {
  send.mockReset();
  vi.stubGlobal("fetch", send);
  vi.stubEnv("VITE_SUPABASE_URL", "https://project.example");
  window.history.replaceState({}, "", "/enterprise");
  await i18n.changeLanguage("tr");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("LeadForm", () => {
  it("shows the contact e-mail instead of a form when no address is configured", () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    render(<LeadForm />);
    expect(screen.getByText("Form şu an kullanılamıyor")).toBeTruthy();
    expect(screen.getByRole("link", { name: "support@premuri.app" }).getAttribute("href")).toBe("mailto:support@premuri.app");
    expect(screen.queryByRole("button")).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it("does not send an incomplete form, ties each error to its field and focuses the first", () => {
    render(<LeadForm />);
    submit();
    expect(send).not.toHaveBeenCalled();
    const orgName = screen.getByLabelText("Kurum adı");
    expect(orgName.getAttribute("aria-invalid")).toBe("true");
    const described = orgName.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(described)?.textContent).toBe("Kurum adını yazın.");
    expect(document.activeElement).toBe(orgName);
    expect(screen.getByText("Kurum türünü seçin.")).toBeTruthy();
    expect(screen.getByText("E-posta adresinizi yazın.")).toBeTruthy();
  });

  it("clears a field's error once the field changes", () => {
    render(<LeadForm />);
    submit();
    fill("Kurum adı", "Sarmaşık");
    expect(screen.queryByText("Kurum adını yazın.")).toBeNull();
    expect(screen.getByLabelText("Kurum adı").getAttribute("aria-invalid")).toBeNull();
  });

  it("posts the fields with the page language and an empty hidden field, then shows and focuses the receipt", async () => {
    answer(200);
    render(<LeadForm />);
    fillRequired();
    fill("Telefon (isteğe bağlı)", "+90 212 555 01 23");
    submit();
    await waitFor(() => expect(screen.getByText("Talebiniz alındı")).toBeTruthy());
    expect(send).toHaveBeenCalledTimes(1);
    expect((send.mock.calls[0] as [string])[0]).toBe(URL);
    expect(sentBody()).toEqual({ orgName: "Sarmaşık Evde Bakım", contactName: "Deniz Kaya", email: "deniz@sarmasik.example", orgType: "care_home", locale: "tr", phone: "+90 212 555 01 23", website: "" });
    const receipt = screen.getByRole("status");
    await waitFor(() => expect(document.activeElement).toBe(receipt));
    expect(screen.queryByRole("button")).toBeNull();
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe("/enterprise");
  });

  it("sends the English locale and English messages on the English page", async () => {
    await i18n.changeLanguage("en");
    answer(200);
    render(<LeadForm />);
    fireEvent.change(screen.getByLabelText("Organisation name"), { target: { value: "Ivy Home Care" } });
    fireEvent.change(screen.getByLabelText("Type of organisation"), { target: { value: "nursing_home" } });
    fireEvent.change(screen.getByLabelText("Your full name"), { target: { value: "Dana Kay" } });
    fireEvent.change(screen.getByLabelText("Work e-mail"), { target: { value: "dana@ivy.example" } });
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));
    await waitFor(() => expect(screen.getByText("Request received")).toBeTruthy());
    expect(sentBody().locale).toBe("en");
  });

  it("disables the button while the request is on its way", async () => {
    let finish: (response: Response) => void = () => undefined;
    send.mockReturnValue(new Promise<Response>((resolve) => { finish = resolve; }));
    render(<LeadForm />);
    fillRequired();
    submit();
    const button = await screen.findByRole("button", { name: "Gönderiliyor…" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(button);
    expect(send).toHaveBeenCalledTimes(1);
    finish(new Response("{}", { status: 200 }));
    await waitFor(() => expect(screen.getByText("Talebiniz alındı")).toBeTruthy());
  });

  it.each([
    [400, "Talep gönderilemedi. Alanları kontrol edip yeniden deneyin."],
    [429, "Kısa sürede çok fazla deneme yapıldı. Bir süre sonra yeniden deneyin ya da support@premuri.app adresine yazın."],
    [503, "Form şu an kullanılamıyor. Biraz sonra yeniden deneyin ya da support@premuri.app adresine yazın."],
  ])("says what happened on %i, focuses the message and keeps what was typed", async (status, message) => {
    answer(status);
    render(<LeadForm />);
    fillRequired();
    submit();
    const alert = await screen.findByText(message);
    expect(alert.getAttribute("role")).toBe("alert");
    /* The form focuses it in an effect, which can run after the text is already on the page. */
    await waitFor(() => expect(document.activeElement).toBe(alert));
    expect((screen.getByLabelText("Kurum adı") as HTMLInputElement).value).toBe("Sarmaşık Evde Bakım");
    expect((screen.getByRole("button", { name: "Talebi gönder" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("keeps the hidden field out of sight, out of the tab order and out of the accessibility tree", () => {
    const { container } = render(<LeadForm />);
    const trap = container.querySelector<HTMLInputElement>('input[name="website"]');
    expect(trap?.tabIndex).toBe(-1);
    expect(trap?.getAttribute("autocomplete")).toBe("off");
    expect(trap?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(trap?.value).toBe("");
  });

  it("links the notice under the form to the KVKK notice and the privacy policy", () => {
    window.history.replaceState({}, "", "/kurumsal");
    render(<LeadForm />);
    expect(screen.getByRole("link", { name: "KVKK Aydınlatma Metni" }).getAttribute("href")).toBe("/kvkk");
    expect(screen.getByRole("link", { name: "Gizlilik Politikası" }).getAttribute("href")).toBe("/privacy");
  });
});
