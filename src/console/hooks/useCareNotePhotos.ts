import { useQuery } from "@tanstack/react-query";
import { orThrow } from "../services/call";
import { downloadPhoto, fetchPhotoNotes, fetchPhotoState, type PhotoNote, type PhotoState } from "../services/careNotePhotos";
import type { OrgError } from "../services/errors";

const ONCE = { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false, staleTime: Infinity } as const;
export const photoKeys = {
  state: (orgId: string) => ["pc", "org", orgId, "care-photo-state"] as const,
  notes: (orgId: string, groupId: string) => ["pc", "org", orgId, "care-photos", groupId] as const,
};

/** A server without the function answers an error: nothing about photos is drawn. */
export const useCareNotePhotoState = (orgId: string) =>
  useQuery<PhotoState, OrgError>({ queryKey: photoKeys.state(orgId), queryFn: () => orThrow(fetchPhotoState(orgId)), ...ONCE });

/** Audited: runs only after the click, and nothing stays in the cache once the page is left. */
export const usePhotoNotes = (orgId: string, groupId: string, isOpen: boolean) =>
  useQuery<PhotoNote[] | "off", OrgError>({ queryKey: photoKeys.notes(orgId, groupId), queryFn: () => orThrow(fetchPhotoNotes(groupId)), enabled: isOpen, ...ONCE, gcTime: 0 });

export const usePhoto = (orgId: string, path: string) =>
  useQuery<string | null>({ queryKey: ["pc", "org", orgId, "care-photo", path], queryFn: () => downloadPhoto(path), ...ONCE, gcTime: 0 });
