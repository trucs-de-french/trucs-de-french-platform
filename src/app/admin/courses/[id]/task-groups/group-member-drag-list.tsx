"use client";

import { useState, type DragEvent } from "react";
import Link from "next/link";
import { GripVertical, Copy, Trash2, AlertTriangle, ChevronUp, ChevronDown } from "lucide-react";
import { deleteTask } from "@/app/admin/tasks/actions";
import { detachTask, reorderGroupMembers, copyTaskInGroup } from "@/app/admin/task-groups/actions";
import { SubmitButton } from "@/components/submit-button";
import { BUTTON_SECONDARY_SM } from "@/lib/button-styles";
import { HINT_TEXT } from "@/lib/typography-styles";
import { TASK_TYPE_ICON } from "@/lib/exercises/task-type-meta";
import { arrayMove, computeInsertIndex, resolveDropSide, type DropSide } from "@/lib/sortable-list";
import { useNewTaskHighlight } from "@/lib/use-new-task-highlight";
import { validateTaskConfig } from "@/lib/exercises/task-validation";
import {
  TASK_ROW_CARD_CLASS,
  TASK_ROW_TYPE_TILE_CLASS,
  TASK_ROW_TYPE_PILL_CLASS,
  TASK_ROW_TYPE_PILL_WRAP_CLASS,
  TASK_ROW_TITLE_CLASS,
  TASK_ROW_MOVE_CAPSULE_CLASS,
  TASK_ROW_MOVE_HALF_CLASS,
  TASK_ROW_MOVE_DIVIDER_CLASS,
  TASK_ROW_ICON_BTN_CLASS,
  TASK_ROW_DELETE_BTN_CLASS,
  TASK_ROW_WARNING_ICON_COLOR,
  taskRowTypeMeta,
  REMOVE_FROM_BLOCK_PILL_CLASS,
} from "../scenes/[sceneId]/scene-edit-styles";

type MemberRow = { id: string; type: string; title: string; config?: Record<string, unknown> | null };

// Той самий попередження-бейдж, що task-drag-list.tsx (сцена) і
// test-section-drag-list.tsx (DELF) — task-validation.ts, нічого не блокує.
// variant="card" малює іконку кольором TASK_ROW_WARNING_ICON_COLOR (та сама
// картка, що блок "Завдання"); variant="default" лишається text-amber-500,
// як і було.
function IncompleteBadge({
  type,
  config,
  variant,
}: {
  type: string;
  config?: Record<string, unknown> | null;
  variant: "default" | "card";
}) {
  // Лише "error" — hint-и (порожня інструкція, рекомендована кількість
  // слів) не мають показувати ⚠ у списку, лише справжню незаповненість.
  const errors = validateTaskConfig(type, config ?? {}).filter((p) => p.severity === "error");
  if (errors.length === 0) return null;
  return (
    <span title={`Не заповнено: ${errors.map((p) => p.message).join("; ")}`}>
      <AlertTriangle
        size={14}
        className={`shrink-0 ${variant === "default" ? "text-amber-500" : ""}`}
        style={variant === "card" ? { color: TASK_ROW_WARNING_ICON_COLOR } : undefined}
        aria-hidden="true"
      />
    </span>
  );
}

// Той самий native HTML5 drag-патерн, що TaskDragList на сторінці сцени
// (ручка GripVertical — джерело drag, увесь <li> — ціль drop), але простіше:
// усередині блоку лише задачі (блоки не вкладаються одне в одне), тож без
// розгалуження по kind і без "attach"-гілки. Insert-семантика для drag (не
// swap) — src/lib/sortable-list.ts; для ↑/↓ (сусідній обмін) arrayMove на
// сусідніх індексах дає той самий результат, що й swap, тож окремої функції
// не потрібно. Стрілки одразу спроєктовані як клієнтські (у вже відомому
// відсортованому масиві), а НЕ через <form action={moveTask...}> — та сама
// причина, що вже привела до full-page refresh на сторінці сцени: форма+
// redirect на фоні клієнтського drag-списку відчувається як регресія, тож
// тут одразу робимо правильно.
//
// Задача "Video content block body" — variant: "default" (не передано) —
// РІВНО той самий рендер, що й раніше (жоден спільний викликач окрім
// сторінки сцени video/embed-блоку не змінюється); "card" — та сама картка,
// що блок "Завдання" (TASK_ROW_* стилі/TASK_TYPE_ICON/taskRowTypeMeta),
// лише без прев'ю-розгортання (тут немає getTaskPreview — не просили) і без
// кнопки "Скинути мій прогрес" (яка і в default-варіанті тут не було).
export function GroupMemberDragList({
  groupId,
  productId,
  initialMembers,
  sceneId,
  delfTestNumber,
  newTaskIds = [],
  variant = "default",
}: {
  groupId: string;
  productId: string;
  initialMembers: MemberRow[];
  // Резолвлений батьківський контекст блоку (сцена/DELF-тест) — лише для
  // підсвітки активної сцени/тесту в CourseSwitcherSidebar (query-параметр
  // на посиланні задачі, той самий принцип, що task-drag-list.tsx/
  // test-section-drag-list.tsx). Обидва опційні й взаємовиключні — блок
  // може належати матеріалу, де підсвічувати нічого.
  sceneId?: string | null;
  delfTestNumber?: number | null;
  // Щойно створені (bulk-from-vocab у цей блок) — підсвічуються рамкою
  // кольору brand на ~3с (useNewTaskHighlight).
  newTaskIds?: string[];
  variant?: "default" | "card";
}) {
  const [members, setMembers] = useState(initialMembers);
  const highlightedIds = useNewTaskHighlight(newTaskIds);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; side: DropSide } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function moveByIndex(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || toIndex >= members.length) return;

    const prev = members;
    const next = arrayMove(members, fromIndex, toIndex);
    setMembers(next);
    setError(null);

    const result = await reorderGroupMembers(
      groupId,
      next.map((m) => m.id)
    );
    if (!result.ok) {
      setMembers(prev);
      setError(result.error ?? "Не вдалося зберегти новий порядок");
    }
  }

  async function move(fromId: string, overId: string, side: DropSide) {
    const fromIndex = members.findIndex((m) => m.id === fromId);
    const overIndex = members.findIndex((m) => m.id === overId);
    if (fromIndex === -1 || overIndex === -1) return;
    await moveByIndex(fromIndex, computeInsertIndex(fromIndex, overIndex, side));
  }

  // Копія одразу в цьому самому блоці, без пікера — вставляємо в локальний
  // список ПІСЛЯ оригіналу і одразу перезаписуємо order_index через уже
  // наявний reorderGroupMembers (той самий трюк, що moveByIndex), щоб
  // позиція реально збереглась, а не лишилась там, де RPC поставив
  // order_index (max+1 у блоці — кінець списку). На відміну від moveByIndex —
  // якщо reorderGroupMembers тут впаде, members НЕ відкочуємо: копія вже
  // реально створена в БД, приховати її локально було б оманливо (пропала
  // б із виду, хоча існує), лише повідомляємо про проблему з порядком.
  async function copy(taskId: string) {
    setError(null);
    const result = await copyTaskInGroup(taskId, groupId);
    if (!result.ok || !result.task) {
      setError(result.error ?? "Не вдалося скопіювати задачу");
      return;
    }

    const index = members.findIndex((m) => m.id === taskId);
    const next = [...members];
    next.splice(index + 1, 0, result.task);
    setMembers(next);

    const reorderResult = await reorderGroupMembers(
      groupId,
      next.map((m) => m.id)
    );
    if (!reorderResult.ok) {
      setError(reorderResult.error ?? "Задачу скопійовано, але не вдалося зберегти порядок");
    }
  }

  // Query-параметр лише для підсвітки в CourseSwitcherSidebar — той самий
  // принцип, що task-drag-list.tsx/test-section-drag-list.tsx.
  function taskHref(taskId: string) {
    const base = `/admin/courses/${productId}/tasks/${taskId}`;
    if (sceneId) return `${base}?sceneId=${sceneId}`;
    if (delfTestNumber) return `${base}?delfTestNumber=${delfTestNumber}`;
    return base;
  }

  return (
    <div>
      {error && (
        <p className="mb-2 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}

      <ul className={variant === "card" ? "flex flex-col gap-[10px]" : "flex flex-col gap-2"}>
        {members.map((task, i) => {
          const typeMeta = variant === "card" ? taskRowTypeMeta(task.type) : null;
          const TypeIcon = variant === "card" ? TASK_TYPE_ICON[task.type] : null;
          return (
          <li key={task.id} className="relative">
            {dropTarget?.id === task.id && dropTarget.side === "before" && (
              <span className="absolute -top-[5px] left-0 right-0 h-0.5 rounded-full bg-brand" aria-hidden />
            )}
            <div
              onDragOver={(e: DragEvent) => {
                e.preventDefault();
                if (draggingId === null) return;
                const side = resolveDropSide(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), "vertical");
                setDropTarget({ id: task.id, side });
              }}
              onDragLeave={() => setDropTarget((p) => (p?.id === task.id ? null : p))}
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
              className={
                variant === "card"
                  ? `${TASK_ROW_CARD_CLASS} ${highlightedIds.has(task.id) ? "ring-2 ring-brand" : ""}`
                  : `flex items-center justify-between rounded-md border border-gray-100 bg-white p-3 transition-shadow dark:border-neutral-700 dark:bg-neutral-800 ${
                      highlightedIds.has(task.id) ? "ring-2 ring-brand" : ""
                    }`
              }
              style={variant === "card" && typeMeta ? { borderLeft: `5px solid ${typeMeta.stripe}` } : undefined}
            >
            {variant === "card" && typeMeta ? (
              <div className="task-row-header">
                <div className="task-row-main">
                  <span
                    draggable
                    onDragStart={(e: DragEvent) => {
                      e.dataTransfer.setData("text/plain", task.id);
                      setDraggingId(task.id);
                    }}
                    className="shrink-0 cursor-grab select-none text-[#B9B6DD] active:cursor-grabbing"
                    aria-hidden
                  >
                    <GripVertical size={16} />
                  </span>
                  <span className={TASK_ROW_TYPE_TILE_CLASS} style={{ background: typeMeta.tint }}>
                    {TypeIcon && <TypeIcon size={17} style={{ color: typeMeta.text }} aria-hidden="true" />}
                  </span>
                  <span className={TASK_ROW_TYPE_PILL_WRAP_CLASS}>
                    <span
                      className={TASK_ROW_TYPE_PILL_CLASS}
                      style={{ background: typeMeta.tint, color: typeMeta.text }}
                      title={task.type}
                    >
                      {typeMeta.label}
                    </span>
                  </span>
                  <Link href={taskHref(task.id)} className={`${TASK_ROW_TITLE_CLASS} hover:underline`}>
                    {task.title}
                  </Link>
                  <IncompleteBadge type={task.type} config={task.config} variant="card" />
                </div>
                <div className="task-row-actions">
                  <span className={TASK_ROW_MOVE_CAPSULE_CLASS}>
                    <button
                      type="button"
                      onClick={() => void moveByIndex(i, i - 1)}
                      disabled={i === 0}
                      aria-label="Перемістити вище"
                      title="Перемістити вище"
                      className={TASK_ROW_MOVE_HALF_CLASS}
                    >
                      <ChevronUp size={15} />
                    </button>
                    <span className={TASK_ROW_MOVE_DIVIDER_CLASS} aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => void moveByIndex(i, i + 1)}
                      disabled={i === members.length - 1}
                      aria-label="Перемістити нижче"
                      title="Перемістити нижче"
                      className={TASK_ROW_MOVE_HALF_CLASS}
                    >
                      <ChevronDown size={15} />
                    </button>
                  </span>
                  <button
                    type="button"
                    onClick={() => void copy(task.id)}
                    aria-label="Копіювати задачу"
                    title="Копіювати"
                    className={TASK_ROW_ICON_BTN_CLASS}
                  >
                    <Copy size={15} />
                  </button>
                  <form action={detachTask.bind(null, task.id)}>
                    <SubmitButton
                      pendingChildren="…"
                      title="Прибрати з блоку"
                      className={REMOVE_FROM_BLOCK_PILL_CLASS}
                    >
                      Прибрати з блоку
                    </SubmitButton>
                  </form>
                  <form action={deleteTask.bind(null, task.id)}>
                    <SubmitButton
                      pendingChildren="…"
                      aria-label="Видалити задачу"
                      title="Видалити"
                      className={TASK_ROW_DELETE_BTN_CLASS}
                    >
                      <Trash2 size={15} />
                    </SubmitButton>
                  </form>
                </div>
              </div>
            ) : (
              <>
              <div className="flex items-center gap-2">
                <span
                  draggable
                  onDragStart={(e: DragEvent) => {
                    e.dataTransfer.setData("text/plain", task.id);
                    setDraggingId(task.id);
                  }}
                  className="cursor-grab select-none text-neutral-400 active:cursor-grabbing dark:text-neutral-500"
                  aria-hidden
                >
                  <GripVertical size={16} />
                </span>
                <div>
                  <span className={`uppercase ${HINT_TEXT}`}>
                    {task.type}
                  </span>
                  <span className="flex items-center gap-1">
                    <Link
                      href={taskHref(task.id)}
                      className="block font-medium hover:underline"
                    >
                      {task.title}
                    </Link>
                    <IncompleteBadge type={task.type} config={task.config} variant="default" />
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <span className={TASK_ROW_MOVE_CAPSULE_CLASS}>
                  <button
                    type="button"
                    onClick={() => void moveByIndex(i, i - 1)}
                    disabled={i === 0}
                    aria-label="Перемістити вище"
                    title="Перемістити вище"
                    className={TASK_ROW_MOVE_HALF_CLASS}
                  >
                    <ChevronUp size={15} strokeWidth={2.2} />
                  </button>
                  <span className={TASK_ROW_MOVE_DIVIDER_CLASS} aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => void moveByIndex(i, i + 1)}
                    disabled={i === members.length - 1}
                    aria-label="Перемістити нижче"
                    title="Перемістити нижче"
                    className={TASK_ROW_MOVE_HALF_CLASS}
                  >
                    <ChevronDown size={15} strokeWidth={2.2} />
                  </button>
                </span>
                <button
                  type="button"
                  onClick={() => void copy(task.id)}
                  aria-label="Копіювати задачу"
                  title="Копіювати"
                  className={TASK_ROW_ICON_BTN_CLASS}
                >
                  <Copy size={16} strokeWidth={2.2} />
                </button>
                <form action={detachTask.bind(null, task.id)}>
                  <SubmitButton
                    pendingChildren="..."
                    className={BUTTON_SECONDARY_SM}
                  >
                    Прибрати з блоку
                  </SubmitButton>
                </form>
                <form action={deleteTask.bind(null, task.id)}>
                  <SubmitButton
                    pendingChildren="…"
                    aria-label="Видалити задачу"
                    title="Видалити"
                    className={TASK_ROW_DELETE_BTN_CLASS}
                  >
                    <Trash2 size={16} strokeWidth={2.2} />
                  </SubmitButton>
                </form>
              </div>
              </>
            )}
            </div>
            {dropTarget?.id === task.id && dropTarget.side === "after" && (
              <span className="absolute -bottom-[5px] left-0 right-0 h-0.5 rounded-full bg-brand" aria-hidden />
            )}
          </li>
          );
        })}
      </ul>
      {members.length === 0 && (
        <p className="mt-3 text-sm text-neutral-500 dark:text-neutral-400">
          У блоці ще немає задач.
        </p>
      )}
    </div>
  );
}
