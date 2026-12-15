"use client";

import { useRef, useState } from "react";
import { FileUpload } from "@/components/file-upload";
import { FIELD_LABEL_CLASS, GOLD_INPUT_CLASS } from "../../gold-field-styles";
import { CONTENT_FIELD_HINT_CLASS } from "./scene-edit-styles";
import { useVideoSubtitlesUrls } from "./video-subtitles-state";

// Той самий блок "Файл / пряме посилання (mp4)", що вже в
// ContentBlockFields/TaskGroupFields (коміт 7ccca03) — ТРЕТІЙ окремий домен
// (scenes.video_url/video_provider, 0001, НЕ scene_content_blocks/task_groups,
// 0036/0031), тож навмисна дуплікація тієї самої розмітки, не спільний
// імпорт — той самий принцип, що вже задокументований для цих двох.
// Контролюється тут (не в page.tsx — Server Component без стану), бо
// потрібен useState для провайдера: видимість полів "URL відео"/файл+субтитри
// залежить від обраного значення.
export function SceneVideoFields({
  initialUrl,
  initialProvider,
  initialSubtitles,
}: {
  initialUrl: string;
  initialProvider: string;
  initialSubtitles?: { lang: "fr" | "uk"; url: string }[] | null;
}) {
  const [provider, setProvider] = useState(initialProvider || "youtube");
  const mediaUrlRef = useRef<HTMLInputElement>(null);
  const videoFileUrlRef = useRef<HTMLInputElement>(null);
  const initialSubFr = initialSubtitles?.find((s) => s.lang === "fr")?.url ?? "";
  const initialSubUk = initialSubtitles?.find((s) => s.lang === "uk")?.url ?? "";

  // Контрольовані (через VideoSubtitlesProvider, якщо є) — щоб кнопка
  // імпорту скрипту в DialogueEditor бачила щойно введений/завантажений URL
  // ще до збереження цієї форми. useState — лише фолбек, якщо колись
  // SceneVideoFields опиниться без Provider.
  const subsCtx = useVideoSubtitlesUrls();
  const [localSubFr, setLocalSubFr] = useState(initialSubFr);
  const [localSubUk, setLocalSubUk] = useState(initialSubUk);
  const subFr = subsCtx?.subFr ?? localSubFr;
  const subUk = subsCtx?.subUk ?? localSubUk;
  const setSubFr = subsCtx?.setSubFr ?? setLocalSubFr;
  const setSubUk = subsCtx?.setSubUk ?? setLocalSubUk;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-4">
        {provider !== "file" && (
          <div className="flex flex-1 flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>URL відео</label>
            <input
              ref={mediaUrlRef}
              name="video_url"
              defaultValue={initialProvider !== "file" ? initialUrl : ""}
              className={GOLD_INPUT_CLASS}
            />
          </div>
        )}
        <div className="flex flex-col gap-1">
          <label className={FIELD_LABEL_CLASS}>Джерело</label>
          <select
            name="video_provider"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className={`${GOLD_INPUT_CLASS} w-fit`}
          >
            <option value="youtube">YouTube</option>
            <option value="gdrive">Google Drive</option>
            <option value="file">Файл / пряме посилання (mp4)</option>
          </select>
        </div>
      </div>

      {/* Той самий блок, що ContentBlockFields/TaskGroupFields — URL+завантаження
          mp4 (kind="media") і два необов'язкові .vtt-поля (kind="subtitle"). */}
      {provider === "file" && (
        <div className="flex flex-col gap-3 rounded-md border border-dashed border-gray-300 p-3 dark:border-neutral-700">
          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>
              URL відео
              <span className={`ml-2 ${CONTENT_FIELD_HINT_CLASS}`}>mp4 або завантаження файлу</span>
            </label>
            <div className="flex items-center gap-1">
              <input
                ref={videoFileUrlRef}
                name="video_url"
                defaultValue={initialProvider === "file" ? initialUrl : ""}
                placeholder="https://..."
                className={`${GOLD_INPUT_CLASS} flex-1`}
              />
              <FileUpload
                kind="media"
                variant="icon-tinted"
                name="video_file_url"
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
            <label className={FIELD_LABEL_CLASS}>Субтитри FR (.vtt)</label>
            <div className="flex items-center gap-1">
              <input
                name="subtitles_fr_url"
                value={subFr}
                onChange={(e) => setSubFr(e.target.value)}
                placeholder="https://... .vtt"
                className={`${GOLD_INPUT_CLASS} flex-1`}
              />
              <FileUpload
                kind="subtitle"
                variant="icon-tinted"
                name="subtitles_fr_file_url"
                onUploaded={(url) => setSubFr(url)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className={FIELD_LABEL_CLASS}>Субтитри UA (.vtt)</label>
            <div className="flex items-center gap-1">
              <input
                name="subtitles_uk_url"
                value={subUk}
                onChange={(e) => setSubUk(e.target.value)}
                placeholder="https://... .vtt"
                className={`${GOLD_INPUT_CLASS} flex-1`}
              />
              <FileUpload
                kind="subtitle"
                variant="icon-tinted"
                name="subtitles_uk_file_url"
                onUploaded={(url) => setSubUk(url)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
