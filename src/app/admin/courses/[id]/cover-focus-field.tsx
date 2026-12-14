"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link2, Target } from "lucide-react";
import { FileUpload } from "@/components/file-upload";
import { INPUT_BORDER } from "@/lib/input-styles";

// Пілюлі "Посилання"/"Центрувати" — ТІ САМІ кольори, що FileUpload
// variant="pill" (file-upload.tsx, "Завантажити інше") для перших двох
// (задача явно просить ОДИН вигляд для обох), gold — лише "Центрувати".
// Чисті Tailwind-утиліти з літеральними hex (жодного --cabinet-*, той не
// визначений у скоупі цієї сторінки) — ніякого нового globals.css тут не
// потрібно взагалі, той самий принцип, що решта пілюль цієї сторінки
// (ACTION_PILL_*/TYPE_PILL у page.tsx).
const PILL_INDIGO =
  "inline-flex h-9 items-center gap-1.5 rounded-full border border-[#C9C7F0] bg-[#EEEDFB] px-3.5 text-[13.5px] font-bold text-[#2E2A9A]";
const PILL_GOLD =
  "inline-flex h-9 items-center gap-1.5 rounded-full border border-[#C9A24A] bg-[#FBF3D9] px-3.5 text-[13.5px] font-bold text-[#6B4A00] disabled:cursor-not-allowed disabled:opacity-50";

function clampPercent(n: number): number {
  return Math.min(100, Math.max(0, n));
}

// Округлення до 0.1 — задача "Round the focus to one decimal on save";
// рахується на кожному русі, не лише перед сабмітом, тож приховані поля
// нижче завжди вже містять фінальне округлене значення.
function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// Обкладинка курсу з точкою фокусу — крок 1 задачі "cover thumbnail with
// a focus point" (адмінська форма/збереження лише; студентські сторінки
// цей крок не чіпає). cover_image_url/cover_focus_x/y — ЗВИЧАЙНІ named
// поля форми (sever читає напряму з FormData при сабміті SaveForm, той
// самий принцип, що решта полів картки "Основна інформація") — не
// FileOrLinkField/useFileOrLink (той дає лише icon-only кнопки без
// підпису, тут потрібні підписані пілюлі) — посилання/завантаження
// зібрані тут напряму з тих самих примітивів (FileUpload variant="pill"),
// поведінка (toggle видимості URL-поля за замовчуванням, дедуп
// завантаження) — та сама, що вже була.
export function CoverFocusField({
  initialCoverUrl,
  initialFocusX,
  initialFocusY,
  courseTitle,
}: {
  initialCoverUrl: string | null;
  initialFocusX: number;
  initialFocusY: number;
  courseTitle: string;
}) {
  const [urlValue, setUrlValue] = useState(initialCoverUrl ?? "");
  // showUrlInput — та сама логіка за замовчуванням, що useFileOrLink
  // (file-or-link-field.tsx): показано, лише якщо значення вже є, щоб
  // не ховати наявні дані за зайвим кліком.
  const [showUrlInput, setShowUrlInput] = useState(Boolean(initialCoverUrl));
  const [uploadedUrl, setUploadedUrl] = useState("");
  const [focus, setFocus] = useState({ x: initialFocusX, y: initialFocusY });
  const boxRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  // Та сама пріоритетність, що resolveCoverImageUrl на сервері
  // (actions.ts): щойно завантажений файл перебиває текстовий URL.
  const previewSrc = uploadedUrl || urlValue;
  const hasCover = Boolean(previewSrc);

  function updateFocusFromPointer(e: ReactPointerEvent<HTMLDivElement>) {
    const box = boxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const x = clampPercent(((e.clientX - rect.left) / rect.width) * 100);
    const y = clampPercent(((e.clientY - rect.top) / rect.height) * 100);
    setFocus({ x: round1(x), y: round1(y) });
  }

  function handlePointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    updateFocusFromPointer(e);
  }
  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    updateFocusFromPointer(e);
  }
  function handlePointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-start gap-4">
        {hasCover ? (
          <div
            ref={boxRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative aspect-video w-full max-w-[420px] touch-none overflow-hidden rounded-lg cursor-crosshair"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- довільний зовнішній/R2 URL, next/image тут не підійде (той самий принцип, що ImageOrPlaceholder) */}
            <img src={previewSrc} alt="" className="block h-full w-full object-cover" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute h-[26px] w-[26px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-[rgba(69,64,200,0.28)] shadow-[0_0_0_2px_#4540C8]"
              style={{ left: `${focus.x}%`, top: `${focus.y}%` }}
            />
          </div>
        ) : (
          <div className="flex aspect-video w-full max-w-[420px] items-center justify-center rounded-lg border border-dashed border-[#C9A24A] bg-[#FBF9F1] px-4 text-center text-sm text-[#6B6890]">
            Обкладинку ще не додано
          </div>
        )}

        {hasCover && (
          <div className="flex flex-col gap-1">
            <p className="text-[12px] font-bold text-[#6B6890]">Так буде в бібліотеці</p>
            <div className="w-[150px] overflow-hidden rounded-lg border border-[#E6D3A0]">
              <div className="aspect-[3/4] w-full overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element -- те саме, довільний зовнішній/R2 URL */}
                <img
                  src={previewSrc}
                  alt=""
                  className="h-full w-full object-cover"
                  style={{ objectPosition: `${focus.x}% ${focus.y}%` }}
                />
              </div>
              <div className="bg-[#4540C8] px-2 py-1.5">
                <p className="truncate text-xs font-bold text-white">{courseTitle}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {hasCover && (
        <p className="text-[12.5px] text-[#6B6890]">
          Клікніть або потягніть по картинці, щоб вибрати, що має лишитися в центрі картки
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setShowUrlInput((v) => !v)} className={PILL_INDIGO}>
          <Link2 size={16} aria-hidden="true" />
          Посилання
        </button>
        <FileUpload
          kind="image"
          name="cover_image_file_url"
          variant="pill"
          label="Завантажити інше"
          compactStatus
          onUploaded={(url) => setUploadedUrl(url)}
        />
        {hasCover && (
          <button type="button" onClick={() => setFocus({ x: 50, y: 50 })} className={PILL_GOLD}>
            <Target size={16} aria-hidden="true" />
            Центрувати
          </button>
        )}
      </div>

      {showUrlInput && (
        <input
          name="cover_image_url"
          value={urlValue}
          onChange={(e) => setUrlValue(e.target.value)}
          placeholder="URL картинки"
          className={`${INPUT_BORDER} px-3 py-2`}
        />
      )}

      <input type="hidden" name="cover_focus_x" value={focus.x} readOnly />
      <input type="hidden" name="cover_focus_y" value={focus.y} readOnly />
    </div>
  );
}
