"use client";

import { useRef, useState } from "react";
import { EXAM_SECTIONS, EXAM_SECTION_LABELS } from "@/lib/delf/exam-structure";
import { InstructionsRichTextField } from "../tasks/instructions-rich-text-field";
import { FileOrLinkField } from "@/components/file-or-link-field";
import { FileUpload } from "@/components/file-upload";
import { INPUT_BORDER } from "@/lib/input-styles";
import { LABEL_TEXT } from "@/lib/typography-styles";

export type TaskGroupInitial = {
  title?: string | null;
  content_type?: string;
  content_text?: string | null;
  media_url?: string | null;
  media_provider?: string | null;
  subtitles?: { lang: "fr" | "uk"; url: string }[] | null;
  points_mode?: string;
  flat_points?: number | null;
  delf_section?: string | null;
  delf_test_number?: number | null;
};

// Той самий пікер секції/тесту DELF, що вже в task-config-fields.tsx (для
// окремих задач) — блок належить сцені/матеріалу/DELF-тесту нарівні із
// задачами, той самий вибір батьківського контексту.
export function TaskGroupFields({
  initialGroup,
  productType,
  materialId,
}: {
  initialGroup?: TaskGroupInitial;
  productType?: string;
  materialId?: string | null;
}) {
  const [contentType, setContentType] = useState(initialGroup?.content_type ?? "text");
  const [provider, setProvider] = useState(initialGroup?.media_provider ?? "youtube");
  const [pointsMode, setPointsMode] = useState(initialGroup?.points_mode ?? "sum");
  const mediaUrlRef = useRef<HTMLInputElement>(null);
  const videoFileUrlRef = useRef<HTMLInputElement>(null);
  const subsFrUrlRef = useRef<HTMLInputElement>(null);
  const subsUkUrlRef = useRef<HTMLInputElement>(null);
  const initialSubFr = initialGroup?.subtitles?.find((s) => s.lang === "fr")?.url ?? "";
  const initialSubUk = initialGroup?.subtitles?.find((s) => s.lang === "uk")?.url ?? "";
  const [delfSection, setDelfSection] = useState(initialGroup?.delf_section ?? "");
  const [delfTestNumber, setDelfTestNumber] = useState(
    initialGroup?.delf_test_number ? String(initialGroup.delf_test_number) : ""
  );

  return (
    <>
      <div className="flex flex-col gap-1">
        <label className={LABEL_TEXT}>
          Назва блоку (для адмінки, студент не бачить)
        </label>
        <input
          name="title"
          defaultValue={initialGroup?.title ?? ""}
          placeholder="напр. CO — Situations du quotidien"
          className={`${INPUT_BORDER} px-3 py-2 text-base font-medium`}
        />
      </div>

      {productType === "delf" && !materialId && (
        <div className="flex gap-4">
          <div className="flex flex-1 flex-col gap-1">
            <label className={LABEL_TEXT}>Секція іспиту</label>
            <select
              name="delf_section"
              required
              value={delfSection}
              onChange={(e) => setDelfSection(e.target.value)}
              className={`${INPUT_BORDER} px-2 py-2 text-sm`}
            >
              <option value="">—</option>
              {EXAM_SECTIONS.map((s) => (
                <option key={s} value={s}>
                  {s} — {EXAM_SECTION_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-1 flex-col gap-1">
            <label className={LABEL_TEXT}>
              № тесту (1-30)
            </label>
            <input
              name="delf_test_number"
              type="number"
              min={1}
              max={30}
              required
              value={delfTestNumber}
              onChange={(e) => setDelfTestNumber(e.target.value)}
              className={`${INPUT_BORDER} px-2 py-2 text-sm`}
            />
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label className={LABEL_TEXT}>
          Тип спільного контенту
        </label>
        <select
          name="content_type"
          value={contentType}
          onChange={(e) => setContentType(e.target.value)}
          className={`${INPUT_BORDER} w-fit px-2 py-2 text-sm`}
        >
          <option value="text">Текст</option>
          <option value="audio">Аудіо</option>
          <option value="video">Відео</option>
          <option value="embed">Вбудований контент (iframe)</option>
        </select>
      </div>

      {contentType === "text" && (
        <InstructionsRichTextField
          name="content_text"
          label="Текст"
          initialValue={initialGroup?.content_text ?? ""}
        />
      )}

      {contentType === "audio" && (
        <div className="flex flex-col gap-1">
          <label className={LABEL_TEXT}>Аудіо</label>
          <FileOrLinkField
            kind="audio"
            mode="name"
            urlName="media_url"
            uploadName="media_audio_file_url"
            defaultValue={initialGroup?.media_url ?? ""}
            placeholder="URL аудіо"
            tone="tinted"
          />
        </div>
      )}

      {contentType === "embed" && (
        <div className="flex flex-col gap-1">
          <label className={LABEL_TEXT}>URL для вбудовування (iframe src)</label>
          <div className="flex items-center gap-1">
            <input
              ref={mediaUrlRef}
              name="media_url"
              defaultValue={initialGroup?.media_url ?? ""}
              className={`${INPUT_BORDER} flex-1 px-3 py-2 text-sm`}
            />
            <FileUpload
              kind="html"
              variant="icon"
              onUploaded={(url) => {
                if (mediaUrlRef.current) mediaUrlRef.current.value = url;
              }}
            />
          </div>
        </div>
      )}

      {(contentType === "video" || contentType === "audio") && (
        <div className="flex flex-col gap-1">
          <label className={LABEL_TEXT}>Платформа</label>
          <select
            name="media_provider"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className={`${INPUT_BORDER} w-fit px-2 py-2 text-sm`}
          >
            <option value="youtube">YouTube</option>
            <option value="gdrive">Google Drive</option>
            {contentType === "video" && <option value="file">Файл / пряме посилання (mp4)</option>}
          </select>
        </div>
      )}

      {contentType === "video" && provider !== "file" && (
        <div className="flex flex-col gap-1">
          <label className={LABEL_TEXT}>URL відео</label>
          <input
            ref={mediaUrlRef}
            name="media_url"
            defaultValue={initialGroup?.media_provider !== "file" ? initialGroup?.media_url ?? "" : ""}
            className={`${INPUT_BORDER} px-3 py-2 text-sm`}
          />
        </div>
      )}

      {/* Той самий блок, що ContentBlockFields (scene-content-blocks) — та
          сама навмисна дуплікація домену, що й решта цього файлу. */}
      {contentType === "video" && provider === "file" && (
        <div className="flex flex-col gap-3 rounded-md border border-dashed border-gray-300 p-3 dark:border-neutral-700">
          <div className="flex flex-col gap-1">
            <label className={LABEL_TEXT}>URL відео (mp4) або завантаження файлу</label>
            <div className="flex items-center gap-1">
              <input
                ref={videoFileUrlRef}
                name="media_url"
                defaultValue={initialGroup?.media_provider === "file" ? initialGroup?.media_url ?? "" : ""}
                placeholder="https://..."
                className={`${INPUT_BORDER} flex-1 px-3 py-2 text-sm`}
              />
              <FileUpload
                kind="media"
                variant="icon"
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
            <label className={LABEL_TEXT}>Субтитри FR (.vtt)</label>
            <div className="flex items-center gap-1">
              <input
                ref={subsFrUrlRef}
                name="subtitles_fr_url"
                defaultValue={initialSubFr}
                placeholder="https://... .vtt"
                className={`${INPUT_BORDER} flex-1 px-3 py-2 text-sm`}
              />
              <FileUpload
                kind="subtitle"
                variant="icon"
                name="subtitles_fr_file_url"
                onUploaded={(url) => {
                  if (subsFrUrlRef.current) subsFrUrlRef.current.value = url;
                }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className={LABEL_TEXT}>Субтитри UA (.vtt)</label>
            <div className="flex items-center gap-1">
              <input
                ref={subsUkUrlRef}
                name="subtitles_uk_url"
                defaultValue={initialSubUk}
                placeholder="https://... .vtt"
                className={`${INPUT_BORDER} flex-1 px-3 py-2 text-sm`}
              />
              <FileUpload
                kind="subtitle"
                variant="icon"
                name="subtitles_uk_file_url"
                onUploaded={(url) => {
                  if (subsUkUrlRef.current) subsUkUrlRef.current.value = url;
                }}
              />
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label className={LABEL_TEXT}>
          Підсумок балів блоку
        </label>
        <select
          name="points_mode"
          value={pointsMode}
          onChange={(e) => setPointsMode(e.target.value)}
          className={`${INPUT_BORDER} w-fit px-2 py-2 text-sm`}
        >
          <option value="sum">Сума балів окремих завдань</option>
          <option value="flat">Один загальний бал на весь блок</option>
        </select>
      </div>

      {pointsMode === "flat" && (
        <div className="flex flex-col gap-1">
          <label className={LABEL_TEXT}>
            Загальний бал за блок (зараховується пропорційно середньому % правильності всіх
            завдань блоку)
          </label>
          <input
            name="flat_points"
            type="number"
            min={0}
            step={0.5}
            defaultValue={initialGroup?.flat_points ?? 1}
            className={`${INPUT_BORDER} w-24 px-2 py-2 text-sm`}
          />
        </div>
      )}
    </>
  );
}
