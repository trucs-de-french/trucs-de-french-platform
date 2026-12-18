"use client";

import Link from "next/link";
import { ArrowLeft, Eye, Trash2 } from "lucide-react";
import { useStudentPreview } from "@/lib/use-student-preview";
import { Z_ACTION_BAR } from "@/lib/z-layers";
import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import { deleteTest, toggleTestPublish } from "@/app/admin/tests/actions";
import { SAVE_PILL_CLASS } from "../../save-pill-style";

// Той самий .task-sticky-bar шелл, що вже CourseStickyActions, ПЛЮС DELF-
// модифікатор (.task-sticky-bar--delf/.task-sticky-pill--delf*, globals.css)
// — задача-фікс "bar not stuck, buttons don't fit" (той самий принцип, що
// сторінка курсу): базовий .task-sticky-bar/.task-sticky-outline-pill
// (сцена/задача/блок) лишається БЕЗ ЗМІН, тут лише додатковий модифікатор.
//
// Задача "remove Зберегти" (скасовує 19b8be9) — усе на цій сторінці
// (порядок рядків/задач/блоків через TestSectionDragList, публікація
// тесту) зберігається МИТТЄВО власними server actions, окремої кнопки
// збереження тут не потрібно; "Переглянути як студент" знову ПЕРВИННА
// пілюля (SAVE_PILL_CLASS).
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
  kind: "test" | "examen_blanc" | "trial";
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
    <div className={`task-sticky-bar task-sticky-bar--delf ${Z_ACTION_BAR}`}>
      {/* Задача "wider DELF constructor" — та сама внутрішня lg-колонка
          (1120px + 32px padding, mx-auto), що й CourseStickyActions/сам
          контент сторінки тесту вище: бар лишається на всю ширину панелі,
          лише пілюлі вирівнюються з краями колонки на lg+. */}
      <div className="flex w-full items-center gap-[10px] lg:mx-auto lg:max-w-[1120px] lg:px-8">
      <Link
        href={`/admin/courses/${productId}#tasks`}
        className="task-sticky-pill--delf task-sticky-pill--delf-outline"
        aria-label="До курсу"
        title="До курсу"
      >
        <ArrowLeft size={17} strokeWidth={2.4} aria-hidden="true" />
        До курсу
      </Link>
      <button
        type="button"
        onClick={handlePreviewClick}
        disabled={previewPending}
        className={`${SAVE_PILL_CLASS} task-sticky-pill--delf`}
        aria-label="Переглянути як студент"
        title="Переглянути як студент"
      >
        <Eye size={17} strokeWidth={2.4} aria-hidden="true" />
        Переглянути як студент
      </button>
      <form className="task-sticky-pill--delf" action={toggleTestPublish.bind(null, productId, testNumber, !isPublished, kind)}>
        <SubmitButton pendingChildren="..." className="task-sticky-pill--delf-outline w-full">
          {isPublished ? "Зняти з публікації" : "Опублікувати"}
        </SubmitButton>
      </form>
      <ConfirmForm
        className="task-sticky-pill--delf"
        action={deleteTest.bind(null, productId, testNumber, kind)}
        message={`${title} і всі його задачі (${itemCount}) буде видалено назавжди. Це незворотно. Ви впевнені?`}
      >
        <SubmitButton
          pendingChildren="..."
          aria-label="Видалити тест"
          title="Видалити тест"
          className="task-sticky-pill--delf-outline task-sticky-pill--delf-danger w-full"
        >
          <Trash2 size={17} strokeWidth={2.4} aria-hidden="true" />
          Видалити тест
        </SubmitButton>
      </ConfirmForm>
      </div>
    </div>
  );
}
