"use client";

import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, CloudUpload, Archive, ArchiveRestore } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { startStudentPreview, togglePublish, toggleArchive } from "../actions";
import { Z_ACTION_BAR } from "@/lib/z-layers";
import { SAVE_PILL_CLASS } from "./save-pill-style";

// Той самий .task-sticky-bar/.task-sticky-outline-pill шелл, що вже
// TestStickyActions (tests/[testNumber]/test-sticky-actions.tsx) —
// задача прямо просить "the same one". DELF-гілка сторінки курсу
// (admin/courses/[id]/page.tsx) монтує це замість колишнього рядка
// пілюль угорі; film лишає той рядок без змін. Дії/підтвердження — ті
// самі server actions, що були нагорі (startStudentPreview/togglePublish/
// toggleArchive), лише перенесені сюди.
export function CourseStickyActions({
  productId,
  isPublished,
  isArchived,
}: {
  productId: string;
  isPublished: boolean;
  isArchived: boolean;
}) {
  return (
    <div className={`task-sticky-bar ${Z_ACTION_BAR}`}>
      <Link
        href="/admin/courses"
        className="task-sticky-outline-pill"
        aria-label="До списку курсів"
        title="До списку курсів"
      >
        <ArrowLeft size={17} strokeWidth={2.4} aria-hidden="true" />
        <span className="task-sticky-pill-label">До списку курсів</span>
      </Link>

      <form action={startStudentPreview.bind(null, productId, undefined)}>
        <SubmitButton pendingChildren="..." className={SAVE_PILL_CLASS}>
          <Eye size={18} strokeWidth={2.4} aria-hidden="true" />
          Переглянути як студент
        </SubmitButton>
      </form>

      <form action={togglePublish.bind(null, productId, !isPublished)}>
        <SubmitButton pendingChildren="..." className="task-sticky-outline-pill">
          {isPublished ? (
            <EyeOff size={17} strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <CloudUpload size={17} strokeWidth={2.4} aria-hidden="true" />
          )}
          <span className="task-sticky-pill-label">{isPublished ? "Зняти з публікації" : "Опублікувати"}</span>
        </SubmitButton>
      </form>

      <form action={toggleArchive.bind(null, productId, !isArchived)}>
        <SubmitButton pendingChildren="..." className="task-sticky-outline-pill">
          {isArchived ? (
            <ArchiveRestore size={17} strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <Archive size={17} strokeWidth={2.4} aria-hidden="true" />
          )}
          <span className="task-sticky-pill-label">{isArchived ? "Відновити" : "Архівувати"}</span>
        </SubmitButton>
      </form>
    </div>
  );
}
