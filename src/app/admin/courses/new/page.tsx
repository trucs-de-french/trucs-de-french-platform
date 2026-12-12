import { createProduct } from "../actions";
import { SubmitButton } from "@/components/submit-button";
import { FileOrLinkField } from "@/components/file-or-link-field";
import { CourseTypeFields } from "./course-type-fields";
import { BUTTON_PRIMARY_LG } from "@/lib/button-styles";
import { INPUT_BORDER } from "@/lib/input-styles";
import { LABEL_TEXT } from "@/lib/typography-styles";
import { PageHeader } from "@/components/cabinet/page-header";

export default async function NewCoursePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <div>
      {/* Лого/"До кабінету"/"До списку курсів" — уже в рейці (AdminShell,
          admin/layout.tsx), не дублюються тут окремим nav-баром (те, що
          було тут раніше, лишилось з часів до спільного shell). */}
      <PageHeader title="Новий курс" />

      {error && (
        <p className="mt-2 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}

      <form action={createProduct} className="mt-4 flex flex-col gap-4">
        <CourseTypeFields />

        <div className="flex flex-col gap-1">
          <label className={LABEL_TEXT}>Назва</label>
          <input name="title" required className={`${INPUT_BORDER} px-3 py-2`} />
        </div>

        <div className="flex flex-col gap-1">
          <label className={LABEL_TEXT}>Опис</label>
          <textarea name="description" rows={3} className={`${INPUT_BORDER} px-3 py-2`} />
        </div>

        <div className="flex flex-col gap-1">
          <label className={LABEL_TEXT}>Ціна (грн)</label>
          <input
            name="price"
            type="number"
            min="0"
            step="0.01"
            defaultValue="0"
            className={`${INPUT_BORDER} px-3 py-2`}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className={LABEL_TEXT}>Обкладинка</label>
          <FileOrLinkField
            kind="image"
            mode="name"
            urlName="cover_image_url"
            uploadName="cover_image_file_url"
            placeholder="URL картинки"
          />
        </div>

        <SubmitButton
          pendingChildren="Створюю..."
          className={`self-start ${BUTTON_PRIMARY_LG}`}
        >
          Створити
        </SubmitButton>
      </form>
    </div>
  );
}
