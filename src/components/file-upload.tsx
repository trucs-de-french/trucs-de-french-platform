"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Paperclip, Image as ImageIcon, Volume2 } from "lucide-react";
import { ICON_BUTTON } from "@/lib/button-styles";
import { ICON_BTN_BASE } from "@/app/admin/courses/[id]/icon-button-style";
import {
  uploadPillVisual,
  ICON_PHASE_COLOR,
  UPLOAD_PILL_IDLE_CLASS,
  UPLOAD_PILL_SUCCESS_REVERT_MS,
  UPLOAD_UPLOADING_LABEL,
  UPLOAD_ERROR_LABEL,
  type UploadPillPhase,
} from "@/lib/upload-pill-style";

type UploadKind = "audio" | "image" | "html" | "media" | "subtitle";

const ACCEPT_BY_KIND: Record<UploadKind, string> = {
  audio: "audio/*",
  image: "image/*",
  html: ".html,.htm",
  // "media" (аудіо або відео, напр. phonetics) — той самий R2-бакет, що
  // "audio" (r2-upload-url/route.ts): нова окрема інфраструктура для відео
  // не потрібна, бакет не має значення для відтворення (лише зберігання).
  media: "audio/*,video/*",
  // "subtitle" — WebVTT-файли FR/UA для VideoPlayer (власного плеєра файлів
  // "file"), той самий бакет, що "media"/"audio" — лише ще один тип об'єкта
  // для зберігання, окрема інфраструктура не потрібна.
  subtitle: ".vtt,text/vtt",
};

const LABEL_BY_KIND: Record<UploadKind, string> = {
  audio: "📎 Завантажити аудіо",
  image: "📎 Завантажити зображення",
  html: "📎 Завантажити HTML-гру",
  media: "📎 Завантажити аудіо/відео",
  subtitle: "📎 Завантажити .vtt",
};

// Лише variant="icon" — коли поруч на одному рядку є і картинка, і аудіо
// (напр. letter_gaps), однакова скрепка для обох робила пари нерозрізненими
// без кліку. Link2 (посилання) лишається спільним для всіх kind — це
// універсальна дія, не специфічна для типу файлу.
const ICON_BY_KIND: Record<UploadKind, typeof Paperclip> = {
  audio: Volume2,
  image: ImageIcon,
  html: Paperclip,
  media: Volume2,
  subtitle: Paperclip,
};

// Лише для kind="html" — самодостатня гра/вправа, не файл довільного
// розміру: кілька МБ вистачає навіть з інлайновими стилями/скриптами.
// audio/image свідомо БЕЗ ліміту тут — не чіпаю наявну поведінку.
const MAX_HTML_BYTES = 5 * 1024 * 1024;

// ----------------------------------------------------------------------------
// Дедуплікація завантажень (content-addressed R2): для файлів ≤100 МБ тут
// рахується SHA-256 і надсилається серверу разом із запитом на presigned
// URL (route.ts кладе об'єкт під ключ "<hash>.<ext>"). Якщо такий файл уже
// є в R2 — сервер повертає exists:true й PUT не виконується взагалі. Для
// файлів >100 МБ (відео) хешування свідомо пропускається — лишається
// стара поведінка (випадковий ключ, завжди новий upload).
// ----------------------------------------------------------------------------
const HASH_SIZE_LIMIT_BYTES = 100 * 1024 * 1024;

async function sha256Hex(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// variant="button" — єдиний варіант БЕЗ кольорової "пілюлі" курс-
// конструктора (indigo/#EEEDFB): чистий текстовий лейбл на нейтральному
// фоні з власними dark:-класами (ICON_BUTTON-подібний старіший вигляд,
// не "approved design" пілюля). Задача "upload pills" прямо описує КОЛЬОРИ
// лише для пілюлі/іконок (indigo/зелений/теплий) — цей варіант лишається
// на своїй наявній нейтральній/зеленій/червоній Tailwind-палітрі замість
// нових літеральних hex, щоб не вигадувати для нього кольори, яких задача
// не дає; стан (uploading/success/error) і ЙОГО все одно відображає —
// лише своїми власними, вже наявними відтінками.
function isPillFamily(variant: string): boolean {
  return variant !== "button";
}

// Два режими виводу результату — не через два окремі компоненти, а через
// два опційні пропи:
// - `name` — прихований <input>, для полів, які сервер читає напряму з
//   FormData при сабміті (task_image_url, cover_image_url тощо).
// - `onUploaded` — callback, для полів УСЕРЕДИНІ масиву в React-стані
//   (варіанти multiple_choice, картки flip_cards тощо) — там немає
//   окремого named form-field, весь масив серіалізується в один JSON при
//   сабміті, тож URL потрібно записати прямо в стан батьківського
//   компонента, а не в прихований input.
export function FileUpload({
  kind,
  name,
  onUploaded,
  variant = "button",
  label,
}: {
  kind: UploadKind;
  name?: string;
  // contentType — лише фактично завантажений MIME (напр. "video/mp4"), для
  // викликачів, яким потрібно визначити audio/video за фактом файлу
  // (phonetics-fields.tsx) — необов'язковий 2-й аргумент, існуючі виклики
  // з (url) => ... лишаються сумісними без змін.
  onUploaded?: (url: string, contentType?: string) => void;
  // "icon" — компактний тригер (скрепка, без тексту) для розміщення в
  // одному рядку поруч з іншим полем (напр. URL картинки словника) — той
  // самий icon-only рецепт, що вже Copy/Trash2 по платформі. "pill" —
  // задача "cover thumbnail with a focus point": іконка+підпис в одному
  // рядку, власний готовий вигляд пілюлі — "Завантажити інше". "icon-
  // tinted" — задача "the scene edit page, approved design" (курс-
  // конструктор, admin/courses/[id]/scenes/[sceneId]/**): той самий
  // icon-only розмір/роль, що "icon", лише 40px/radius 12px/indigo-тінт
  // замість прозорого ICON_BUTTON — опційний варіант, "icon" лишається
  // дефолтним прозорим виглядом для решти сайту без жодної зміни.
  // "icon-tinted-sm" — задача-фікс "vocab row, all controls in one
  // line": той самий indigo-тінт, що "icon-tinted", лише 30px/radius
  // 10px/іконка 15px — ОКРЕМИЙ варіант, не зміна розміру "icon-tinted"
  // (той і далі 40px для своїх наявних викликів — scene-video-fields.tsx/
  // add-link-form.tsx/content-block-fields.tsx, поза скоупом цієї
  // задачі). За замовчуванням "button" — усі наявні виклики лишаються
  // без змін.
  variant?: "button" | "icon" | "icon-tinted" | "icon-tinted-sm" | "pill";
  // Підпис для variant="pill" (замінює LABEL_BY_KIND, той лишається
  // емодзі-підписом для variant="button", незмінним).
  label?: string;
}) {
  const [status, setStatus] = useState<"idle" | "hashing" | "uploading" | "done" | "error">("idle");
  const [uploadedUrl, setUploadedUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  // Показується одноразово через title/aria-label пілюлі в стані success,
  // коли сервер відповів exists:true (файл не вантажився повторно) — не
  // окремий блокуючий стан, зникає сам при наступному завантаженні через
  // цей самий компонент.
  const [dedupNotice, setDedupNotice] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  // Таймер авто-повернення success -> idle (~3с, задача "Success...
  // returns to the normal state") — у ref, не стан: сам таймаут не
  // впливає на рендер, лише setStatus за 3с; чиститься і на unmount, і на
  // початку КОЖНОГО нового завантаження (щоб пізній таймер від
  // попереднього успіху не скинув щойно почату нову спробу назад в idle).
  const revertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearRevertTimer() {
    if (revertTimerRef.current) {
      clearTimeout(revertTimerRef.current);
      revertTimerRef.current = null;
    }
  }

  useEffect(() => clearRevertTimer, []);

  async function handleFileChange(file: File) {
    clearRevertTimer();

    // Базова перевірка типу файлу — лише для html: не даємо завантажити
    // щось інше під виглядом .html. Розширення файлу — надійніший сигнал,
    // ніж file.type (браузер часто повертає порожній/сторонній MIME для
    // локальних .html на macOS). Аудіо/картинка — без цієї перевірки, як
    // і раніше.
    if (kind === "html" && !/\.html?$/i.test(file.name)) {
      setStatus("error");
      setErrorMessage("Очікується файл .html");
      return;
    }
    if (kind === "html" && file.size > MAX_HTML_BYTES) {
      setStatus("error");
      setErrorMessage(`Файл завеликий (максимум ${MAX_HTML_BYTES / (1024 * 1024)} МБ)`);
      return;
    }

    setErrorMessage("");
    setDedupNotice(false);
    setFileName(file.name);

    // Для html/subtitle — завжди фіксований MIME, а не file.type (браузери
    // часто повертають порожній/сторонній тип для локальних .html/.vtt) —
    // гарантує збіг підписаного й фактичного Content-Type незалежно від
    // того, що визначив браузер/ОС.
    const declaredContentType =
      kind === "html" ? "text/html" : kind === "subtitle" ? "text/vtt" : file.type || "application/octet-stream";

    try {
      let hash: string | undefined;
      if (file.size <= HASH_SIZE_LIMIT_BYTES) {
        setStatus("hashing");
        hash = await sha256Hex(file);
      }

      setStatus("uploading");

      const prepRes = await fetch("/api/r2-upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          contentType: declaredContentType,
          kind,
          size: file.size,
          hash,
        }),
      });
      const prep = (await prepRes.json()) as {
        uploadUrl?: string;
        publicUrl?: string;
        contentType?: string;
        exists?: boolean;
        checksumSha256Base64?: string;
        error?: string;
      };
      if (!prepRes.ok || !prep.publicUrl) {
        setStatus("error");
        setErrorMessage(prep.error ?? "Не вдалося підготувати завантаження");
        return;
      }

      if (prep.exists) {
        setUploadedUrl(prep.publicUrl);
        onUploaded?.(prep.publicUrl, declaredContentType);
        setDedupNotice(true);
        setStatus("done");
        revertTimerRef.current = setTimeout(() => setStatus("idle"), UPLOAD_PILL_SUCCESS_REVERT_MS);
        return;
      }

      if (!prep.uploadUrl) {
        setStatus("error");
        setErrorMessage("Не вдалося підготувати завантаження");
        return;
      }

      // contentType — саме те значення, яке сервер щойно використав для
      // підпису URL (не file.type напряму) — гарантує точний збіг між
      // підписом і фактичним запитом. x-amz-checksum-sha256 — лише коли
      // сервер підписав саме цей заголовок (route.ts, лише для kind із
      // CORS AllowedHeaders, що вже дозволяє довільні заголовки) —
      // SignedHeaders мають буквально збігтися з реально надісланими.
      const uploadRes = await fetch(prep.uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": prep.contentType ?? declaredContentType,
          ...(prep.checksumSha256Base64 ? { "x-amz-checksum-sha256": prep.checksumSha256Base64 } : {}),
        },
        body: file,
      });
      if (!uploadRes.ok) {
        setStatus("error");
        setErrorMessage(`R2 повернув помилку (${uploadRes.status})`);
        return;
      }

      setUploadedUrl(prep.publicUrl);
      onUploaded?.(prep.publicUrl, declaredContentType);
      setStatus("done");
      revertTimerRef.current = setTimeout(() => setStatus("idle"), UPLOAD_PILL_SUCCESS_REVERT_MS);
    } catch (error) {
      setStatus("error");
      setErrorMessage(error instanceof Error ? error.message : "Невідома помилка мережі");
    }
  }

  const busy = status === "hashing" || status === "uploading";
  const phase: UploadPillPhase | null = busy ? "busy" : status === "done" ? "success" : status === "error" ? "error" : null;
  const pillFamily = isPillFamily(variant);
  const visual = phase ? uploadPillVisual(phase) : null;
  const IdleIcon = ICON_BY_KIND[kind];
  const DisplayIcon = visual?.icon ?? IdleIcon;

  // Текст пілюлі — uploading/error замінюють лейбл, success лишає його
  // БЕЗ ЗМІН (задача, п. "Success... the label stays unchanged"), idle —
  // звичайний лейбл за замовчуванням.
  const idleLabel = variant === "pill" ? (label ?? LABEL_BY_KIND[kind]) : LABEL_BY_KIND[kind];
  const displayLabel = phase === "busy" ? UPLOAD_UPLOADING_LABEL : phase === "error" ? UPLOAD_ERROR_LABEL : idleLabel;

  // title/aria-label для icon-only варіантів — той самий текст, що лейбл
  // пілюлі показав би, лише як підказка (іконка сама по собі тексту не
  // має) + ім'я файлу під час завантаження, дедуп-примітка при успіху.
  const iconTitle =
    phase === "busy"
      ? `${UPLOAD_UPLOADING_LABEL} «${fileName}»`
      : phase === "error"
        ? UPLOAD_ERROR_LABEL
        : phase === "success" && dedupNotice
          ? "Файл уже є у сховищі, повторно не завантажено"
          : LABEL_BY_KIND[kind];

  const pillStateClassName =
    pillFamily && visual ? visual.className : pillFamily ? UPLOAD_PILL_IDLE_CLASS : "";
  const buttonStateTextClass =
    phase === "success"
      ? "text-green-600 dark:text-green-400"
      : phase === "error"
        ? "text-red-600 dark:text-red-400"
        : "text-neutral-700 dark:text-neutral-300";

  return (
    // relative — задача-баг "cover upload scrolls the shell root":
    // .sr-only (нижче) — position:absolute БЕЗ top/left, тож без
    // позиціонованого предка браузер рахує його "статичну позицію"
    // відносно НАЙБЛИЖЧОГО positioned-предка в усьому дереві, а не тут —
    // на courses/[id] це .admin-shell-fixed (position:fixed, єдиний
    // такий предок аж до кореня), тож невидимий 1×1px інпут розтягував
    // scrollable-overflow САМЕ кореня на всю (нерозгорнуту) висоту
    // сторінки; focus() на ньому (нативна поведінка після вибору файлу)
    // скролив цей корінь, тягнучи за собою ввесь shell. relative тут —
    // чисто поведінкове (без offset, нуль візуальних змін для будь-якого
    // іншого виклику FileUpload) — робить ЦЮ обгортку containing block,
    // інпут більше не "бачить" жодного предка далі.
    <div className="relative flex flex-col gap-1">
      {/* sr-only, не hidden — приховано лише візуально, лишається доступним
          з клавіатури/скрінрідера. <label htmlFor> відкриває системний
          діалог вибору файлу без жодного JS — стандартна HTML-поведінка,
          що не спрацьовує лише коли сам input вимкнений (status
          "uploading"), тому лейбл нижче додатково притлумлений тоді ж.
          Клік по лейблу в стані error так само відкриває діалог заново —
          це й є "click starts a new attempt" із задачі, без окремої
          кнопки "Спробувати ще раз". */}
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPT_BY_KIND[kind]}
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFileChange(file);
        }}
        className="sr-only"
      />
      <label
        htmlFor={inputId}
        title={variant === "icon" || variant === "icon-tinted" || variant === "icon-tinted-sm" ? iconTitle : undefined}
        aria-label={
          variant === "icon" || variant === "icon-tinted" || variant === "icon-tinted-sm" ? iconTitle : undefined
        }
        // variant="icon" — inline style, не клас: Tailwind-утиліти з
        // однаковою специфічністю (text-[#3b36c4] з ICON_BUTTON проти
        // кольору стану тут) перебивають одна одну за порядком генерації
        // в stylesheet, не за порядком класів у className — inline style
        // ґарантовано виграє незалежно від цього.
        style={variant === "icon" && phase ? { color: ICON_PHASE_COLOR[phase] } : undefined}
        className={
          variant === "icon"
            ? `${ICON_BUTTON} ${busy ? "pointer-events-none opacity-35" : "cursor-pointer"}`
            : variant === "icon-tinted"
              ? `flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ${pillStateClassName} hover:bg-[#e4e2f9] ${
                  busy ? "pointer-events-none opacity-35" : "cursor-pointer"
                }`
              : variant === "icon-tinted-sm"
                ? `${ICON_BTN_BASE} ${pillStateClassName} hover:bg-[#E4E2F8] ${busy ? "pointer-events-none opacity-35" : "cursor-pointer"}`
                : variant === "pill"
                  ? `inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-bold ${pillStateClassName} ${
                      busy ? "pointer-events-none opacity-50" : "cursor-pointer"
                    }`
                  : `w-fit rounded-md bg-neutral-100 px-3 py-1.5 text-sm hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 ${buttonStateTextClass} ${
                      busy ? "pointer-events-none opacity-50" : "cursor-pointer"
                    }`
        }
      >
        {variant === "icon" || variant === "icon-tinted" || variant === "icon-tinted-sm" ? (
          <DisplayIcon
            size={variant === "icon-tinted" ? 18 : variant === "icon-tinted-sm" ? 16 : 20}
            strokeWidth={variant === "icon-tinted-sm" ? 2.2 : undefined}
            className={visual?.spin ? "motion-safe:animate-spin" : undefined}
          />
        ) : variant === "pill" ? (
          <>
            <DisplayIcon size={16} aria-hidden="true" className={visual?.spin ? "motion-safe:animate-spin" : undefined} />
            {displayLabel}
          </>
        ) : (
          displayLabel
        )}
      </label>
      {status === "error" && errorMessage && (
        <p className="text-xs text-red-600 dark:text-red-400">{errorMessage}</p>
      )}
      {/* Лише в режимі name= — у режимі onUploaded= прихований input не
          потрібен, URL уже записаний у стан батьківського компонента. */}
      {name && (
        <input type="hidden" name={name} value={uploadedUrl} readOnly />
      )}
    </div>
  );
}
