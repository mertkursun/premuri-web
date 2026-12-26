import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { RoomView, UnitView } from "../../lib/facility/bedMap";
import type { Bed, Room, Unit } from "../../types/facility";
import { Tag } from "../ui/Tag";

export interface TreeActions {
  editUnit: (unit: Unit) => void;
  archiveUnit: (unit: Unit) => void;
  addRoom: (unit: Unit, nextSort: number) => void;
  editRoom: (room: Room) => void;
  deleteRoom: (room: Room) => void;
  addBed: (room: Room) => void;
  editBed: (room: Room, bed: Bed) => void;
  deleteBed: (room: Room, bed: Bed) => void;
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="pc-icon-btn" aria-label={label} title={label} onClick={onClick}>
      {children}
    </button>
  );
}

function RoomNode({ view, actions }: { view: RoomView; actions: TreeActions }) {
  const { t } = useTranslation("console");
  const { room, beds } = view;
  return (
    <li className="pc-tree__room">
      <div className="pc-tree__row">
        <span className="pc-cell-name">{t("facility.beds.room", { name: room.name })}</span>
        <span className="pc-cell-muted pc-num">{t("facility.structure.roomCapacity", { count: beds.length, capacity: room.capacity })}</span>
        <span className="pc-tree__actions">
          <IconButton label={t("facility.structure.room.edit", { name: room.name })} onClick={() => actions.editRoom(room)}><Pencil size={16} aria-hidden="true" /></IconButton>
          <IconButton label={t("facility.structure.room.delete", { name: room.name })} onClick={() => actions.deleteRoom(room)}><Trash2 size={16} aria-hidden="true" /></IconButton>
        </span>
      </div>
      <ul className="pc-tree__beds">
        {beds.map(({ bed, resident }) => (
          <li key={bed.id} className="pc-tree__row">
            <span className="pc-num">{t("facility.structure.bedLabel", { label: bed.label })}</span>
            {bed.status === "out_of_service" ? <Tag>{t("facility.bedStatus.out_of_service")}</Tag> : null}
            {resident ? <span className="pc-cell-muted">{resident.displayName}</span> : null}
            <span className="pc-tree__actions">
              <IconButton label={t("facility.structure.bed.edit", { label: `${room.name} · ${bed.label}` })} onClick={() => actions.editBed(room, bed)}><Pencil size={16} aria-hidden="true" /></IconButton>
              <IconButton label={t("facility.structure.bed.delete", { label: `${room.name} · ${bed.label}` })} onClick={() => actions.deleteBed(room, bed)}><Trash2 size={16} aria-hidden="true" /></IconButton>
            </span>
          </li>
        ))}
        <li>
          <button type="button" className="pc-btn pc-btn--ghost pc-btn--sm" onClick={() => actions.addBed(room)}>
            <Plus size={14} aria-hidden="true" />
            {t("facility.structure.addBedIn", { name: room.name })}
          </button>
        </li>
      </ul>
    </li>
  );
}

/** Facility › unit › room › bed as nested lists with headings (CH24); every action is a labelled button in reading order. */
export function StructureTree({ units, actions }: { units: readonly UnitView[]; actions: TreeActions }) {
  const { t } = useTranslation("console");
  return (
    <div className="pc-stack">
      {units.map(({ unit, rooms }) => (
        <section key={unit.id} className="pc-card pc-tree" aria-labelledby={`pc-tree-${unit.id}`}>
          <header className="pc-tree__row pc-tree__head">
            <h2 id={`pc-tree-${unit.id}`} className="pc-subtitle">{unit.name}</h2>
            <span className="pc-cell-muted">{t(`facility.unitKind.${unit.kind}`)}</span>
            {unit.isArchived ? <Tag>{t("facility.structure.archived")}</Tag> : null}
            <span className="pc-tree__actions">
              {unit.isArchived ? null : <IconButton label={t("facility.structure.unit.edit", { name: unit.name })} onClick={() => actions.editUnit(unit)}><Pencil size={16} aria-hidden="true" /></IconButton>}
              <IconButton label={t(unit.isArchived ? "facility.structure.unit.restore" : "facility.structure.unit.archive", { name: unit.name })} onClick={() => actions.archiveUnit(unit)}>
                {unit.isArchived ? <ArchiveRestore size={16} aria-hidden="true" /> : <Archive size={16} aria-hidden="true" />}
              </IconButton>
            </span>
          </header>
          {unit.isArchived ? null : (
            <ul className="pc-tree__rooms">
              {rooms.map((view) => (
                <RoomNode key={view.room.id} view={view} actions={actions} />
              ))}
              <li>
                <button type="button" className="pc-btn pc-btn--soft pc-btn--sm" onClick={() => actions.addRoom(unit, rooms.length)}>
                  <Plus size={14} aria-hidden="true" />
                  {t("facility.structure.addRoomIn", { name: unit.name })}
                </button>
              </li>
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
