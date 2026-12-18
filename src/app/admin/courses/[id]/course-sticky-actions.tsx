"use client";

import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, CloudUpload, Archive, ArchiveRestore } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { startStudentPreview, togglePublish, toggleArchive } from "../actions";
import { Z_ACTION_BAR } from "@/lib/z-layers";
import { SAVE_PILL_CLASS } from "./save-pill-style";

// Той самий .task-sticky-bar шелл, що вже TestStickyActions, ПЛЮС DELF-
// модифікатор (.task-sticky-bar--delf/.task-sticky-pill--delf*, globals.css)
// — задача-фікс "bar not stuck, buttons don't fit": сцена/задача/блок
// (базовий .task-sticky-bar/.task-sticky-outline-pill) лишаються БЕЗ ЗМІН,
// модифікатор лише додає по 2 пілюлі в рядок на вузьких екранах замість
// згортання в іконку-квадрат. Дії/підтвердження — ті самі server actions,
// що були нагорі (startStudentPreview/togglePublish/toggleArchive).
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
    <div className={`task-sticky-bar task-sticky-bar--delf ${Z_ACTION_BAR}`}>
      {/* Задача "wider DELF constructor" — внутрішня обгортка з ТОЮ Ж
          lg-колонкою (1120px + 32px padding, mx-auto), що й контент
          сторінки вище: сам бар (фон/sticky/border, .task-sticky-bar--delf)
          лишається на всю ширину панелі, лише ПІЛЮЛІ всередині вирівнюються
          з краями колонки на lg+. w-full — єдина flex-дитина бару мусить
          розтягнутись на всю ширину його content-box (інакше замість
          центрування отримала б лише ширину вмісту). */}
      <div className="flex w-full items-center gap-[10px] lg:mx-auto lg:max-w-[1120px] lg:px-8">
      <Link
        href="/admin/courses"
        className="task-sticky-pill--delf task-sticky-pill--delf-outline"
        aria-label="До курсів"
        title="До курсів"
      >
        <ArrowLeft size={17} strokeWidth={2.4} aria-hidden="true" />
        До курсів
      </Link>

      <form className="task-sticky-pill--delf" action={startStudentPreview.bind(null, productId, undefined)}>
        <SubmitButton pendingChildren="..." className={`${SAVE_PILL_CLASS} w-full`}>
          <Eye size={18} strokeWidth={2.4} aria-hidden="true" />
          Як студент
        </SubmitButton>
      </form>

      <form className="task-sticky-pill--delf" action={togglePublish.bind(null, productId, !isPublished)}>
        <SubmitButton pendingChildren="..." className="task-sticky-pill--delf-outline w-full">
          {isPublished ? (
            <EyeOff size={17} strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <CloudUpload size={17} strokeWidth={2.4} aria-hidden="true" />
          )}
          {isPublished ? "Зняти з публікації" : "Опублікувати"}
        </SubmitButton>
      </form>

      <form className="task-sticky-pill--delf" action={toggleArchive.bind(null, productId, !isArchived)}>
        <SubmitButton pendingChildren="..." className="task-sticky-pill--delf-outline w-full">
          {isArchived ? (
            <ArchiveRestore size={17} strokeWidth={2.4} aria-hidden="true" />
          ) : (
            <Archive size={17} strokeWidth={2.4} aria-hidden="true" />
          )}
          {isArchived ? "Відновити" : "Архівувати"}
        </SubmitButton>
      </form>
      </div>
    </div>
  );
}
