"use client";

import { useState, type ReactNode } from "react";
import { Link2 } from "lucide-react";
import { FileUpload } from "./file-upload";
import { ImageFocusButton } from "./image-focus-button";
import { INPUT_BORDER } from "@/lib/input-styles";
import { ICON_BUTTON, ICON_BUTTON_ACTIVE } from "@/lib/button-styles";
import { ICON_BTN_CLASS, ICON_BTN_ACTIVE_CLASS } from "@/app/admin/courses/[id]/icon-button-style";

// tone — опційний, за замовчуванням "default" (ICON_BUTTON, прозорий,
// indigo лише при hover/ICON_BUTTON_ACTIVE) — усі наявні виклики лишаються
// без змін. "tinted" — задача "unified icon-only button style" (увесь
// курс-конструктор /admin/courses/[id]/**): спільний ICON_BTN_CLASS/
// ICON_BTN_ACTIVE_CLASS (icon-button-style.ts) — активний стан тепер саме
// "поле URL зараз відкрите" (showUrl), а не "значення вже задане".
// Єдиний виклик ПОЗА цим route (/admin/courses/new/page.tsx) tone
// взагалі не передає — лишається на "default", нуль змін.
type FileOrLinkTone = "default" | "tinted";

type FileOrLinkFieldProps =
  | {
      kind: "image" | "audio";
      placeholder?: string;
      // Контрольований варіант — значення живе в React-стані викликача
      // (напр. vocab-item у пам'яті, картка flip_cards тощо), той самий
      // принцип, що onUploaded= у FileUpload.
      mode: "controlled";
      value: string;
      onChange: (value: string) => void;
      // Показує кнопку-хрестик "точка фокусу" (лише kind: "image") — вмикати
      // ЛИШЕ там, де ця сама картинка згодом рендериться як object-cover
      // мініатюра студенту (letter_gaps, image_match тощо); там, де картинка
      // показується цілком (TaskMedia, статті) — не вмикати, фокус нема чим
      // застосувати.
      allowFocus?: boolean;
      // Задача "option row" (multiple_choice/listening) — кнопка точки
      // фокусу лишається ВИДИМОЮ завжди (не зникає/з'являється разом із
      // картинкою, рядок не "стрибає"), лише DISABLED (40% opacity), поки
      // картинки немає. За замовчуванням false — жоден інший виклик
      // allowFocus не передає, лишається старою поведінкою (кнопка
      // взагалі не рендериться без картинки).
      focusAlwaysVisible?: boolean;
      tone?: FileOrLinkTone;
    }
  | {
      kind: "image" | "audio";
      placeholder?: string;
      // Форма-поле — значення читає сервер напряму з FormData при сабміті
      // (напр. cover_image_url), той самий принцип, що name= у FileUpload;
      // uploadName — окреме приховане поле файлу (сервер сам вирішує
      // пріоритет файл/URL, як і зараз).
      mode: "name";
      urlName: string;
      uploadName: string;
      defaultValue?: string;
      tone?: FileOrLinkTone;
    };

// Примітив: дві icon-only кнопки (Link2 — тоглить видимість поля прямого
// URL; Paperclip/FileUpload — відкриває завантаження файлу) окремо від
// самого поля URL — повертає обидва шматки JSX окремо, щоб викликач міг
// розмістити іконки в ОДНОМУ рядку (напр. поруч із кнопкою "видалити" цього
// елемента), а поле URL/прев'ю — в іншому. Стан "показано/сховано" (showUrl)
// живе тут ОДИН раз, а не дублюється в кожному з місць виклику.
//
// showUrl за замовчуванням = true, якщо значення вже заповнене (щоб не
// ховати наявні дані за зайвим кліком), інакше false.
export function useFileOrLink(props: FileOrLinkFieldProps): { icons: ReactNode; input: ReactNode } {
  const initialValue = props.mode === "controlled" ? props.value : (props.defaultValue ?? "");
  const [showUrl, setShowUrl] = useState(() => Boolean(initialValue));
  // "Значення вже прикріплене" — для controlled живе з реактивного
  // props.value (посилання/картинка/аудіо, уже записане в стан батька), для
  // mode="name" (неконтрольоване поле) лишається початковим значенням при
  // монтуванні — той самий компроміс, що вже showUrl вище.
  const hasValue = props.mode === "controlled" ? Boolean(props.value) : Boolean(initialValue);
  const tone = props.tone ?? "default";
  // Задача "unified icon-only button style" — тон "tinted" (увесь курс-
  // конструктор) рахує "активний" стан від showUrl (поле URL зараз
  // відкрите), не від hasValue — "default"-тон (єдиний виклик поза цим
  // route, admin/courses/new/page.tsx) лишається РІВНО тим самим, що й
  // був: ICON_BUTTON_ACTIVE, коли значення вже задане.
  const linkBtnClassName =
    tone === "tinted"
      ? showUrl
        ? ICON_BTN_ACTIVE_CLASS
        : ICON_BTN_CLASS
      : `${ICON_BUTTON} ${hasValue ? ICON_BUTTON_ACTIVE : ""}`;
  const uploadVariant = tone === "tinted" ? "icon-tinted-sm" : "icon";

  const icons = (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => setShowUrl((v) => !v)}
        aria-label={showUrl ? "Сховати поле посилання" : "Вставити посилання"}
        title={showUrl ? "Сховати посилання" : "Вставити посилання"}
        className={linkBtnClassName}
      >
        <Link2 size={tone === "tinted" ? 16 : 20} strokeWidth={tone === "tinted" ? 2.2 : undefined} />
      </button>
      {props.mode === "controlled" ? (
        <FileUpload kind={props.kind} variant={uploadVariant} onUploaded={props.onChange} />
      ) : (
        <FileUpload kind={props.kind} variant={uploadVariant} name={props.uploadName} />
      )}
      {props.mode === "controlled" &&
        props.kind === "image" &&
        props.allowFocus &&
        (props.focusAlwaysVisible || props.value) && (
          <ImageFocusButton
            value={props.value}
            onChange={props.onChange}
            tone={tone}
            disabled={props.focusAlwaysVisible ? !props.value : undefined}
          />
        )}
    </div>
  );

  const input = showUrl ? (
    props.mode === "controlled" ? (
      <input
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        placeholder={props.placeholder ?? "Посилання на файл"}
        className={`${INPUT_BORDER} px-2 py-2 text-sm`}
      />
    ) : (
      <input
        name={props.urlName}
        defaultValue={props.defaultValue ?? ""}
        placeholder={props.placeholder ?? "Посилання на файл"}
        className={`${INPUT_BORDER} px-2 py-2 text-sm`}
      />
    )
  ) : null;

  return { icons, input };
}

// Тонка обгортка над useFileOrLink для місць БЕЗ сусідньої кнопки видалення
// (напр. обкладинка курсу) — іконки й поле рендеряться одне під одним, як і
// раніше.
export function FileOrLinkField(props: FileOrLinkFieldProps) {
  const { icons, input } = useFileOrLink(props);
  return (
    <div className="flex flex-col gap-1">
      {icons}
      {input}
    </div>
  );
}
