import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCareNotePhotoState, usePhoto, usePhotoNotes } from "../../hooks/useCareNotePhotos";
import { useOrgScope } from "../../hooks/useOrgScope";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { LoadError, LoadingState } from "../ui/states";

/**
 * Read-only: the care notes that carry photos. Drawn only while the organisation's switch is on; the notes are read
 * (and audited) after the click.
 */
export function CareNotePhotosCard({ groupId }: { groupId: string }) {
  const { t } = useTranslation("console");
  const { orgId, format } = useOrgScope();
  const state = useCareNotePhotoState(orgId);
  const [isOpen, setIsOpen] = useState(false);
  const notes = usePhotoNotes(orgId, groupId, isOpen);
  if (!state.data?.isEnabled) return null;
  return (
    <section className="pc-card pc-block pc-col-12" aria-labelledby="care-photos-title">
      <h3 className="pc-subtitle" id="care-photos-title">{t("carePhotos.title")}</h3>
      {!isOpen ? (
        <>
          <p className="pc-caption pc-measure">{t("carePhotos.lead")}</p>
          <div>
            <Button variant="ghost" onClick={() => setIsOpen(true)}>{t("carePhotos.show")}</Button>
          </div>
        </>
      ) : notes.error ? (
        <LoadError error={notes.error} onRetry={() => void notes.refetch()} />
      ) : !notes.data ? (
        <LoadingState />
      ) : notes.data === "off" || notes.data.length === 0 ? (
        <p className="pc-caption">{t("carePhotos.empty")}</p>
      ) : (
        <ul className="pc-stack" style={{ listStyle: "none", padding: 0 }}>
          {notes.data.map((note) => (
            <li key={note.id}>
              <p className="pc-caption pc-num">{[note.authorName, format.dateTime(note.createdAt)].filter(Boolean).join(" · ")}</p>
              <p>{note.content}</p>
              <div className="pc-actions">
                {note.paths.map((path, index) => (
                  <Photo key={path} path={path} label={t("carePhotos.photo", { index: index + 1, total: note.paths.length })} />
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const THUMB = { width: 96, height: 96, objectFit: "cover", borderRadius: 12 } as const;
const FULL = { maxWidth: "100%", maxHeight: "70vh" } as const;

function Photo({ path, label }: { path: string; label: string }) {
  const { t } = useTranslation("console");
  const { orgId } = useOrgScope();
  const photo = usePhoto(orgId, path);
  const [isLarge, setIsLarge] = useState(false);
  if (photo.isPending) return <span className="pc-caption">{t("carePhotos.loading")}</span>;
  if (!photo.data) return <span className="pc-caption">{t("carePhotos.missing")}</span>;
  return (
    <>
      <button type="button" className="pc-link" onClick={() => setIsLarge(true)}>
        <img src={photo.data} alt={label} style={THUMB} />
      </button>
      {isLarge ? (
        <Dialog title={label} onClose={() => setIsLarge(false)} isWide>
          <img src={photo.data} alt={label} style={FULL} />
          <div className="pc-dialog__actions">
            <Button variant="ghost" onClick={() => setIsLarge(false)}>{t("common.close")}</Button>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}
