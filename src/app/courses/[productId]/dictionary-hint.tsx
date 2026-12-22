"use client";

import { useEffect, useId, useState } from "react";
import { Lightbulb, X, Plus } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";

// Підказка про словник над секціями CO/CE/PE/PO (задача "restyle the
// skill info line and add a dictionary hint") — на відміну від
// dict-hint.tsx (sessionStorage, per-scene, з'являється знову в кожній
// сцені/вкладці), ця підказка ПЕРСИСТЕНТНА per-student: раз закрита —
// лишається закритою на всіх майбутніх візитах, доки студент сам не
// натисне пілюлю знову (що НЕ знімає прапорець — "opening again does not
// clear the flag"). Звідси localStorage (не sessionStorage) з per-user
// ключем, а не спільний модульний стор.
//
// Стан піднятий у хук, а не всередину одного компонента: пілюля живе в
// .delf-skill-info-row (справа від чипів), картка — повноширинним
// сусідом ПІСЛЯ цього flex-рядка ("rendered in normal flow directly
// under the info line"), тож рендерити обидва з одного Fragment-кореня
// (як було в першій версії) поклало б картку flex-айтемом усередині
// самого рядка замість рядка нижче нього.
function storageKey(userId: string | null): string {
  return `delf-dictionary-hint-closed:${userId ?? "anon"}`;
}

export function useDictionaryHint(userId: string | null) {
  const panelId = useId();
  // SSR і перший клієнтський рендер завжди "закрито" (однаково на обох,
  // без mismatch) — ефект нижче читає localStorage ПІСЛЯ монтування і
  // відкриває, якщо прапорець ще не стояв (перший візит).
  const [open, setOpen] = useState(false);
  const key = storageKey(userId);

  useEffect(() => {
    try {
      if (localStorage.getItem(key) !== "1") setOpen(true);
    } catch {
      // localStorage недоступний (приватний режим тощо) — підказка
      // лишається закритою; студент і так може відкрити її пілюлею.
    }
  }, [key]);

  function close() {
    setOpen(false);
    try {
      localStorage.setItem(key, "1");
    } catch {
      // Без localStorage прапорець просто не переживе цей візит.
    }
  }

  function toggle() {
    if (open) close();
    else setOpen(true);
  }

  return { open, toggle, close, panelId };
}

export function DictionaryHintPill({
  lang,
  open,
  onToggle,
  panelId,
}: {
  lang: UiLang;
  open: boolean;
  onToggle: () => void;
  panelId: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={panelId}
      onClick={onToggle}
      className={`delf-dict-hint-pill ${open ? "delf-dict-hint-pill--open" : ""}`}
    >
      <Lightbulb size={16} aria-hidden="true" className="delf-dict-hint-pill-icon" />
      <span>{t(lang, "delf.testPage.dictHintPill")}</span>
    </button>
  );
}

export function DictionaryHintCard({
  lang,
  panelId,
  onClose,
}: {
  lang: UiLang;
  panelId: string;
  onClose: () => void;
}) {
  return (
    <div id={panelId} className="delf-dict-hint-card">
      <span className="delf-dict-hint-badge">
        <Lightbulb size={20} aria-hidden="true" />
      </span>
      <div className="delf-dict-hint-middle">
        <p className="delf-dict-hint-title">{t(lang, "delf.testPage.dictHintTitle")}</p>
        <p className="delf-dict-hint-body">{t(lang, "delf.testPage.dictHintBody")}</p>
        <div className="delf-dict-hint-example" aria-hidden="true">
          <p className="delf-dict-hint-example-sentence">
            Vous organisez une <span className="delf-dict-hint-example-word">journée</span> en plein air.
          </p>
          <span className="delf-dict-hint-add-chip">
            <Plus size={12} aria-hidden="true" />
            {t(lang, "delf.testPage.dictHintAddToDictionary")}
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t(lang, "delf.testPage.dictHintCloseAria")}
        className="delf-dict-hint-close"
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
