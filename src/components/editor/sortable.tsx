"use client";

import { createContext, useContext, useRef, type ReactNode } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";

type ListCtx = { ids: string[]; onReorder: (from: number, to: number) => void };
const ListContext = createContext<ListCtx | null>(null);

/** Vertical sortable list: wires sensors (pointer + touch + keyboard) once. */
export function SortableList({
  ids,
  onReorder,
  children,
}: {
  ids: string[];
  onReorder: (fromIndex: number, toIndex: number) => void;
  children: ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from !== -1 && to !== -1) onReorder(from, to);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ListContext.Provider value={{ ids, onReorder }}>{children}</ListContext.Provider>
      </SortableContext>
    </DndContext>
  );
}

/** A row with a drag handle. Children render next to the handle. */
export function SortableRow({
  id,
  children,
  handleLabel,
  inMargin = false,
}: {
  id: string;
  children: ReactNode;
  handleLabel: string;
  /** Preview only: float the handles in the page margin so they never take width from the laid-out text. */
  inMargin?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });
  const list = useContext(ListContext);
  const index = list ? list.ids.indexOf(id) : -1;
  const upRef = useRef<HTMLButtonElement>(null);
  const downRef = useRef<HTMLButtonElement>(null);
  // Reordering can remount the row's DOM; put focus back so keyboard users keep their place.
  const move = (to: number, keep: "up" | "down") => {
    list?.onReorder(index, to);
    requestAnimationFrame(() => {
      const first = keep === "up" ? upRef.current : downRef.current;
      const other = keep === "up" ? downRef.current : upRef.current;
      (first && !first.disabled ? first : other)?.focus();
    });
  };
  // Non-drag alternative (WCAG 2.5.7): drag and keyboard-drag both fail for tall rows.
  const moveBtn =
    "flex h-6 w-6 items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent pointer-coarse:h-8 pointer-coarse:w-8";

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`group/row ${inMargin ? "relative" : "flex items-start gap-1.5"} ${isDragging ? "z-10 opacity-70" : ""}`}
    >
      <div className={inMargin ? "absolute -left-7 top-0 z-10" : "relative mt-1 shrink-0"}>
        <button
          type="button"
          aria-label={handleLabel}
          className="cursor-grab touch-none rounded-sm p-1 text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        {list && (
          <div className="pointer-events-none absolute left-0 top-full z-20 flex flex-col border bg-background opacity-0 group-focus-within/row:pointer-events-auto group-focus-within/row:opacity-100 group-hover/row:pointer-events-auto group-hover/row:opacity-100">
            <button
              ref={upRef}
              type="button"
              className={moveBtn}
              aria-label={`${handleLabel}: move up`}
              disabled={index <= 0}
              onClick={() => move(index - 1, "up")}
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              ref={downRef}
              type="button"
              className={moveBtn}
              aria-label={`${handleLabel}: move down`}
              disabled={index < 0 || index >= list.ids.length - 1}
              onClick={() => move(index + 1, "down")}
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
      <div className={inMargin ? "" : "min-w-0 flex-1"}>{children}</div>
    </div>
  );
}

/** Move one element of an array; returns a new array. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
