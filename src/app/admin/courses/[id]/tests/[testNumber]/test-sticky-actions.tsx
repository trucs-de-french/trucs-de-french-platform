"use client";

import Link from "next/link";
import { ArrowLeft, Eye, Trash2 } from "lucide-react";
import { useStudentPreview } from "@/lib/use-student-preview";
import { Z_ACTION_BAR } from "@/lib/z-layers";
import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import { deleteTest, toggleTestPublish } from "@/app/admin/tests/actions";
import { SAVE_PILL_CLASS } from "../../save-pill-style";

// Той самий .task-sticky-bar/.task-sticky-outline-pill шелл, що вже
// SceneStickyActions/TaskGroupStickyActions — окремий невеликий клієнтський
// компонент на сторінку (той самий принцип: кожна сторінка має власний
// набір дій, спільні лише CSS-класи/базові примітиви, не один
// параметризований компонент для всіх). "Переглянути як студент" тут —
// ПЕРВИННА дія (SAVE_PILL_CLASS, той самий градієнт, що "Зберегти" деінде)
// — на цій сторінці немає форми "Зберегти все" (задачі/блоки зберігаються
// миттєво власними діями), тому замість неї в ролі головної пілюлі бару.
export function TestStickyActions({
  productId,
  testNumber,
  kind,
  isPublished,
  itemCount,
  title,
}: {
  productId: string;
  testNumber: number;
  kind: "test" | "examen_blanc";
  isPublished: boolean;
  itemCount: number;
  title: string;
}) {
  // examens blancs — студентської сторінки самого тесту ще немає
  // (симуляція не побудована, той самий принцип, що resolveStudentTaskPath/
  // studentHref в інших адмінських сторінках DELF) — перегляд веде на
  // заблоковану вкладку "Examens blancs" курсу, не напряму на тест.
  const studentHref =
    kind === "examen_blanc" ? `/courses/${productId}?tab=examens_blancs` : `/courses/${productId}/tests/${testNumber}`;
  const { pending: previewPending, handleClick: handlePreviewClick } = useStudentPreview(productId, studentHref);

  return (
    <div className={`task-sticky-bar ${Z_ACTION_BAR}`}>
      <Link
        href={`/admin/courses/${productId}#tasks`}
        className="task-sticky-outline-pill"
        aria-label="До курсу"
        title="До курсу"
      >
        <ArrowLeft size={17} strokeWidth={2.4} aria-hidden="true" />
        <span className="task-sticky-pill-label">До курсу</span>
      </Link>
      <button type="button" onClick={handlePreviewClick} disabled={previewPending} className={SAVE_PILL_CLASS}>
        <Eye size={18} strokeWidth={2.4} aria-hidden="true" />
        Переглянути як студент
      </button>
      <form action={toggleTestPublish.bind(null, productId, testNumber, !isPublished, kind)}>
        <SubmitButton pendingChildren="..." className="task-sticky-outline-pill">
          <span className="task-sticky-pill-label">{isPublished ? "Зняти з публікації" : "Опублікувати"}</span>
        </SubmitButton>
      </form>
      <ConfirmForm
        action={deleteTest.bind(null, productId, testNumber, kind)}
        message={`${title} і всі його задачі (${itemCount}) буде видалено назавжди. Це незворотно. Ви впевнені?`}
      >
        <SubmitButton
          pendingChildren="..."
          aria-label="Видалити тест"
          title="Видалити тест"
          className="task-sticky-outline-pill task-sticky-outline-pill--muted-rose"
        >
          <Trash2 size={17} strokeWidth={2.4} aria-hidden="true" />
          <span className="task-sticky-pill-label">Видалити тест</span>
        </SubmitButton>
      </ConfirmForm>
    </div>
  );
}
