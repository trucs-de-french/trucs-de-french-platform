"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useT } from "@/lib/i18n/context";
import { useSavedWords } from "@/components/dictionary/saved-words-provider";
import { validatePhraseInput } from "@/lib/cabinet/saved-words";
import { ExternalLookupLinks } from "@/components/dictionary/external-lookup-links";
import { Z_MODAL } from "@/lib/z-layers";

// Картка "Додати в словник" для тексту для читання (DELF CE, задача B) —
// НЕ PlainWordPanel (script/video слова): та має сусідні chip-и для
// розширення фрази й вчительський вокабуляр-пріоритет, тут цього немає —
// лише редагований інпут слова/фрази (вже заповнений тапнутим словом чи
// виділеним текстом), контекстне речення (авто), переклад (студент сам
// вписує, опційно) і два зовнішні посилання. saveWord/дедуп — та сама
// інфраструктура (useSavedWords, saved_words), що й скрипт/відео.
export function DelfAddWordCard({
  initialWord,
  initialContext,
  onClose,
}: {
  initialWord: string;
  initialContext: string;
  onClose: () => void;
}) {
  const { t, lang } = useT();
  const saved = useSavedWords();
  const [word, setWord] = useState(initialWord);
  const [translation, setTranslation] = useState("");
  const [definition, setDefinition] = useState("");
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Клік поза карткою закриває її — mousedown/touchstart (не click), той
  // самий принцип, що PlainWordPanel/VocabPickerDialog.
  useEffect(() => {
    function handlePointerDown(e: Event) {
      if (cardRef.current?.contains(e.target as Node)) return;
      onClose();
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onClose стабільний за формою виклику, переприв'язка на кожен рендер непотрібна
  }, []);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      onClose();
      return;
    }
    e.stopPropagation();
  }

  if (!saved) return null;

  const validation = validatePhraseInput(word);
  const error = saved.getError(validation.ok ? validation.phrase : word);
  const pending = saved.isPending(validation.ok ? validation.phrase : word);
  async function handleSave() {
    if (!validation.ok) return;
    setSaving(true);
    const result = await saved!.save({
      word: validation.phrase,
      translation: translation.trim() || null,
      translationSource: translation.trim() ? "own" : "none",
      contextFr: initialContext,
      contextUk: null,
      definition: definition.trim() || null,
    });
    setSaving(false);
    if (result.ok) {
      setJustSaved(true);
      setTimeout(onClose, 1000);
    }
  }

  return (
    <div className={`delf-reading-overlay ${Z_MODAL}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("dictionary.readingCardTitle")}
        onKeyDown={handleKeyDown}
        className="delf-reading-card"
      >
        <div className="delf-reading-card-header">
          <p className="delf-reading-card-title">{t("dictionary.readingCardTitle")}</p>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("dictionary.panelClose")}
            className="delf-reading-card-close"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {justSaved ? (
          <p className="delf-reading-card-saved">{t("dictionary.panelSavedConfirm")}</p>
        ) : (
          <>
            <label className="delf-reading-card-label" htmlFor="delf-reading-word-input">
              {t("dictionary.readingWordLabel")}
            </label>
            <input
              id="delf-reading-word-input"
              ref={inputRef}
              type="text"
              value={word}
              maxLength={80}
              onChange={(e) => setWord(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleSave();
                }
              }}
              className="delf-reading-card-input"
            />
            {!validation.ok && word.trim() && (
              <p className="delf-reading-card-error">
                {t(validation.error === "tooManyWords" ? "dictionary.phraseTooManyWords" : "dictionary.phraseTooLong")}
              </p>
            )}

            <p className="delf-reading-card-context">{t("dictionary.panelLineLabel", { line: initialContext })}</p>

            <label className="delf-reading-card-label" htmlFor="delf-reading-translation-input">
              {t("dictionary.panelTranslationLabel")}
            </label>
            <input
              id="delf-reading-translation-input"
              type="text"
              value={translation}
              maxLength={200}
              onChange={(e) => setTranslation(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleSave();
                }
              }}
              className="delf-reading-card-input"
            />
            <ExternalLookupLinks
              word={word}
              lang={lang}
              group="translation"
              className="delf-reading-card-links"
              linkClassName="delf-reading-card-link"
            />

            <label className="delf-reading-card-label" htmlFor="delf-reading-definition-input">
              {t("dictionary.definitionLabel")}
            </label>
            <textarea
              id="delf-reading-definition-input"
              value={definition}
              maxLength={2000}
              onChange={(e) => setDefinition(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Escape" && !e.nativeEvent.isComposing) e.stopPropagation();
              }}
              className="delf-reading-card-input delf-reading-card-textarea"
            />
            <p className="delf-reading-card-hint">{t("dictionary.definitionHint")}</p>
            <ExternalLookupLinks
              word={word}
              lang={lang}
              group="definition"
              className="delf-reading-card-links"
              linkClassName="delf-reading-card-link"
            />

            {error && <p className="delf-reading-card-error">{t("dictionary.saveError")}</p>}

            <div className="delf-reading-card-actions">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || pending || !validation.ok}
                className="delf-reading-card-save"
              >
                {t("dictionary.panelSave")}
              </button>
              <button type="button" onClick={onClose} className="delf-reading-card-cancel">
                {t("dictionary.panelCancel")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
