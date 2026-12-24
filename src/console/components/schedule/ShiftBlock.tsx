import { Check, CircleDot, Clock, LoaderCircle, Pencil, WifiOff, type LucideIcon } from "lucide-react";
import { motion, useDragControls } from "motion/react";
import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import type { CellRef, ShiftMove } from "../../hooks/useShiftMove";
import { personSlot } from "../../lib/format";
import { rowOf, type BlockInfo, type BlockState } from "../../lib/schedule/week";
import { DUR, SPRING } from "../../motion";
import { isLiveShift, type OrgShift } from "../../types/org";

const STATE_ICON: Record<Exclude<BlockState, "planned">, LucideIcon> = { done: Check, running: CircleDot, missing: Clock };
const HOLD_MS = 200;
const HOLD_SLOP = 8;

interface ShiftBlockProps {
  shift: OrgShift;
  info: BlockInfo;
  hours: string;
  name: string;
  /** Full sentence for screen readers. */
  label: string;
  itemKey: string;
  isTabStop: boolean;
  /** Changes when the block belongs in another cell; the layout is measured only then. */
  place: string;
  move: ShiftMove;
  cellAt: (x: number, y: number) => CellRef | null;
  onPoint: (point: { x: number; y: number } | null) => void;
  onOpen: () => void;
  onMoveKey: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

const preventScroll = (event: TouchEvent) => event.preventDefault();

/** A shift: a button that opens the dialog, can be dragged to another cell, and moves with M + arrows (§13.11). */
export function ShiftBlock({ shift, info, hours, name, label, itemKey, isTabStop, place, move, cellAt, onPoint, onOpen, onMoveKey }: ShiftBlockProps) {
  const { t } = useTranslation("console");
  const controls = useDragControls();
  const wasDragged = useRef(false);
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null);
  const canMove = isLiveShift(shift);
  const isPending = move.pendingId === shift.id;
  const isMoving = move.moving?.shift.id === shift.id;
  const failure = move.failure?.shiftId === shift.id ? move.failure.text : null;
  const StateIcon = isPending ? LoaderCircle : info.state === "planned" ? null : STATE_ICON[info.state];

  const endHold = () => {
    window.clearTimeout(hold.current?.timer);
    hold.current = null;
  };
  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    wasDragged.current = false;
    if (event.button !== 0 || isPending || !canMove) return;
    if (event.pointerType !== "touch") {
      controls.start(event);
      return;
    }
    /* Touch lifts the block only after a hold: a swipe keeps scrolling the grid. */
    const native = event.nativeEvent;
    hold.current = {
      x: event.clientX,
      y: event.clientY,
      timer: window.setTimeout(() => {
        document.addEventListener("touchmove", preventScroll, { passive: false });
        window.addEventListener("pointerup", () => document.removeEventListener("touchmove", preventScroll), { once: true });
        controls.start(native);
      }, HOLD_MS),
    };
  };

  return (
    <div className="pc-shift__slot" data-lifted={(isMoving && move.moving?.by === "pointer") || undefined}>
      <motion.button
        type="button"
        className={`pc-shift pc-shift--${personSlot(rowOf(shift, "carer"))}`}
        data-grid-item={itemKey}
        data-state={info.state}
        data-moving={isMoving || undefined}
        data-failed={failure ? true : undefined}
        tabIndex={isTabStop ? 0 : -1}
        aria-label={label}
        aria-describedby={failure ? `shift-error-${shift.id}` : undefined}
        aria-keyshortcuts={canMove ? "M" : undefined}
        aria-busy={isPending || undefined}
        layoutId={`shift-${shift.id}`}
        layoutDependency={place}
        transition={{ layout: SPRING.snap, scale: { duration: DUR.quick } }}
        animate={{ opacity: isPending ? 0.7 : 1 }}
        drag={!isPending && canMove}
        dragListener={false}
        dragControls={controls}
        dragMomentum={false}
        dragElastic={0}
        dragSnapToOrigin
        whileDrag={{ scale: 1.02, zIndex: 5 }}
        onPointerDown={onPointerDown}
        onPointerMove={(event) => {
          if (hold.current && Math.hypot(event.clientX - hold.current.x, event.clientY - hold.current.y) > HOLD_SLOP) endHold();
        }}
        onPointerUp={endHold}
        onPointerCancel={endHold}
        onDragStart={() => {
          wasDragged.current = true;
          move.start(shift, "pointer");
        }}
        onDrag={(event) => {
          if (!("clientX" in event)) return;
          onPoint({ x: event.clientX, y: event.clientY });
          const target = cellAt(event.clientX, event.clientY);
          if (target?.row !== move.moving?.target?.row || target?.day !== move.moving?.target?.day) move.aim(target);
        }}
        onDragEnd={(event) => {
          onPoint(null);
          const target = "clientX" in event ? cellAt(event.clientX, event.clientY) : null;
          /* No move in progress means Escape was pressed while the pointer was still down. */
          if (!move.moving || !move.drop(shift, target)) move.cancel();
        }}
        onClick={() => {
          if (wasDragged.current) wasDragged.current = false;
          else onOpen();
        }}
        onKeyDown={onMoveKey}
      >
        <span className="pc-shift__hours pc-num">{hours}</span>
        <span className="pc-shift__who">
          <span className="pc-shift__name">{name}</span>
          {StateIcon ? <StateIcon className={isPending ? "pc-spin" : undefined} size={14} aria-hidden="true" /> : null}
          {info.isCorrected ? <Pencil size={14} aria-hidden="true" /> : null}
          {info.isOffline ? <WifiOff size={14} aria-hidden="true" /> : null}
        </span>
        {info.state === "missing" ? <span className="pc-shift__flag">{t("schedule.state.missing")}</span> : null}
      </motion.button>
      {failure ? (
        <p className="pc-shift__error" id={`shift-error-${shift.id}`} role="status">
          {failure}
        </p>
      ) : null}
    </div>
  );
}
