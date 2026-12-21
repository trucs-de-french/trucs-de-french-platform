"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { LABEL_TEXT, HINT_TEXT } from "@/lib/typography-styles";
import { INPUT_BORDER } from "@/lib/input-styles";

export type LangTitleDescValue = {
  titleUk: string;
  titleFr: string;
  titleEn: string;
  descriptionUk: string;
  descriptionFr: string;
  descriptionEn: string;
};

type Lang = "uk" | "fr" | "en";
const LANG_LABEL: Record<Lang, string> = { uk: "UK", fr: "FR", en: "EN" };

// Перемикач мови титулу/опису блоку чи підрозділу — .admin-pill (ТОЙ
// САМИЙ клас, що level-ui-lang-fields.tsx), лише UK обов'язковий (решта
// полів optional, порожнє fr/en падає на uk на студентській стороні,
// skillText-подібний принцип). withDescription=false — для секцій (лише
// назва, без опису).
export function LangTitleDescFields({
  value,
  onChange,
  withDescription,
  idPrefix,
}: {
  value: LangTitleDescValue;
  onChange: (next: LangTitleDescValue) => void;
  withDescription: boolean;
  idPrefix: string;
}) {
  const [lang, setLang] = useState<Lang>("uk");

  const titleKey = (lang === "uk" ? "titleUk" : lang === "fr" ? "titleFr" : "titleEn") as keyof LangTitleDescValue;
  const descKey = (
    lang === "uk" ? "descriptionUk" : lang === "fr" ? "descriptionFr" : "descriptionEn"
  ) as keyof LangTitleDescValue;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {(["uk", "fr", "en"] as const).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLang(l)}
            aria-pressed={lang === l}
            className="admin-pill admin-pill--level"
          >
            <Check size={14} strokeWidth={3.2} className="admin-pill-check" aria-hidden="true" />
            {LANG_LABEL[l]}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={`${idPrefix}-title-${lang}`} className={LABEL_TEXT}>
          Назва{lang === "uk" ? " (обов'язково)" : ""}
        </label>
        <input
          id={`${idPrefix}-title-${lang}`}
          value={value[titleKey]}
          onChange={(e) => onChange({ ...value, [titleKey]: e.target.value })}
          className={`${INPUT_BORDER} px-3 py-2`}
        />
      </div>

      {withDescription && (
        <div className="flex flex-col gap-1">
          <label htmlFor={`${idPrefix}-desc-${lang}`} className={LABEL_TEXT}>
            Опис
          </label>
          <textarea
            id={`${idPrefix}-desc-${lang}`}
            value={value[descKey]}
            onChange={(e) => onChange({ ...value, [descKey]: e.target.value })}
            rows={2}
            className={`${INPUT_BORDER} px-3 py-2`}
          />
        </div>
      )}

      {lang !== "uk" && <p className={HINT_TEXT}>Якщо порожньо, студент побачить українську</p>}
    </div>
  );
}
