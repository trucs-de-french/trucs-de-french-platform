"use client";

import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { EXAM_SECTIONS, EXAM_SECTION_LABELS } from "@/lib/delf/exam-structure";
import { InstructionsRichTextField } from "../tasks/instructions-rich-text-field";
import { FileOrLinkField } from "@/components/file-or-link-field";
import { FileUpload } from "@/components/file-upload";
import { FIELD_LABEL_CLASS } from "../gold-field-styles";
import {
  CONTENT_FIELDS_PANEL_CLASS,
  CONTENT_FIELD_INPUT_CLASS,
  CONTENT_FIELD_SELECT_CLASS,
  CONTENT_FIELD_HINT_CLASS,
} from "../scenes/[sceneId]/scene-edit-styles";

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
  delf_kind?: string | null;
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
  const delfKind =
    initialGroup?.delf_kind === "examen_blanc"
      ? "examen_blanc"
      : initialGroup?.delf_kind === "trial"
        ? "trial"
        : "test";
  // Задача "DELF CE reading text as its own field" — CE-блок завжди
  // content_type="text" із ПЛОСКИМ (не TipTap/HTML) текстом: студентський
  // рендер (delf-reading-text.tsx) токенізує content_text напряму для
  // тап-на-слово/виділення фрази ("Додати в словник"), HTML там зайвий і
  // заважав би. Тип спільного контенту/аудіо/відео/embed — просто не
  // показуються для CE взагалі, лише цей один текст.
  const isCeReading = productType === "delf" && delfSection === "CE";

  return (
    <div className={`content-fields-panel ${CONTENT_FIELDS_PANEL_CLASS}`}>
      <div className="flex flex-col gap-1">
        <label className={FIELD_LABEL_CLASS}>
          Назва блоку
          <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>для адмінки, студент не бачить</span>
        </label>
        <input
          name="title"
          defaultValue={initialGroup?.title ?? ""}
          placeholder="напр. CO — Situations du quotidien"
          className={`${CONTENT_FIELD_INPUT_CLASS} font-medium`}
        />
      </div>

      {productType === "delf" && !materialId && (
        <div className="content-fields-grid">
          <input type="hidden" name="delf_kind" value={delfKind} />
          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>Секція іспиту</label>
            <div className="relative">
              <select
                name="delf_section"
                required
                value={delfSection}
                onChange={(e) => setDelfSection(e.target.value)}
                className={`${CONTENT_FIELD_SELECT_CLASS} w-full`}
              >
                <option value="">—</option>
                {EXAM_SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s} — {EXAM_SECTION_LABELS[s]}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#4540C8]" aria-hidden="true" />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>
              {delfKind === "examen_blanc" ? "№ examen blanc (1-5)" : delfKind === "trial" ? "№ пробного тесту" : "№ тесту (1-30)"}
            </label>
            <input
              name="delf_test_number"
              type="number"
              min={1}
              max={delfKind === "examen_blanc" ? 5 : delfKind === "trial" ? 1 : 30}
              required
              value={delfTestNumber}
              onChange={(e) => setDelfTestNumber(e.target.value)}
              className={CONTENT_FIELD_INPUT_CLASS}
            />
          </div>
        </div>
      )}

      {isCeReading ? (
        <div className="flex flex-col gap-1">
          <input type="hidden" name="content_type" value="text" />
          <label className={FIELD_LABEL_CLASS}>Текст для читання</label>
          <textarea
            name="content_text"
            defaultValue={initialGroup?.content_text ?? ""}
            rows={10}
            placeholder="Встав текст для читання — покажеться один раз над усіма завданнями цього блоку"
            className={`${CONTENT_FIELD_INPUT_CLASS} font-sans`}
          />
          <p className={CONTENT_FIELD_HINT_CLASS}>
            Звичайний текст (без форматування) — студент зможе додавати слова з нього в словник.
          </p>
        </div>
      ) : (
        <>
          <div className="content-fields-grid">
            <div className="flex flex-col gap-1">
              <label className={FIELD_LABEL_CLASS}>Тип спільного контенту</label>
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
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#4540C8]" aria-hidden="true" />
              </div>
            </div>

            {(contentType === "video" || contentType === "audio") && (
              <div className="flex flex-col gap-1">
                <label className={FIELD_LABEL_CLASS}>Платформа</label>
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
              </div>
            )}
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
              <label className={FIELD_LABEL_CLASS}>Аудіо</label>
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
              <label className={FIELD_LABEL_CLASS}>
                URL для вбудовування
                <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>iframe src</span>
              </label>
              <div className="flex items-center gap-1">
                <input
                  ref={mediaUrlRef}
                  name="media_url"
                  defaultValue={initialGroup?.media_url ?? ""}
                  className={`${CONTENT_FIELD_INPUT_CLASS} min-w-0 flex-1`}
                />
                <FileUpload
                  kind="html"
                  variant="icon-tinted"
                  onUploaded={(url) => {
                    if (mediaUrlRef.current) mediaUrlRef.current.value = url;
                  }}
                />
              </div>
            </div>
          )}

          {contentType === "video" && provider !== "file" && (
            <div className="flex flex-col gap-1">
              <label className={FIELD_LABEL_CLASS}>URL відео</label>
              <input
                ref={mediaUrlRef}
                name="media_url"
                defaultValue={initialGroup?.media_provider !== "file" ? initialGroup?.media_url ?? "" : ""}
                className={CONTENT_FIELD_INPUT_CLASS}
              />
            </div>
          )}

          {/* Той самий блок, що ContentBlockFields (scene-content-blocks) — та
              сама навмисна дуплікація домену, що й решта цього файлу. */}
          {contentType === "video" && provider === "file" && (
            <div className="flex flex-col gap-3 rounded-md border border-dashed border-gray-300 p-3 dark:border-neutral-700">
              <div className="flex flex-col gap-1">
                <label className={FIELD_LABEL_CLASS}>
                  URL відео
                  <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>mp4 або завантаження файлу</span>
                </label>
                <div className="flex items-center gap-1">
                  <input
                    ref={videoFileUrlRef}
                    name="media_url"
                    defaultValue={initialGroup?.media_provider === "file" ? initialGroup?.media_url ?? "" : ""}
                    placeholder="https://..."
                    className={`${CONTENT_FIELD_INPUT_CLASS} min-w-0 flex-1`}
                  />
                  <FileUpload
                    kind="media"
                    variant="icon-tinted"
                    name="media_video_file_url"
                    onUploaded={(url) => {
                      if (videoFileUrlRef.current) videoFileUrlRef.current.value = url;
                    }}
                  />
                </div>
                <p className={CONTENT_FIELD_HINT_CLASS}>
                  Для файлів понад ~500 МБ завантажте через rclone і вставте посилання.
                </p>
              </div>

              <div className="flex flex-col gap-1">
                <label className={FIELD_LABEL_CLASS}>Субтитри FR (.vtt)</label>
                <div className="flex items-center gap-1">
                  <input
                    ref={subsFrUrlRef}
                    name="subtitles_fr_url"
                    defaultValue={initialSubFr}
                    placeholder="https://... .vtt"
                    className={`${CONTENT_FIELD_INPUT_CLASS} min-w-0 flex-1`}
                  />
                  <FileUpload
                    kind="subtitle"
                    variant="icon-tinted"
                    name="subtitles_fr_file_url"
                    onUploaded={(url) => {
                      if (subsFrUrlRef.current) subsFrUrlRef.current.value = url;
                    }}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className={FIELD_LABEL_CLASS}>Субтитри UA (.vtt)</label>
                <div className="flex items-center gap-1">
                  <input
                    ref={subsUkUrlRef}
                    name="subtitles_uk_url"
                    defaultValue={initialSubUk}
                    placeholder="https://... .vtt"
                    className={`${CONTENT_FIELD_INPUT_CLASS} min-w-0 flex-1`}
                  />
                  <FileUpload
                    kind="subtitle"
                    variant="icon-tinted"
                    name="subtitles_uk_file_url"
                    onUploaded={(url) => {
                      if (subsUkUrlRef.current) subsUkUrlRef.current.value = url;
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <div className="flex flex-col gap-1">
        <label className={FIELD_LABEL_CLASS}>Підсумок балів блоку</label>
        <div className="relative">
          <select
            name="points_mode"
            value={pointsMode}
            onChange={(e) => setPointsMode(e.target.value)}
            className={`${CONTENT_FIELD_SELECT_CLASS} w-full`}
          >
            <option value="sum">Сума балів окремих завдань</option>
            <option value="flat">Один загальний бал на весь блок</option>
          </select>
          <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#4540C8]" aria-hidden="true" />
        </div>
      </div>

      {pointsMode === "flat" && (
        <div className="flex flex-col gap-1">
          <label className={FIELD_LABEL_CLASS}>
            Загальний бал за блок
            <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>
              зараховується пропорційно середньому % правильності всіх завдань блоку
            </span>
          </label>
          <input
            name="flat_points"
            type="number"
            min={0}
            step={0.5}
            defaultValue={initialGroup?.flat_points ?? 1}
            className={`${CONTENT_FIELD_INPUT_CLASS} w-24`}
          />
        </div>
      )}
    </div>
  );
}
