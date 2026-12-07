"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useFileOrLink } from "@/components/file-or-link-field";
import { LABEL_TEXT, HINT_TEXT } from "@/lib/typography-styles";

// Мініатюра сцени (thumbnail_url, 0074_scene_thumbnail.sql) — той самий
// примітив, що обкладинка курсу (useFileOrLink: дозволяє і вставити
// посилання, і завантажити файл через FileUpload kind="image"), але
// mode="controlled" (не "name", як у cover_image_url) — єдиний локальний
// url-стан одразу показує ЖИВЕ прев'ю одразу після завантаження файлу чи
// вставки посилання (а не лише те, що вже збережено в БД з попереднього
// рендеру сервер-компонента), без потреби в окремому "файл перекриває
// посилання" розв'язанні на сервері (resolveCoverImageUrl-стиль) — тут
// лишається РІВНО одне значення, що й надсилається формі ОДНИМ
// прихованим <input>, який пишемо самі (mode="controlled" сам такого не
// рендерить).
//
// "Прибрати" — лише локальний стан (url -> ""), нічого не стирається без
// сабміту форми (SaveForm) саме цього поля.
export function SceneThumbnailField({
  name,
  defaultValue,
}: {
  name: string;
  defaultValue: string;
}) {
  const [url, setUrl] = useState(defaultValue);

  const { icons, input } = useFileOrLink({
    kind: "image",
    mode: "controlled",
    value: url,
    onChange: setUrl,
    placeholder: "Посилання на мініатюру",
  });

  return (
    <div className="flex flex-col gap-2">
      <label className={LABEL_TEXT}>Мініатюра сцени</label>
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
      {icons}
      {input}
      <p className={HINT_TEXT}>
        Рекомендуємо горизонтальне зображення 16:9, приблизно 640×360. Якщо порожньо, у списку сцен буде показано
        номер сцени.
      </p>
    </div>
  );
}
