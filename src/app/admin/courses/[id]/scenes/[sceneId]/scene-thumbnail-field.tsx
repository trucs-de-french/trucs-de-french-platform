"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { FileUpload } from "@/components/file-upload";
import { INPUT_BORDER } from "@/lib/input-styles";
import { LABEL_TEXT, HINT_TEXT } from "@/lib/typography-styles";

// Картинка сцени (thumbnail_url, 0074_scene_thumbnail.sql) — задача-
// виправлення "scene thumbnail field is not visible": попередня версія
// (useFileOrLink, той самий примітив, що обкладинка курсу) технічно
// рендерила все потрібне (підтверджено SSR-рендером окремо, без
// вчительського сеансу — жодної помилки чи порожнього виводу не було),
// але сама модель useFileOrLink ХОВАЄ текстове поле посилання за іконкою-
// тоглом (Link2) і показує лише ІКОНКУ завантаження (variant="icon", 20px,
// без фону/рамки до hover) — порожнє значення (ще не збережена картинка)
// давало рівно ДВІ ледь помітні іконки без жодного видимого поля вводу,
// що й виглядало як "порожнє місце" (задача прямо вимагає "the upload
// control, the link input" — ОБИДВА ОДРАЗУ видимі, не за тоглом).
//
// Тут — FileUpload напряму (variant="button", видима пілюля з текстом) +
// звичайний текстовий <input>, завжди ОБИДВА в DOM одночасно, без
// жодного приховування. Контрольований url — та сама причина, що раніше
// (живе прев'ю одразу після завантаження/вставки, не лише після
// router.refresh()); "Прибрати" — лише локальний стан (url -> ""),
// нічого не стирається без сабміту форми (SaveForm) саме цього поля.
export function SceneThumbnailField({
  name,
  defaultValue,
}: {
  name: string;
  defaultValue: string;
}) {
  const [url, setUrl] = useState(defaultValue);

  return (
    <div className="flex flex-col gap-2">
      <label className={LABEL_TEXT}>Картинка сцени</label>
      <input type="hidden" name={name} value={url} readOnly />

      {url && (
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- довільний зовнішній R2-origin, next/image тут не додає нічого (вже стиснутий upload) */}
          <img
            src={url}
            alt=""
            className="h-20 w-36 shrink-0 rounded-md border border-gray-200 object-cover dark:border-neutral-700"
          />
          <button
            type="button"
            onClick={() => setUrl("")}
            className="inline-flex items-center gap-1 rounded border border-gray-200 px-2 py-1 text-xs text-neutral-600 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <X size={14} />
            Прибрати
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <FileUpload kind="image" onUploaded={(uploadedUrl) => setUrl(uploadedUrl)} />
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Посилання на картинку"
          className={`${INPUT_BORDER} min-w-[14rem] flex-1 px-2 py-2 text-sm`}
        />
      </div>

      <p className={HINT_TEXT}>
        Рекомендуємо горизонтальне зображення 16:9, приблизно 640×360. Якщо порожньо, у списку сцен буде показано
        номер сцени.
      </p>
    </div>
  );
}
