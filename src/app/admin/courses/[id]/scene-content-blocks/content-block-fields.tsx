"use client";

import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { InstructionsRichTextField } from "../tasks/instructions-rich-text-field";
import { FileOrLinkField } from "@/components/file-or-link-field";
import { FileUpload } from "@/components/file-upload";
import { INPUT_BORDER } from "@/lib/input-styles";
import { LABEL_TEXT } from "@/lib/typography-styles";
import { FIELD_LABEL_CLASS, GOLD_INPUT_CLASS } from "../gold-field-styles";
import {
  CONTENT_FIELDS_PANEL_CLASS,
  CONTENT_FIELD_INPUT_CLASS,
  CONTENT_FIELD_SELECT_CLASS,
  CONTENT_FIELD_HINT_CLASS,
} from "../scenes/[sceneId]/scene-edit-styles";

export type ContentBlockInitial = {
  title?: string | null;
  content_type?: string;
  content_text?: string | null;
  media_url?: string | null;
  media_provider?: string | null;
  subtitles?: { lang: "fr" | "uk"; url: string }[] | null;
};

// Дубльовано з task-group-fields.tsx (та сама секція вибору типу контенту +
// полів під нього) — навмисно, не спільний компонент: two різних домени
// (див. коментар у 0036_scene_content_blocks.sql), яким випадково збігається
// форма полів; той самий принцип навмисної дуплікації для полів-редакторів,
// що вже задокументований у material-article-fields.tsx.
//
// goldLabels — опційний варіант "approved design" (сторінка сцени,
// admin/courses/[id]/scenes/[sceneId]/**): той самий компонент, лише
// золоті капітелі-лейбли/рамка інпуту замість LABEL_TEXT/INPUT_BORDER. За
// замовчуванням false — єдиний інший викликач, scene-content-blocks/new/
// page.tsx (створення нового блоку, ІНША сторінка, поза скоупом цієї
// задачі), його не передає, лишається без жодної зміни вигляду.
//
// Задача "Video content block body" — goldLabels=true тепер ще й інша
// СТРУКТУРА (не лише інші класи): обгортка-панель, "Тип контенту"/
// "Платформа" в один ряд, два рівні стовпці (коли "Платформа" взагалі
// рендериться — :has() у globals.css), власний індиго-шеврон на select
// замість рідного. goldLabels=false (інший викликач) лишається РІВНО
// тим самим деревом, що й був, жодної структурної зміни.
export function ContentBlockFields({
  initialBlock,
  goldLabels = false,
}: {
  initialBlock?: ContentBlockInitial;
  goldLabels?: boolean;
}) {
  const [contentType, setContentType] = useState(initialBlock?.content_type ?? "text");
  const [provider, setProvider] = useState(initialBlock?.media_provider ?? "youtube");
  const labelCls = goldLabels ? FIELD_LABEL_CLASS : LABEL_TEXT;
  const inputCls = goldLabels ? GOLD_INPUT_CLASS : INPUT_BORDER;
  const fieldInputCls = goldLabels ? CONTENT_FIELD_INPUT_CLASS : inputCls;
  const uploadVariant = goldLabels ? "icon-tinted" : "icon";
  const mediaUrlRef = useRef<HTMLInputElement>(null);
  const videoFileUrlRef = useRef<HTMLInputElement>(null);
  const subsFrUrlRef = useRef<HTMLInputElement>(null);
  const subsUkUrlRef = useRef<HTMLInputElement>(null);
  const initialSubFr = initialBlock?.subtitles?.find((s) => s.lang === "fr")?.url ?? "";
  const initialSubUk = initialBlock?.subtitles?.find((s) => s.lang === "uk")?.url ?? "";

  const titleField = (
    <div className="flex flex-col gap-1">
      <label className={labelCls}>
        {goldLabels ? (
          <>
            Назва блоку
            <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>для адмінки, студент не бачить</span>
          </>
        ) : (
          "Назва блоку (для адмінки, студент не бачить)"
        )}
      </label>
      <input
        name="title"
        defaultValue={initialBlock?.title ?? ""}
        placeholder="напр. Додаткове відео — вимова"
        className={goldLabels ? `${fieldInputCls} font-medium` : `${inputCls} px-3 py-2 text-base font-medium`}
      />
    </div>
  );

  const contentTypeField = (
    <div className="flex flex-col gap-1">
      <label className={labelCls}>Тип контенту</label>
      {goldLabels ? (
        <div className="relative">
          <select
            name="content_type"
            value={contentType}
            onChange={(e) => setContentType(e.target.value)}
            className={`${CONTENT_FIELD_SELECT_CLASS} w-full`}
          >
            <option value="text">Текст</option>
            <option value="audio">Аудіо</option>
            <option value="video">Відео</option>
            <option value="embed">Вбудований контент (iframe)</option>
            <option value="script">Скрипт (діалог)</option>
          </select>
          <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#4540C8]" aria-hidden="true" />
        </div>
      ) : (
        <select
          name="content_type"
          value={contentType}
          onChange={(e) => setContentType(e.target.value)}
          className={`${inputCls} w-fit px-2 py-2 text-sm`}
        >
          <option value="text">Текст</option>
          <option value="audio">Аудіо</option>
          <option value="video">Відео</option>
          <option value="embed">Вбудований контент (iframe)</option>
          <option value="script">Скрипт (діалог)</option>
        </select>
      )}
    </div>
  );

  const platformField =
    contentType === "video" || contentType === "audio" ? (
      <div className="flex flex-col gap-1">
        <label className={labelCls}>Платформа</label>
        {goldLabels ? (
          <div className="relative">
            <select
              name="media_provider"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className={`${CONTENT_FIELD_SELECT_CLASS} w-full`}
            >
              <option value="youtube">YouTube</option>
              <option value="gdrive">Google Drive</option>
              {contentType === "video" && <option value="file">Файл / пряме посилання (mp4)</option>}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#4540C8]" aria-hidden="true" />
          </div>
        ) : (
          <select
            name="media_provider"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className={`${inputCls} w-fit px-2 py-2 text-sm`}
          >
            <option value="youtube">YouTube</option>
            <option value="gdrive">Google Drive</option>
            {contentType === "video" && <option value="file">Файл / пряме посилання (mp4)</option>}
          </select>
        )}
      </div>
    ) : null;

  const textField = contentType === "text" && (
    <InstructionsRichTextField name="content_text" label="Текст" initialValue={initialBlock?.content_text ?? ""} />
  );

  const audioField = contentType === "audio" && (
    <div className="flex flex-col gap-1">
      <label className={labelCls}>Аудіо</label>
      <FileOrLinkField
        kind="audio"
        mode="name"
        urlName="media_url"
        uploadName="media_audio_file_url"
        defaultValue={initialBlock?.media_url ?? ""}
        placeholder="URL аудіо"
        tone={goldLabels ? "tinted" : "default"}
      />
    </div>
  );

  const embedField = contentType === "embed" && (
    <div className="flex flex-col gap-1">
      {goldLabels ? (
        <label className={labelCls}>
          URL для вбудовування
          <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>iframe src</span>
        </label>
      ) : (
        <label className={labelCls}>URL для вбудовування (iframe src)</label>
      )}
      <div className="flex items-center gap-1">
        <input
          ref={mediaUrlRef}
          name="media_url"
          defaultValue={initialBlock?.media_url ?? ""}
          className={goldLabels ? `${fieldInputCls} min-w-0 flex-1` : `${inputCls} flex-1 px-3 py-2 text-sm`}
        />
        <FileUpload
          kind="html"
          variant={uploadVariant}
          onUploaded={(url) => {
            if (mediaUrlRef.current) mediaUrlRef.current.value = url;
          }}
        />
      </div>
    </div>
  );

  const videoUrlField = contentType === "video" && provider !== "file" && (
    <div className="flex flex-col gap-1">
      <label className={labelCls}>URL відео</label>
      <input
        ref={mediaUrlRef}
        name="media_url"
        defaultValue={initialBlock?.media_provider !== "file" ? initialBlock?.media_url ?? "" : ""}
        className={goldLabels ? fieldInputCls : `${inputCls} px-3 py-2 text-sm`}
      />
    </div>
  );

  // Джерело "file" — пряме посилання на mp4 (власний VideoPlayer, не
  // VideoFrame-iframe): URL-поле + завантаження в R2 (той самий
  // kind="media", що вже phonetics) + два необов'язкові .vtt-файли
  // субтитрів. media_video_file_url/subtitles_fr_file_url/
  // subtitles_uk_file_url — приховані поля, перекривають відповідний
  // текстовий URL при сабміті (actions.ts), той самий принцип, що
  // media_audio_file_url для аудіо.
  const videoFileField = contentType === "video" && provider === "file" && (
    <div className="flex flex-col gap-3 rounded-md border border-dashed border-gray-300 p-3 dark:border-neutral-700">
      <div className="flex flex-col gap-1">
        {goldLabels ? (
          <label className={labelCls}>
            URL відео
            <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>mp4 або завантаження файлу</span>
          </label>
        ) : (
          <label className={labelCls}>URL відео (mp4) або завантаження файлу</label>
        )}
        <div className="flex items-center gap-1">
          <input
            ref={videoFileUrlRef}
            name="media_url"
            defaultValue={initialBlock?.media_provider === "file" ? initialBlock?.media_url ?? "" : ""}
            placeholder="https://..."
            className={goldLabels ? `${fieldInputCls} min-w-0 flex-1` : `${inputCls} flex-1 px-3 py-2 text-sm`}
          />
          <FileUpload
            kind="media"
            variant={uploadVariant}
            name="media_video_file_url"
            onUploaded={(url) => {
              if (videoFileUrlRef.current) videoFileUrlRef.current.value = url;
            }}
          />
        </div>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Для файлів понад ~500 МБ завантажте через rclone і вставте посилання.
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <label className={labelCls}>Субтитри FR (.vtt)</label>
        <div className="flex items-center gap-1">
          <input
            ref={subsFrUrlRef}
            name="subtitles_fr_url"
            defaultValue={initialSubFr}
            placeholder="https://... .vtt"
            className={goldLabels ? `${fieldInputCls} min-w-0 flex-1` : `${inputCls} flex-1 px-3 py-2 text-sm`}
          />
          <FileUpload
            kind="subtitle"
            variant={uploadVariant}
            name="subtitles_fr_file_url"
            onUploaded={(url) => {
              if (subsFrUrlRef.current) subsFrUrlRef.current.value = url;
            }}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className={labelCls}>Субтитри UA (.vtt)</label>
        <div className="flex items-center gap-1">
          <input
            ref={subsUkUrlRef}
            name="subtitles_uk_url"
            defaultValue={initialSubUk}
            placeholder="https://... .vtt"
            className={goldLabels ? `${fieldInputCls} min-w-0 flex-1` : `${inputCls} flex-1 px-3 py-2 text-sm`}
          />
          <FileUpload
            kind="subtitle"
            variant={uploadVariant}
            name="subtitles_uk_file_url"
            onUploaded={(url) => {
              if (subsUkUrlRef.current) subsUkUrlRef.current.value = url;
            }}
          />
        </div>
      </div>
    </div>
  );

  if (goldLabels) {
    return (
      <div className={`content-fields-panel ${CONTENT_FIELDS_PANEL_CLASS}`}>
        {titleField}
        <div className="content-fields-grid">
          {contentTypeField}
          {platformField}
        </div>
        {textField}
        {audioField}
        {embedField}
        {videoUrlField}
        {videoFileField}
      </div>
    );
  }

  return (
    <>
      {titleField}
      {contentTypeField}
      {textField}
      {audioField}
      {embedField}
      {platformField}
      {videoUrlField}
      {videoFileField}
    </>
  );
}
