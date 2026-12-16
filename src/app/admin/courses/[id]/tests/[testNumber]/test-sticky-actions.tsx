"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Eye, Save, Trash2 } from "lucide-react";
import { useStudentPreview } from "@/lib/use-student-preview";
import { Z_ACTION_BAR } from "@/lib/z-layers";
import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import { deleteTest, toggleTestPublish } from "@/app/admin/tests/actions";
import { SAVE_PILL_CLASS } from "../../save-pill-style";

// Задача "add Зберегти to the sticky bar" — усе на цій сторінці (порядок
// рядків/задач/блоків через TestSectionDragList, публікація тесту) уже
// зберігається МИТТЄВО власними server actions (reorderTestRows/
// attachTaskInline/deleteTask/deleteTaskGroup/toggleTestPublish) — жодного
// чернеткового стану немає, нічого реально "зберігати" тут окремо. Кнопка
// лише: чекає (короткий штучний таймаут — router.refresh() не дає власного
// completion-проміса) -> router.refresh() (свіжі дані сервера) -> показує
// "Збережено" із галочкою ~3с, той самий принцип напису, що
// SceneStickyActions/TaskGroupStickyActions ("Зберегти все"/"Зберегти"),
// лише без форми для сабміту.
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
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  // examens blancs — студентської сторінки самого тесту ще немає
  // (симуляція не побудована, той самий принцип, що resolveStudentTaskPath/
  // studentHref в інших адмінських сторінках DELF) — перегляд веде на
  // заблоковану вкладку "Examens blancs" курсу, не напряму на тест.
  const studentHref =
    kind === "examen_blanc" ? `/courses/${productId}?tab=examens_blancs` : `/courses/${productId}/tests/${testNumber}`;
  const { pending: previewPending, handleClick: handlePreviewClick } = useStudentPreview(productId, studentHref);

  function handleSave() {
    setSaving(true);
    setShowSaved(false);
    router.refresh();
    setTimeout(() => {
      setSaving(false);
      setShowSaved(true);
      setTimeout(() => setShowSaved(false), 3000);
    }, 400);
  }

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
      <button type="button" onClick={handleSave} disabled={saving} className={SAVE_PILL_CLASS}>
        <Save size={18} strokeWidth={2.4} aria-hidden="true" />
        {saving ? "Зберігаю..." : showSaved ? "Збережено ✓" : "Зберегти"}
      </button>
      <button
        type="button"
        onClick={handlePreviewClick}
        disabled={previewPending}
        className="task-sticky-outline-pill"
        aria-label="Переглянути як студент"
        title="Переглянути як студент"
      >
        <Eye size={17} strokeWidth={2.4} aria-hidden="true" />
        <span className="task-sticky-pill-label">Переглянути як студент</span>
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
