"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link2, Target, Trash2 } from "lucide-react";
import { FileUpload } from "@/components/file-upload";
import { INPUT_BORDER } from "@/lib/input-styles";
import { coverObjectPosition } from "@/lib/cover-focus";
import { ICON_BTN_DANGER_PILL_CLASS } from "./icon-button-style";

// Задача-фікс "make the focus effect visible in the editor" — реальні
// пропорції двох кадрувань, де точка фокусу РЕАЛЬНО щось змінює (на
// відміну від 16:9-перегляду вище, що показує всю картинку без кадру):
// "Плитка" — scene-drag-list.tsx, h-[96px] і ширина колонки сітки
// (grid-cols-1/@[640px]:grid-cols-2, гнучка) — приблизне середнє
// співвідношення тайла в цьому діапазоні ширин; "Картка студента" —
// film-scene-row.tsx/scene-header-card.tsx, h-45/63px×w-80/112px — РІВНО
// 16:9 на обох брейкпоінтах.
const TILE_PREVIEW_RATIO = 190 / 56;
const STUDENT_CARD_PREVIEW_RATIO = 16 / 9;

// Задача "add an optional second, wide course cover" — ті самі міні-прев'ю-
// кадри, що вище, лише для ШИРОКОЇ (2.5:1) обкладинки: реальні пропорції
// трьох місць, де вона (не основна) тепер застосовується (library-view.tsx/
// library-carousel.tsx/continue-card.tsx) — "Продовжити" повторює той
// самий 16:9, що вже STUDENT_CARD_PREVIEW_RATIO (інша причина, той самий
// коефіцієнт), окремої константи для нього не заводжу.
export const LIBRARY_CARD_PREVIEW_RATIO = 340 / 104;
export const CAROUSEL_SLIDE_PREVIEW_RATIO = 460 / 220;
export const CONTINUE_CARD_PREVIEW_RATIO = STUDENT_CARD_PREVIEW_RATIO;

// Пілюлі "Посилання"/"Центрувати" — ТІ САМІ кольори, що FileUpload
// variant="pill" (file-upload.tsx, "Завантажити інше") для перших двох
// (задача явно просить ОДИН вигляд для обох), gold — лише "Центрувати".
// Чисті Tailwind-утиліти з літеральними hex (жодного --cabinet-*, той не
// визначений у скоупі цієї сторінки) — ніякого нового globals.css тут не
// потрібно взагалі, той самий принцип, що решта пілюль цієї сторінки
// (ACTION_PILL_*/TYPE_PILL у page.tsx).
const PILL_INDIGO_BASE = "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13.5px] font-bold";
const PILL_INDIGO = `${PILL_INDIGO_BASE} border-[#C9C7F0] bg-[#EEEDFB] text-[#2E2A9A]`;
// Активний стан «Посилання» (поле URL зараз відкрите, не "є значення") —
// задача "URL field" прямо дає ці hex: залита indigo-пілюля, біла
// іконка/текст, та сама рамка-колір, що фон (не contrast-рамка, як
// ICON_BTN_ACTIVE_CLASS в іншому місці конструктора).
const PILL_INDIGO_ACTIVE = `${PILL_INDIGO_BASE} border-[#2E2A8F] bg-[#2E2A8F] text-white`;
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
  urlFieldName = "cover_image_url",
  uploadFieldName = "cover_image_file_url",
  focusXFieldName = "cover_focus_x",
  focusYFieldName = "cover_focus_y",
  previewMaxWidthPx = 420,
  showLibraryPreview = true,
  emptyText = "Обкладинку ще не додано",
  hintText,
  allowRemove = false,
  // Курс НІКОЛИ не скидав точку фокусу при зміні картинки (поведінка до
  // цієї задачі) — новий урл/завантаження просто лишає стару точку, доки
  // хтось явно не натисне "Центрувати". Сцена (стара SceneThumbnailField,
  // задача "approved design" п.2 "Keep ALL behavior unchanged") явно
  // скидала фокус на кожну зміну url/"Прибрати" — тож лише увімкнено тут.
  resetFocusOnChange = false,
  // Колонка — numeric(5,2) для обкладинки курсу (products.cover_focus_x/y,
  // той самий drag-патерн нижче, точність 0.1), АЛЕ smallint для
  // мініатюри сцени (scenes.thumbnail_focus_x/y, 0075) — ціле число 0-100,
  // Number.isInteger перевіряється на сервері (updateSceneThumbnail,
  // admin/scenes/actions.ts). roundTo=1 (дефолт, курс) лишає старий
  // формат; сцена (задача "approved design", п.2: "only wire the UI", без
  // зміни серверної дії/схеми) передає roundTo=0 — той самий drag-UI,
  // просто округлення до цілого замість 0.1, щоб значення й надалі
  // проходило Number.isInteger на сервері.
  roundTo = 1,
  // Задача-фікс "make the focus effect visible" — живий рядок прев'ю-
  // кадрувань ("Плитка"/"Картка студента") ПІД 16:9-перегляду, лише для
  // сцени (showLibraryPreview=false там): свій, інакший "Так буде в
  // бібліотеці" прев'ю курсу (showLibraryPreview=true) вже показує ефект
  // фокусу по-своєму (3:4 картка) — не дублюю тут, щоб не плодити два
  // прев'ю-ряди на одній формі курсу.
  showSceneCropPreviews = false,
  // Задача "add an optional second, wide course cover" — головний прев'ю-
  // кадр (той, де вчителька тягне маркер) тепер не завжди 16:9: widget
  // переюзаний ДРУГИЙ раз на тій самій сторінці для широкої (2.5:1)
  // обкладинки, aspectRatio inline-стилем замість жорсткого класу
  // aspect-video — дефолт 16/9 лишає старий вигляд для всіх наявних
  // викликів (курс/сцена) без змін.
  mainAspectRatio = 16 / 9,
  // Той самий принцип, що showSceneCropPreviews, але довільний список
  // міток+пропорцій замість двох жорстко заданих (TILE/STUDENT_CARD) —
  // showSceneCropPreviews і далі працює як є (підставляє свою стандартну
  // пару), cropPreviewTiles лише для НОВОГО виклику (широка обкладинка)
  // підміняє її своєю трійкою (Бібліотека/Карусель/Продовжити).
  cropPreviewTiles,
}: {
  initialCoverUrl: string | null;
  initialFocusX: number;
  initialFocusY: number;
  courseTitle?: string;
  urlFieldName?: string;
  // Курс тримає ДВА окремих поля (typed URL і щойно завантажений файл,
  // сервер (resolveCoverImageUrl) сам обирає пріоритет) — сцена має лише
  // ОДНЕ поле thumbnail_url (один resolve, без окремого "file" поля):
  // uploadFieldName=null -> FileUpload пише напряму в urlFieldName (той
  // самий onUploaded, що вже changeUrl/typed-інпут), другий hidden-інпут
  // просто не рендериться.
  uploadFieldName?: string | null;
  focusXFieldName?: string;
  focusYFieldName?: string;
  previewMaxWidthPx?: number;
  showLibraryPreview?: boolean;
  emptyText?: string;
  hintText?: string;
  allowRemove?: boolean;
  roundTo?: 0 | 1;
  resetFocusOnChange?: boolean;
  showSceneCropPreviews?: boolean;
  mainAspectRatio?: number;
  cropPreviewTiles?: { label: string; ratio: number }[];
}) {
  const [urlValue, setUrlValue] = useState(initialCoverUrl ?? "");
  // Задача "URL field" — завжди схований за замовчуванням, навіть якщо
  // значення вже є (раніше — показаний автоматично, той самий принцип,
  // що useFileOrLink/file-or-link-field.tsx, звідки й узятий був цей
  // дефолт; тут він більше НЕ застосовується, useFileOrLink сам лишається
  // без змін для своїх власних викликачів). Наявний URL і далі доступний
  // — лише за один клік на «Посилання», не видалений.
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploadedUrl, setUploadedUrl] = useState("");
  const [focus, setFocus] = useState({ x: initialFocusX, y: initialFocusY });
  const boxRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  function round(n: number): number {
    return roundTo === 0 ? Math.round(n) : round1(n);
  }

  function resetFocusIfNeeded() {
    if (resetFocusOnChange) setFocus({ x: 50, y: 50 });
  }

  function changeTypedUrl(nextUrl: string) {
    setUrlValue(nextUrl);
    resetFocusIfNeeded();
  }

  function changeUploaded(nextUrl: string) {
    // uploadFieldName=null -> одне поле на і типований, і завантажений
    // url (сцена): пишемо в urlValue напряму, другого hidden-інпуту нема.
    if (uploadFieldName === null) {
      setUrlValue(nextUrl);
    } else {
      setUploadedUrl(nextUrl);
    }
    // Задача "URL field" — "after a successful upload, do not open the
    // field and do not show the uploaded address": без цього closedForce
    // поле лишалось би відкритим (якщо вчителька раніше натиснула
    // "Посилання") і для uploadFieldName=null показало б щойно
    // завантажений R2-URL у текстовому інпуті (той пише в urlValue
    // напряму вище) — завжди закриваємо його після завантаження,
    // незалежно від того, яким був попередній стан.
    setShowUrlInput(false);
    resetFocusIfNeeded();
  }

  function removeImage() {
    setUrlValue("");
    setUploadedUrl("");
    resetFocusIfNeeded();
  }

  // Та сама пріоритетність, що resolveCoverImageUrl на сервері
  // (actions.ts): щойно завантажений файл перебиває текстовий URL.
  const previewSrc = uploadedUrl || urlValue;
  const hasCover = Boolean(previewSrc);
  const resolvedCropTiles =
    cropPreviewTiles ??
    (showSceneCropPreviews
      ? [
          { label: "Плитка", ratio: TILE_PREVIEW_RATIO },
          { label: "Картка студента", ratio: STUDENT_CARD_PREVIEW_RATIO },
        ]
      : null);

  function updateFocusFromPointer(e: ReactPointerEvent<HTMLDivElement>) {
    const box = boxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const x = clampPercent(((e.clientX - rect.left) / rect.width) * 100);
    const y = clampPercent(((e.clientY - rect.top) / rect.height) * 100);
    setFocus({ x: round(x), y: round(y) });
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
            className="relative w-full touch-none overflow-hidden rounded-lg cursor-crosshair"
            style={{ maxWidth: previewMaxWidthPx, aspectRatio: mainAspectRatio }}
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
          <div
            className="flex w-full items-center justify-center rounded-lg border border-dashed border-[#C9A24A] bg-[#FBF9F1] px-4 text-center text-sm text-[#6B6890]"
            style={{ maxWidth: previewMaxWidthPx, aspectRatio: mainAspectRatio }}
          >
            {emptyText}
          </div>
        )}

        {hasCover && showLibraryPreview && (
          <div className="flex flex-col gap-1">
            <p className="text-[12px] font-bold text-[#6B6890]">Так буде в бібліотеці</p>
            <div className="w-[150px] overflow-hidden rounded-lg border border-[#E6D3A0]">
              <div className="aspect-[3/4] w-full overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element -- те саме, довільний зовнішній/R2 URL */}
                <img
                  src={previewSrc}
                  alt=""
                  className="h-full w-full object-cover"
                  style={{ objectPosition: coverObjectPosition(focus.x, focus.y) }}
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

      {/* Задача-фікс "make the focus effect visible in the editor" —
          16:9-перегляд вище показує ВСЮ картинку без кадрування, тож рух
          точки фокусу там нічого не змінює на вигляд; ці два кадри — РЕАЛЬНІ
          пропорції місць, де кадрування відрізняється (Плитка) чи просто
          застосовується (Картка студента), той самий coverObjectPosition,
          що й самі ці компоненти (scene-drag-list.tsx/scene-thumbnail-
          image.tsx) — оновлюються одразу за focus (той самий state, що й
          маркер вище), без окремого дебаунсу/ефекту. */}
      {hasCover && resolvedCropTiles && (
        <div className="flex flex-wrap items-end gap-3">
          {resolvedCropTiles.map((tile) => (
            <div key={tile.label} className="flex flex-col items-center gap-1">
              <div
                className="overflow-clip rounded-[10px] border border-[#DDD9EE]"
                style={{ height: 56, width: Math.round(56 * tile.ratio) }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- те саме, довільний зовнішній/R2 URL */}
                <img
                  src={previewSrc}
                  alt=""
                  className="h-full w-full object-cover"
                  style={{ objectPosition: coverObjectPosition(focus.x, focus.y) }}
                />
              </div>
              <span className="text-[12px] text-[#7A789A]">{tile.label}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setShowUrlInput((v) => !v)}
          aria-pressed={showUrlInput}
          className={showUrlInput ? PILL_INDIGO_ACTIVE : PILL_INDIGO}
        >
          <Link2 size={16} aria-hidden="true" />
          Посилання
        </button>
        <FileUpload
          kind="image"
          name={uploadFieldName ?? undefined}
          variant="pill"
          label={hasCover ? "Завантажити інше" : "Завантажити"}
          onUploaded={changeUploaded}
        />
        {hasCover && (
          <button type="button" onClick={() => setFocus({ x: 50, y: 50 })} className={PILL_GOLD}>
            <Target size={16} aria-hidden="true" />
            Центрувати
          </button>
        )}
        {allowRemove && hasCover && (
          <button
            type="button"
            onClick={removeImage}
            aria-label="Прибрати картинку"
            title="Прибрати картинку"
            className={ICON_BTN_DANGER_PILL_CLASS}
          >
            <Trash2 size={16} strokeWidth={2.2} />
          </button>
        )}
      </div>

      {showUrlInput && (
        <input
          name={urlFieldName}
          value={urlValue}
          onChange={(e) => changeTypedUrl(e.target.value)}
          placeholder="Вставте адресу картинки"
          className={`${INPUT_BORDER} px-3 py-2`}
        />
      )}
      {!showUrlInput && (
        // Задача "URL field" — поле тепер СХОВАНЕ за замовчуванням завжди
        // (раніше: лише коли urlValue порожній), тож ця гілка вже НЕ
        // виняток лише для сцени (uploadFieldName=null) — без цього
        // hidden-інпуту курс (uploadFieldName="cover_image_file_url")
        // відправляв би FormData ВЗАГАЛІ без поля cover_image_url, щойно
        // вчителька жодного разу не відкрила "Посилання": resolveCoverImageUrl
        // (admin/courses/actions.ts) прочитав би formData.get("cover_image_url")
        // як null і стер би вже збережену обкладинку до null при наступному
        // звичайному "Зберегти" — звичайний текстовий інпут вище пише у
        // FormData лише поки змонтований, тому заміна потрібна завжди, не
        // лише для сцени.
        <input type="hidden" name={urlFieldName} value={urlValue} readOnly />
      )}

      {hintText && <p className="text-[12.5px] text-[#6B6890]">{hintText}</p>}

      <input type="hidden" name={focusXFieldName} value={focus.x} readOnly />
      <input type="hidden" name={focusYFieldName} value={focus.y} readOnly />
    </div>
  );
}
