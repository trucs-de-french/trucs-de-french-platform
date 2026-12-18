"use client";

import { useState, type DragEvent } from "react";
import Link from "next/link";
import { GripVertical, Copy, Trash2, ChevronUp, ChevronDown, ChevronRight, AlertTriangle } from "lucide-react";
import { deleteTask, reorderTestRows } from "@/app/admin/tasks/actions";
import { deleteTaskGroup, attachTaskInline } from "@/app/admin/task-groups/actions";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmForm } from "@/components/confirm-form";
import {
  TASK_TYPE_COLORS,
  TASK_GROUP_CONTENT_COLORS,
  TASK_GROUP_CONTENT_ICON,
} from "@/lib/exercises/task-type-meta";
import { TaskTypeIconBadge } from "@/lib/exercises/task-type-icon-badge";
import { pluralizePoints } from "@/lib/pluralize-points";
import { formatScore } from "@/lib/exercises/format-points";
import { arrayMove, computeInsertIndex, resolveDropSide, type DropSide } from "@/lib/sortable-list";
import { validateTaskConfig } from "@/lib/exercises/task-validation";
import { htmlToPlainText } from "@/lib/html-text";
import {
  ICON_BTN_CLASS,
  ICON_BTN_DANGER_CLASS,
  MOVE_CAPSULE_CLASS,
  MOVE_HALF_CLASS,
  MOVE_DIVIDER_CLASS,
} from "../../icon-button-style";

type TaskRow = { id: string; type: string; title: string; config: Record<string, unknown> | null };
type GroupRow = { id: string; title: string | null; content_type: string; maxPoints: number };
type Row = ({ kind: "task" } & TaskRow) | ({ kind: "group" } & GroupRow);

// Той самий попередження-бейдж, що task-drag-list.tsx (сцена) і
// group-member-drag-list.tsx (блок) — task-validation.ts, нічого не блокує.
function IncompleteBadge({ type, config }: { type: string; config: Record<string, unknown> | null }) {
  // Лише "error" — hint-и (порожня інструкція, рекомендована кількість
  // слів) не мають показувати ⚠ у списку, лише справжню незаповненість.
  const errors = validateTaskConfig(type, config ?? {}).filter((p) => p.severity === "error");
  if (errors.length === 0) return null;
  return (
    <span title={`Не заповнено: ${errors.map((p) => p.message).join("; ")}`}>
      <AlertTriangle size={14} className="shrink-0 text-amber-500" />
    </span>
  );
}

function stripeClassFor(type: string): string {
  return TASK_TYPE_COLORS[type]?.stripe ?? "";
}

function badgeClassFor(type: string): string {
  return TASK_TYPE_COLORS[type]?.badge ?? "text-neutral-500 dark:text-neutral-400";
}

function shadowClassFor(type: string): string {
  return TASK_TYPE_COLORS[type]?.shadow ?? "";
}

const PREVIEW_FIELDS = ["instructions", "question", "template", "content", "prompt"] as const;
const PREVIEW_MAX_LENGTH = 150;

// instructions/question/template/content/prompt можуть містити HTML
// (TipTap, InstructionsRichTextField) — тут лише короткий ПЛЕЙН-текстовий
// підпис рядка, не редактор, тож htmlToPlainText (html-text.ts), а не сирий
// рядок: інакше в прев'ю потрапляють теги як текст (напр. `<p><strong>…`).
function getTaskPreview(config: Record<string, unknown> | null): string | null {
  if (!config) return null;
  for (const field of PREVIEW_FIELDS) {
    const value = config[field];
    if (typeof value === "string") {
      const plain = htmlToPlainText(value);
      if (plain) {
        return plain.length > PREVIEW_MAX_LENGTH
          ? `${plain.slice(0, PREVIEW_MAX_LENGTH)}…`
          : plain;
      }
    }
  }
  return null;
}

// Дублікат task-drag-list.tsx (сторінка сцени), не узагальнення — та сама
// причина, що reorderTestRows поряд з reorderSceneRows: секція DELF-тесту
// й сцена ідентифікуються геть по-різному (пара секція+номер проти одного
// id), і ці два контексти еволюціонують незалежно. Один список на СЕКЦІЮ
// (CO/CE/PE/PO) — кожна секція власна незалежна послідовність order_index
// (task-order.ts), тож сторінка тесту монтує чотири окремі екземпляри
// цього компонента, не один спільний на весь тест.
export function TestSectionDragList({
  productId,
  delfSection,
  testNumber,
  delfKind = "test",
  initialRows,
}: {
  productId: string;
  delfSection: string;
  testNumber: number;
  delfKind?: "test" | "examen_blanc" | "trial";
  initialRows: Row[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; side: DropSide } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const draggingRow = rows.find((r) => r.id === draggingId) ?? null;

  function toggleExpanded(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function moveByIndex(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex || fromIndex === -1 || toIndex === -1) return;

    const prev = rows;
    const next = arrayMove(rows, fromIndex, toIndex);
    setRows(next);
    setError(null);

    const result = await reorderTestRows(
      delfSection,
      testNumber,
      next.map((r) => ({ id: r.id, kind: r.kind === "task" ? ("task" as const) : ("task_group" as const) })),
      delfKind
    );
    if (!result.ok) {
      setRows(prev);
      setError(result.error ?? "Не вдалося зберегти новий порядок");
    }
  }

  async function move(fromId: string, overId: string, side: DropSide) {
    const fromIndex = rows.findIndex((r) => r.id === fromId);
    const overIndex = rows.findIndex((r) => r.id === overId);
    if (fromIndex === -1 || overIndex === -1) return;
    await moveByIndex(fromIndex, computeInsertIndex(fromIndex, overIndex, side));
  }

  async function attach(taskId: string, taskGroupId: string) {
    setError(null);
    const result = await attachTaskInline(taskId, taskGroupId);
    if (result.ok) {
      setRows((prev) => prev.filter((r) => r.id !== taskId));
    } else {
      setError(result.error ?? "Не вдалося прикріпити задачу до блоку");
    }
  }

  return (
    <div>
      {error && (
        <p className="mb-2 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {rows.map((row, i) => {
          const willAttach = row.kind === "group" && draggingRow?.kind === "task";

          const dragProps = {
            onDragOver: (e: DragEvent) => {
              e.preventDefault();
              if (draggingId === null) return;
              if (!willAttach) {
                const side = resolveDropSide(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect(), "vertical");
                setDropTarget({ id: row.id, side });
              }
            },
            onDragEnter: (e: DragEvent) => {
              e.preventDefault();
              setDragOver(row.id);
            },
            onDragLeave: () => {
              setDragOver((p) => (p === row.id ? null : p));
              setDropTarget((p) => (p?.id === row.id ? null : p));
            },
            onDrop: (e: DragEvent) => {
              e.preventDefault();
              setDragOver(null);
              const fromId = e.dataTransfer.getData("text/plain");
              setDraggingId(null);
              if (!fromId || fromId === row.id) return;
              const fromRow = rows.find((r) => r.id === fromId);
              if (fromRow?.kind === "task" && row.kind === "group") {
                void attach(fromId, row.id);
              } else if (dropTarget) {
                void move(fromId, dropTarget.id, dropTarget.side);
              }
              setDropTarget(null);
            },
          };
          const handle = (
            <span
              draggable
              onDragStart={(e: DragEvent) => {
                setDraggingId(row.id);
                e.dataTransfer.setData("text/plain", row.id);
              }}
              onDragEnd={() => {
                setDraggingId(null);
                setDragOver(null);
                setDropTarget(null);
              }}
              className="cursor-grab select-none text-neutral-400 active:cursor-grabbing dark:text-neutral-500"
              aria-hidden
            >
              <GripVertical size={16} />
            </span>
          );

          if (row.kind === "group") {
            const ContentIcon = TASK_GROUP_CONTENT_ICON[row.content_type];
            return (
              <li key={row.id} className="relative">
              {dropTarget?.id === row.id && dropTarget.side === "before" && (
                <span className="absolute -top-[5px] left-0 right-0 h-0.5 rounded-full bg-brand" aria-hidden />
              )}
              <div
                {...dragProps}
                className={`flex flex-col rounded-md border border-t-4 bg-white p-3 shadow-sm transition-colors dark:bg-neutral-800 ${
                  dragOver === row.id && willAttach
                    ? "border-emerald-400 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950/30"
                    : `border-gray-200 dark:border-neutral-700 ${
                        TASK_GROUP_CONTENT_COLORS[row.content_type]?.border ?? ""
                      }`
                }`}
              >
                {dragOver === row.id && willAttach && (
                  <p className="mb-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    Відпустіть, щоб прикріпити задачу до цього блоку
                  </p>
                )}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {handle}
                    {ContentIcon && (
                      <ContentIcon
                        size={14}
                        className={`shrink-0 ${
                          TASK_GROUP_CONTENT_COLORS[row.content_type]?.iconColor ?? "text-neutral-400 dark:text-neutral-500"
                        }`}
                        aria-hidden
                      />
                    )}
                    <div>
                      <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs uppercase text-neutral-500 dark:text-neutral-400">
                        Блок · {row.content_type}
                        {row.maxPoints > 0 && ` · ${formatScore(row.maxPoints)} ${pluralizePoints(row.maxPoints)}`}
                      </span>
                      <Link
                        href={`/admin/courses/${productId}/task-groups/${row.id}`}
                        className="block text-base font-semibold hover:underline"
                      >
                        {row.title || "Без назви"}
                      </Link>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className={MOVE_CAPSULE_CLASS}>
                      <button
                        type="button"
                        onClick={() => void moveByIndex(i, i - 1)}
                        disabled={i === 0}
                        aria-label="Перемістити вище"
                        title="Перемістити вище"
                        className={MOVE_HALF_CLASS}
                      >
                        <ChevronUp size={15} strokeWidth={2.2} />
                      </button>
                      <span className={MOVE_DIVIDER_CLASS} aria-hidden="true" />
                      <button
                        type="button"
                        onClick={() => void moveByIndex(i, i + 1)}
                        disabled={i === rows.length - 1}
                        aria-label="Перемістити нижче"
                        title="Перемістити нижче"
                        className={MOVE_HALF_CLASS}
                      >
                        <ChevronDown size={15} strokeWidth={2.2} />
                      </button>
                    </span>
                    <ConfirmForm
                      action={deleteTaskGroup.bind(null, row.id)}
                      message={`Блок «${row.title || "Без назви"}» буде видалено. Задачі всередині НЕ видаляться — повернуться в контекст тесту. Продовжити?`}
                    >
                      <SubmitButton
                        pendingChildren="…"
                        aria-label="Видалити блок"
                        title="Видалити"
                        className={ICON_BTN_DANGER_CLASS}
                      >
                        <Trash2 size={16} strokeWidth={2.2} />
                      </SubmitButton>
                    </ConfirmForm>
                  </div>
                </div>
              </div>
              {dropTarget?.id === row.id && dropTarget.side === "after" && (
                <span className="absolute -bottom-[5px] left-0 right-0 h-0.5 rounded-full bg-brand" aria-hidden />
              )}
              </li>
            );
          }

          const preview = getTaskPreview(row.config);
          const isExpanded = expanded.has(row.id);
          return (
            <li key={row.id} className="relative">
            {dropTarget?.id === row.id && dropTarget.side === "before" && (
              <span className="absolute -top-[5px] left-0 right-0 h-0.5 rounded-full bg-brand" aria-hidden />
            )}
            <div
              {...dragProps}
              className={`flex flex-col rounded-md border p-3 ${stripeClassFor(
                row.type
              )} border-gray-200 bg-white shadow-sm ${shadowClassFor(row.type)} dark:border-neutral-700 dark:bg-neutral-800`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {handle}
                  {preview && (
                    <button
                      type="button"
                      onClick={() => toggleExpanded(row.id)}
                      aria-expanded={isExpanded}
                      aria-label={isExpanded ? "Згорнути прев'ю" : "Розгорнути прев'ю"}
                      title={isExpanded ? "Згорнути прев'ю" : "Розгорнути прев'ю"}
                      className="flex shrink-0 items-center justify-center text-neutral-400 hover:text-neutral-600 dark:text-neutral-500 dark:hover:text-neutral-300"
                    >
                      {isExpanded ? <ChevronDown size={16} strokeWidth={2.2} /> : <ChevronRight size={16} strokeWidth={2.2} />}
                    </button>
                  )}
                  <TaskTypeIconBadge type={row.type} />
                  <div>
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs uppercase ${badgeClassFor(
                        row.type
                      )}`}
                    >
                      {row.type}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Link
                        href={`/admin/courses/${productId}/tasks/${row.id}?delfTestNumber=${testNumber}`}
                        className="block text-base font-semibold hover:underline"
                      >
                        {row.title}
                      </Link>
                      <IncompleteBadge type={row.type} config={row.config} />
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <span className={MOVE_CAPSULE_CLASS}>
                    <button
                      type="button"
                      onClick={() => void moveByIndex(i, i - 1)}
                      disabled={i === 0}
                      aria-label="Перемістити вище"
                      title="Перемістити вище"
                      className={MOVE_HALF_CLASS}
                    >
                      <ChevronUp size={15} strokeWidth={2.2} />
                    </button>
                    <span className={MOVE_DIVIDER_CLASS} aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => void moveByIndex(i, i + 1)}
                      disabled={i === rows.length - 1}
                      aria-label="Перемістити нижче"
                      title="Перемістити нижче"
                      className={MOVE_HALF_CLASS}
                    >
                      <ChevronDown size={15} strokeWidth={2.2} />
                    </button>
                  </span>
                  <Link
                    href={`/admin/courses/${productId}/tasks/${row.id}/copy`}
                    aria-label="Копіювати задачу"
                    title="Копіювати"
                    className={ICON_BTN_CLASS}
                  >
                    <Copy size={16} strokeWidth={2.2} />
                  </Link>
                  <ConfirmForm
                    action={deleteTask.bind(null, row.id)}
                    message={`Задачу «${row.title}» буде видалено назавжди. Це незворотно. Ви впевнені?`}
                  >
                    <SubmitButton
                      pendingChildren="…"
                      aria-label="Видалити задачу"
                      title="Видалити"
                      className={ICON_BTN_DANGER_CLASS}
                    >
                      <Trash2 size={16} strokeWidth={2.2} />
                    </SubmitButton>
                  </ConfirmForm>
                </div>
              </div>
              {isExpanded && preview && (
                <p className="mt-2 border-t pt-2 text-sm text-neutral-600 dark:text-neutral-400">
                  {preview}
                </p>
              )}
            </div>
            {dropTarget?.id === row.id && dropTarget.side === "after" && (
              <span className="absolute -bottom-[5px] left-0 right-0 h-0.5 rounded-full bg-brand" aria-hidden />
            )}
            </li>
          );
        })}
      </ul>
      {rows.length === 0 && (
        <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">Завдань ще немає.</p>
      )}
    </div>
  );
}
