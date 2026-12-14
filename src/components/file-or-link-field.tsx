"use client";

import { useState, type ReactNode } from "react";
import { Link2 } from "lucide-react";
import { FileUpload } from "./file-upload";
import { ImageFocusButton } from "./image-focus-button";
import { INPUT_BORDER } from "@/lib/input-styles";
import { ICON_BUTTON, ICON_BUTTON_ACTIVE } from "@/lib/button-styles";

// tone — опційний, за замовчуванням "default" (ICON_BUTTON, прозорий,
// indigo лише при hover/ICON_BUTTON_ACTIVE) — усі наявні виклики лишаються
// без змін. "tinted" — задача "approved mockup"/задача-фікс "compact
// sizes" (сторінка сцени, vocab-item-row.tsx, єдиний споживач): завжди
// залита indigo-тінь плитка 30x30/radius10 (#EEEDFB/border #C9C7F0/text
// #2E2A9A), не лише активний стан — літеральні hex тут (не імпорт зі
// scene-edit-styles.ts), щоб цей спільний компонент і надалі не залежав
// від route-специфічного модуля.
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

const TINTED_ICON_BTN_CLASS =
  "flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[10px] border border-[#C9C7F0] bg-[#EEEDFB] text-[#2E2A9A] hover:bg-[#e4e2f9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4540C8]";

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
  const linkBtnClassName =
    tone === "tinted" ? TINTED_ICON_BTN_CLASS : `${ICON_BUTTON} ${hasValue ? ICON_BUTTON_ACTIVE : ""}`;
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
        <Link2 size={tone === "tinted" ? 15 : 20} />
      </button>
      {props.mode === "controlled" ? (
        <FileUpload kind={props.kind} variant={uploadVariant} onUploaded={props.onChange} />
      ) : (
        <FileUpload kind={props.kind} variant={uploadVariant} name={props.uploadName} />
      )}
      {props.mode === "controlled" && props.kind === "image" && props.allowFocus && props.value && (
        <ImageFocusButton value={props.value} onChange={props.onChange} />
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
