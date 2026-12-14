"use client";

import { useState, type DragEvent } from "react";
import Link from "next/link";
import { GripVertical, Copy, Trash2, Play, Plus } from "lucide-react";
import { createScene, deleteScene, duplicateScene, reorderScenes } from "@/app/admin/scenes/actions";
import { SubmitButton } from "@/components/submit-button";
import { arrayMove, computeInsertIndex, resolveDropSide, type DropSide } from "@/lib/sortable-list";
import { coverObjectPosition } from "@/lib/cover-focus";

type Scene = {
  id: string;
  title: string;
  thumbnail_url?: string | null;
  thumbnail_focus_x?: number | null;
  thumbnail_focus_y?: number | null;
};

const ACTION_PILL_OPEN =
  "flex h-[38px] flex-1 items-center justify-center rounded-full border border-[#C9C7F0] bg-[#EEEDFB] text-[14px] font-bold text-[#2E2A9A]";
const ACTION_ICON_BTN_BASE = "flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[12px] border";

// Той самий click-нейтральний drag-патерн, що й TaskDragList/LinkDragList:
// ручка (grip, оверлей на мініатюрі) — джерело drag, уся плитка — ціль
// drop. Insert-семантика (не swap) — відпущена сцена стає рівно на місце,
// куди її кинули, решта зсувається (src/lib/sortable-list.ts). Вісь
// resolveDropSide лишається "vertical" (верх/низ плитки) навіть у сітці —
// задача не просить 2D-усвідомлене перетягування, лише рестайлінг під
// плитки з тим самим порядком-масивом.
//
// useState(initialScenes) бере пропс лише як початкове значення — той самий
// компроміс, що в TaskDragList.
export function SceneDragList({
  productId,
  initialScenes,
}: {
  productId: string;
  initialScenes: Scene[];
}) {
  const [scenes, setScenes] = useState(initialScenes);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; side: DropSide } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function move(fromId: string, overId: string, side: DropSide) {
    const fromIndex = scenes.findIndex((s) => s.id === fromId);
    const overIndex = scenes.findIndex((s) => s.id === overId);
    if (fromIndex === -1 || overIndex === -1) return;
    const toIndex = computeInsertIndex(fromIndex, overIndex, side);
    if (toIndex === fromIndex) return;

    const prev = scenes;
    const next = arrayMove(scenes, fromIndex, toIndex);
    setScenes(next);
    setError(null);

    const result = await reorderScenes(
      productId,
      next.map((s) => s.id)
    );
    if (!result.ok) {
      setScenes(prev);
      setError(result.error ?? "Не вдалося зберегти новий порядок");
    }
  }

  return (
    <div>
      {error && (
        <p className="mb-2 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-[14px] @[640px]:grid-cols-2">
        {scenes.map((scene, index) => {
          const isDragging = draggingId === scene.id;
          return (
            <div
              key={scene.id}
              onDragOver={(e: DragEvent) => {
                e.preventDefault();
                if (draggingId === null) return;
                const side = resolveDropSide(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), "vertical");
                setDropTarget({ id: scene.id, side });
              }}
              onDragLeave={() => setDropTarget((p) => (p?.id === scene.id ? null : p))}
              onDragEnd={() => {
                setDraggingId(null);
                setDropTarget(null);
              }}
              onDrop={(e: DragEvent) => {
                e.preventDefault();
                const fromId = e.dataTransfer.getData("text/plain");
                if (fromId && dropTarget) void move(fromId, dropTarget.id, dropTarget.side);
                setDropTarget(null);
              }}
              className={`relative flex flex-col overflow-hidden rounded-[22px] border-[1.5px] bg-white shadow-[0_2px_8px_rgba(120,100,40,0.08)] ${
                isDragging ? "border-[#D9B95E] shadow-[0_8px_20px_rgba(0,0,0,0.15)]" : "border-[#E8D9A6]"
              }`}
            >
              {dropTarget?.id === scene.id && dropTarget.side === "before" && (
                <span className="absolute -top-[8px] left-2 right-2 z-10 h-[3px] rounded-full bg-[#4540C8]" aria-hidden />
              )}

              <div className="relative h-[96px] shrink-0">
                {scene.thumbnail_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- довільний зовнішній/R2 URL
                  <img
                    src={scene.thumbnail_url}
                    alt=""
                    className="h-full w-full object-cover"
                    style={{
                      objectPosition: coverObjectPosition(scene.thumbnail_focus_x, scene.thumbnail_focus_y),
                    }}
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center"
                    style={{ background: "linear-gradient(135deg, #4540C8, #2E2A9A 60%, #D9B95E 130%)" }}
                  >
                    <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-white">
                      <Play size={14} fill="#2A2160" color="#2A2160" aria-hidden="true" />
                    </span>
                  </div>
                )}

                <span
                  className="absolute left-2 top-2 flex h-[28px] w-[28px] items-center justify-center rounded-full text-[14px] font-extrabold text-[#2A2160] shadow-[0_2px_6px_rgba(0,0,0,0.25)]"
                  style={{ background: "#F3D98B" }}
                >
                  {index + 1}
                </span>

                <span
                  draggable
                  onDragStart={(e: DragEvent) => {
                    e.dataTransfer.setData("text/plain", scene.id);
                    setDraggingId(scene.id);
                  }}
                  className="absolute right-2 top-2 flex cursor-grab select-none items-center justify-center text-white active:cursor-grabbing"
                  aria-hidden
                >
                  <GripVertical size={18} />
                </span>
              </div>

              <div className="flex flex-1 flex-col px-[14px] pb-[14px] pt-3">
                <p className="truncate text-[18px] font-extrabold text-[#1A1747]">{scene.title}</p>

                <div className="mt-[10px] flex items-center gap-2">
                  <Link href={`/admin/courses/${productId}/scenes/${scene.id}`} className={ACTION_PILL_OPEN}>
                    Відкрити
                  </Link>
                  <form action={duplicateScene.bind(null, scene.id)}>
                    <SubmitButton
                      pendingChildren="…"
                      aria-label="Копіювати сцену"
                      title="Копіювати"
                      className={`${ACTION_ICON_BTN_BASE} border-[#C9C7F0] bg-[#EEEDFB] text-[#2E2A9A]`}
                    >
                      <Copy size={18} />
                    </SubmitButton>
                  </form>
                  <form action={deleteScene.bind(null, scene.id)}>
                    <SubmitButton
                      pendingChildren="…"
                      aria-label="Видалити сцену"
                      title="Видалити"
                      className={`${ACTION_ICON_BTN_BASE} border-[#F0C4BC] bg-[#FCECE9] text-[#8F2A1F]`}
                    >
                      <Trash2 size={18} />
                    </SubmitButton>
                  </form>
                </div>
              </div>

              {dropTarget?.id === scene.id && dropTarget.side === "after" && (
                <span className="absolute -bottom-[8px] left-2 right-2 z-10 h-[3px] rounded-full bg-[#4540C8]" aria-hidden />
              )}
            </div>
          );
        })}

        <form action={createScene.bind(null, productId)}>
          <SubmitButton
            pendingChildren="Створюю..."
            className="flex min-h-[190px] w-full flex-col items-center justify-center gap-2 rounded-[22px] border-2 border-dashed border-[#D9B95E] bg-[rgba(251,243,217,0.5)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#4540C8]"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E8CC7A]">
              <Plus size={20} strokeWidth={3} color="#2A2160" aria-hidden="true" />
            </span>
            <span className="text-[16px] font-extrabold text-[#8A6A1C]">Нова сцена</span>
          </SubmitButton>
        </form>
      </div>
    </div>
  );
}
