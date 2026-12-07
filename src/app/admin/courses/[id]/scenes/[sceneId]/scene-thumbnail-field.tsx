"use client";

import { useState, type MouseEvent } from "react";
import { X } from "lucide-react";
import { FileUpload } from "@/components/file-upload";
import { INPUT_BORDER } from "@/lib/input-styles";
import { LABEL_TEXT, HINT_TEXT } from "@/lib/typography-styles";

function clampPercent(n: number): number {
  return Math.min(100, Math.max(0, Math.round(n)));
}

// Картинка сцени (thumbnail_url, 0074) + точка кадрування (thumbnail_focus_x/y,
// 0075_scene_thumbnail_position.sql) — задача "position the scene thumbnail,
// the same way images can already be positioned in scene exercises":
// ImageFocusButton (src/components/image-focus-button.tsx) — єдина наявна
// фіча позиціювання картинок (клік по прев'ю ставить точку 0-100%/0-100%,
// object-position кадрує) — той самий клік-алгоритм (clampPercent,
// маркер-кружечок, "Скинути") повторено тут. Формат збереження —
// НАВМИСНО інший: ImageFocusButton кодує точку У ФРАГМЕНТІ самого URL
// (#focus=X,Y, src/lib/image-focus.ts), але thumbnail_url validateR2ImageUrl
// (той самий валідатор, що фони курсу) СВІДОМО відхиляє будь-який
// query/fragment — тож тут дві окремі колонки (thumbnail_focus_x/y),
// передані як окремі приховані поля цієї ж форми, не частина value
// текстового/прихованого поля URL.
//
// Прев'ю тут — 16:9 (aspect-video), object-cover, те саме кадрування, що
// сторінка фільму (FilmSceneRow) застосує студенту — задача, п.3 "the
// positioning control works on a 16:9 preview that matches how the film
// page crops the image". ImageFocusButton лишається popup/object-contain
// (інший домен — задуманий для картинок вправ, що показуються цілком), тут
// прев'ю — ОДРАЗУ на сторінці, не за іконкою-тоглом (той самий принцип
// видимості, що рендер поля в попередньому фіксі "the field must be
// clearly visible").
export function SceneThumbnailField({
  name,
  defaultValue,
  focusXName,
  focusYName,
  defaultFocusX,
  defaultFocusY,
}: {
  name: string;
  defaultValue: string;
  focusXName: string;
  focusYName: string;
  defaultFocusX: number | null;
  defaultFocusY: number | null;
}) {
  const [url, setUrl] = useState(defaultValue);
  const [focus, setFocus] = useState<{ x: number; y: number } | null>(
    defaultFocusX !== null && defaultFocusY !== null ? { x: defaultFocusX, y: defaultFocusY } : null
  );

  // Задача, п.3 "uploading a new image or removing it resets the
  // position" — будь-яка зміна самого url (завантаження, вставка
  // посилання, "Прибрати") скидає focus: стара точка кадрування майже
  // напевно не має сенсу для іншої картинки.
  function changeUrl(nextUrl: string) {
    setUrl(nextUrl);
    setFocus(null);
  }

  function handlePick(e: MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = clampPercent(((e.clientX - rect.left) / rect.width) * 100);
    const y = clampPercent(((e.clientY - rect.top) / rect.height) * 100);
    setFocus({ x, y });
  }

  const objectPosition = focus ? `${focus.x}% ${focus.y}%` : "center";

  return (
    <div className="flex flex-col gap-2">
      <label className={LABEL_TEXT}>Картинка сцени</label>
      <input type="hidden" name={name} value={url} readOnly />
      <input type="hidden" name={focusXName} value={focus ? String(focus.x) : ""} readOnly />
      <input type="hidden" name={focusYName} value={focus ? String(focus.y) : ""} readOnly />

      {url && (
        <div className="flex flex-wrap items-start gap-3">
          <div
            onClick={handlePick}
            role="button"
            tabIndex={0}
            title="Клацніть, щоб задати точку кадрування"
            className="relative aspect-video w-64 shrink-0 cursor-crosshair overflow-hidden rounded-md border border-gray-200 dark:border-neutral-700"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- довільний зовнішній R2-origin, next/image тут не додає нічого (вже стиснутий upload) */}
            <img src={url} alt="" className="h-full w-full object-cover" style={{ objectPosition }} />
            <span
              aria-hidden
              className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand shadow"
              style={{ left: `${focus?.x ?? 50}%`, top: `${focus?.y ?? 50}%` }}
            />
          </div>

          <div className="flex flex-col gap-2">
            <p className={HINT_TEXT}>
              Те саме кадрування 16:9, що на сторінці фільму. Клацніть на прев&apos;ю, щоб задати точку кадрування.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFocus(null)}
                disabled={!focus}
                className="shrink-0 text-xs text-neutral-500 hover:underline disabled:opacity-40 disabled:hover:no-underline dark:text-neutral-400"
              >
                Скинути до центру
              </button>
              <button
                type="button"
                onClick={() => changeUrl("")}
                className="inline-flex items-center gap-1 rounded border border-gray-200 px-2 py-1 text-xs text-neutral-600 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <X size={14} />
                Прибрати
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <FileUpload kind="image" onUploaded={(uploadedUrl) => changeUrl(uploadedUrl)} />
        <input
          value={url}
          onChange={(e) => changeUrl(e.target.value)}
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
