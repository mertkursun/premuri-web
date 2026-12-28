import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFake } from "./fakeSupabase";

let fake = createFake();
vi.mock("../services/supabase", () => ({ getSupabase: () => fake.client }));
const { parsePhotoNotes, parsePhotoState, downloadPhoto, fetchPhotoNotes } = await import("../services/careNotePhotos");

beforeEach(() => {
  fake = createFake();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("care note photos", () => {
  it("reads the switch and the notes, and takes null as switched off", () => {
    expect(parsePhotoState({ enabled: true, can_edit: false })).toEqual({ isEnabled: true, canEdit: false });
    expect(parsePhotoState({})).toBeNull();
    expect(parsePhotoNotes(null)).toBe("off");
    const note = { id: "n1", created_at: "2026-12-28T10:00:00Z", author_name: "Ayşe", content: "ok", photos: ["g/a.jpg"] };
    expect(parsePhotoNotes({ notes: [note] })).toEqual([{ id: "n1", createdAt: note.created_at, authorName: "Ayşe", content: "ok", paths: ["g/a.jpg"] }]);
  });

  it("asks for one group and reads a file as a data URL; a refused file is null", async () => {
    fake.state.rpcs.console_care_note_photos = () => ({ notes: [] });
    await fetchPhotoNotes("g-1");
    expect(fake.callsOf("console_care_note_photos")).toEqual([{ p_group_id: "g-1" }]);
    expect(await downloadPhoto("g/a.jpg")).toMatch(/^data:image\/jpeg;base64,/);
    fake.state.onStorage = () => ({ message: "refused" });
    expect(await downloadPhoto("g/a.jpg")).toBeNull();
  });
});
