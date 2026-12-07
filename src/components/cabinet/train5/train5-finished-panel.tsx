"use client";

// Екран результатів "Тренування 5 хв" (крок 4) — замінює тимчасову
// панель (крок 3): той самий вигляд, що екран результатів "Тренувати
// мої слова" (train-play-view.tsx, рядки ~373-488 ДО винесення
// спільних частин — commits c00efa6/d8f3115/62bd874) — великий рахунок
// без відсотків, заохочувальне речення (той самий accuracyBand), пілюлі
// розбивки за типом і плитки "Слова для повторення" (TrainResultsBreakdown/
// TrainResultsReviewSection, train-results-shared.tsx — ТЕ САМЕ, що тепер
// і train-play-view.tsx використовує, не копія). Додатково лише тут:
// секція "Додати до словника" для mistake-слів без savedWordId (задача,
// п.5) — word-training немає цього джерела слів узагалі.
//
// Кнопки (задача, п.4) — РІВНО ті самі класи, що word-training
// (.cabinet-btn-primary/.train-cta-secondary/.train-cta-button), обидва
// РЕАЛЬНІ <button>, не <a> (попередня версія лишала "До кабінету" як
// <a href>, inline-елемент, що ігнорує width/min-height з .train-cta-
// button — одна з причин завеликих/кривих пілюль зі скріншота). Зовнішня
// обгортка несе клас .train-results (не лише .train-play-summary, як
// попередня версія) — САМЕ ВІН дає container-type:inline-size, без
// якого @container-правила .train-results-secondary-row (рядок/
// стовпець залежно від ШИРИНИ ЦІЄЇ панелі, не вікна) резолвились проти
// якогось ІНШОГО, ширшого предка-контейнера — друга й головна причина
// бага зі скріншота (ряд кнопок форсувався замість стовпця на вузькому
// телефоні, "До кабінету" переносилось на 2 рядки в половині ширини).
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Check } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import { accuracyBand, buildTypeBreakdown, type QuestionType } from "@/lib/cabinet/word-training-session";
import { selectAddableMistakeWords, type Train5AddableWord, type Train5Word } from "@/lib/cabinet/train5-session";
import {
  countsAsRemaining,
  isNotYetAdded,
  resolveAdd,
  resolveUndo,
  startAdd,
  startUndo,
  type AddWordState,
} from "@/lib/cabinet/train5-add-word-state";
import { ENCOURAGEMENT_KEY, TrainResultsBreakdown, TrainResultsReviewSection } from "@/components/cabinet/dictionary/train-results-shared";
import { removeWord, saveWord } from "@/app/cabinet/dictionary/actions";

type SaveState = "idle" | "saving" | "error" | "saved";

// Задача "icon still tiny, trace the real size" — звичайний
// lucide BookmarkPlus (viewBox 0 0 24 24) сам НЕ заповнює свій квадрат
// (вузька стрічка-закладка з великими порожніми полями зверху/з боків
// усередині власного viewBox) — навіть 24px-бокс давав видиму чорнильну
// частину заледве 55-60% від боксу. Тут — ТІ САМІ шляхи (скопійовано з
// node_modules/lucide-react/dist/esm/icons/bookmark-plus.mjs, нічого не
// вигадано), лише viewBox обрізаний до "4 2 16 20" (ink-box самої
// стрічки, той самий прийом, що задача прямо просить) — той самий
// глиф, без порожніх полів навколо, тож явний розмір svg (CSS нижче)
// тепер дорівнює РЕАЛЬНІЙ видимій чорнильній частині, не контейнеру
// навколо неї. Лише для телефонного варіанта (-phone); desktop/tablet
// лишається звичайним lucide Bookmark (wide), без змін.
function BookmarkPlusCropped({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="4 2 16 20"
      width={18}
      height={22}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ overflow: "visible" }}
    >
      <path d="M12 7v6" />
      <path d="M15 10H9" />
      <path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z" />
    </svg>
  );
}

export function Train5ResultsPanel({
  lang,
  results,
  saveState,
  onRetrySave,
  onAgain,
}: {
  lang: UiLang;
  results: { word: Train5Word; type: QuestionType; correct: boolean }[];
  saveState: SaveState;
  onRetrySave: () => void;
  onAgain: () => void;
}) {
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const correctCount = results.filter((r) => r.correct).length;
  const total = results.length;
  const band = accuracyBand(correctCount, total);
  const breakdown = buildTypeBreakdown(results);
  const wrongWords = results
    .filter((r) => !r.correct)
    .map((r) => ({
      id: r.word.savedWordId ?? r.word.key,
      word: r.word.fr,
      translation: r.word.translation,
      type: r.type,
    }));

  // "Додати до словника" (задача, п.5) — лише mistake-слова без
  // savedWordId і З перекладом (selectAddableMistakeWords, train5-
  // session.ts: слово без перекладу технічно МОЖНА б зберегти —
  // saveWord/actions.ts не вимагає translation, поле nullable — але
  // запис у словнику без перекладу не несе користі студенту, тож тут
  // свідомо не пропонується; картка просто не отримує кнопки).
  const addable = selectAddableMistakeWords(results.map((r) => r.word));
  const [addState, setAddState] = useState<Record<string, AddWordState>>({});
  // Синхронний guard проти double-tap/re-entrancy (задача, п.c) — React
  // сам ставить addState в "adding"/"undoing" ДО await, але це
  // ПЛАНУЄТЬСЯ (асинхронний ререндер), тож два швидкі кліки в тому
  // самому тіку МОГЛИ Б обидва побачити старий (ще не "pending") стан.
  // Ref тут — одразу синхронний, незалежний від циклу ререндеру.
  const inFlightKeys = useRef<Set<string>>(new Set());

  function getAddWordState(key: string): AddWordState {
    return addState[key] ?? { status: "idle" };
  }

  // "Додати всі" (задача, п.2/d) — той самий принцип, що раніше (рахує
  // усе, крім "готово"-подібних станів, countsAsRemaining, train5-add-
  // word-state.ts): кнопка зникає сама, щойно лишається 0-1 недодане
  // слово, без окремого "усе додано" прапора-стану; після скасування
  // слово знову рахується "не додано" (isNotYetAdded/countsAsRemaining
  // обидва повертаються до true на idle).
  const remaining = addable.filter((w) => countsAsRemaining(getAddWordState(w.key)));
  const addingAll = addable.some((w) => getAddWordState(w.key).status === "adding");

  async function addOne(word: Train5AddableWord) {
    if (inFlightKeys.current.has(word.key)) return;
    if (!isNotYetAdded(getAddWordState(word.key))) return;
    inFlightKeys.current.add(word.key);
    setAddState((prev) => ({ ...prev, [word.key]: startAdd() }));
    try {
      const res = await saveWord({
        sourceType: "manual",
        word: word.fr,
        translation: word.translation,
        translationSource: "teacher",
        partOfSpeech: word.pos,
        contextFr: word.contextFr,
      });
      setAddState((prev) => ({ ...prev, [word.key]: resolveAdd(res) }));
    } finally {
      inFlightKeys.current.delete(word.key);
    }
  }

  // Скасувати додавання (задача, п.2 "UNDO ADD") — removeWord той самий
  // серверний action, що й сторінка словника (dictionary/actions.ts,
  // та сама auth/ownership-перевірка, .eq("user_id", user.id) там),
  // викликаний з savedWordId, який повернув saveWord у addOne вище —
  // ніякого дубльованого видалення тут не описано. startUndo сам
  // відмовляється переходити з done(undoable:false) чи будь-чого іншого,
  // крім done(undoable:true) (train5-add-word-state.ts) — другий,
  // незалежний від UI захист на рівні самої машини станів.
  async function undoOne(word: Train5AddableWord) {
    if (inFlightKeys.current.has(word.key)) return;
    const current = getAddWordState(word.key);
    const next = startUndo(current);
    if (next === current) return;
    inFlightKeys.current.add(word.key);
    setAddState((prev) => ({ ...prev, [word.key]: next }));
    try {
      const savedWordId = (next as { savedWordId: string }).savedWordId;
      const res = await removeWord(savedWordId);
      setAddState((prev) => ({ ...prev, [word.key]: resolveUndo(next, res.ok) }));
    } finally {
      inFlightKeys.current.delete(word.key);
    }
  }

  function handleAddAll() {
    for (const word of addable) {
      if (!isNotYetAdded(getAddWordState(word.key))) continue;
      addOne(word);
    }
  }

  return (
    <div
      className="train-card train-play-summary train-results"
      aria-live="polite"
      aria-label={t(lang, "cabinet.dictionary.train.results.heading")}
    >
      <h2 ref={headingRef} tabIndex={-1} className="train-play-summary-score">
        {t(lang, "cabinet.dictionary.train.play.summaryScore", { correct: correctCount, total })}
      </h2>
      <p className="train-results-encouragement">{t(lang, ENCOURAGEMENT_KEY[band])}</p>

      <TrainResultsBreakdown lang={lang} breakdown={breakdown} />
      <TrainResultsReviewSection lang={lang} wrongWords={wrongWords} className="train5-review-words" />

      {addable.length > 0 && (
        <div className="train-results-review train5-add-words">
          <h3 className="train-results-review-title">{t(lang, "cabinet.train5.results.addSectionTitle")}</h3>
          <p className="train5-add-words-hint">{t(lang, "cabinet.train5.results.addSectionHint")}</p>
          <ul className="train-results-review-list">
            {addable.map((word) => {
              const state = getAddWordState(word.key);
              // "done"-подібний вигляд (чекбокс/пілюля "Додано") — для
              // done/undoing/removeError усіх трьох (undoing/removeError
              // лишаються "ще в словнику" візуально, задача, п.c/f: pending
              // лишає ту саму картинку, лише disabled; removeError — та
              // сама картинка, кнопка знову клікабельна для retry).
              const showsDone = state.status === "done" || state.status === "undoing" || state.status === "removeError";
              const undoable = showsDone && (state as { undoable?: boolean }).undoable === true;
              const donePending = state.status === "undoing";
              const addPending = state.status === "adding";
              return (
                <li key={word.key} className="train-results-review-item train5-add-word-item">
                  <div className="train5-add-word-row">
                    <span className="train-results-review-text">
                      <span className="train-results-review-word">{word.fr}</span>
                      {word.translation && (
                        <span className="train-results-review-translation">{word.translation}</span>
                      )}
                    </span>
                    {showsDone ? (
                      undoable ? (
                        // Задача "undo add" — РЕАЛЬНА кнопка (не <span>):
                        // undoable:true означає, що САМЕ ЦЕЙ клік створив
                        // рядок (saveWord alreadySaved:false), тож скасування
                        // безпечне — видалить лише те, що додав цей клік.
                        <button
                          type="button"
                          className="save-word-pill save-word-pill--saved train5-add-word-done"
                          disabled={donePending}
                          onClick={() => undoOne(word)}
                          aria-label={t(lang, "cabinet.train5.results.addedUndoLabel")}
                          title={t(lang, "cabinet.train5.results.addedUndoLabel")}
                        >
                          <Check size={14} aria-hidden="true" />
                          <span className="train5-add-word-label">{t(lang, "cabinet.train5.results.added")}</span>
                        </button>
                      ) : (
                        // undoable:false — saveWord знайшов рядок, що вже
                        // існував (інша вкладка тощо): НЕ кнопка, скасування
                        // недоступне (задача, п.b), той самий вигляд/aria-
                        // label, що й раніше.
                        <span
                          className="save-word-pill save-word-pill--saved train5-add-word-done"
                          aria-label={t(lang, "cabinet.train5.results.added")}
                        >
                          <Check size={14} aria-hidden="true" />
                          <span className="train5-add-word-label">{t(lang, "cabinet.train5.results.added")}</span>
                        </span>
                      )
                    ) : (
                      <button
                        type="button"
                        className="save-word-pill save-word-pill--primary train5-add-word-btn"
                        disabled={addPending}
                        onClick={() => addOne(word)}
                        aria-label={t(lang, "cabinet.train5.results.addWord")}
                      >
                        <Bookmark size={14} aria-hidden="true" className="train5-add-word-icon-wide" />
                        <BookmarkPlusCropped className="train5-add-word-icon-phone" />
                        <span className="train5-add-word-label">{t(lang, "cabinet.train5.results.addWord")}</span>
                      </button>
                    )}
                  </div>
                  {state.status === "addError" && (
                    <span className="save-word-error">{t(lang, "cabinet.train5.results.addError")}</span>
                  )}
                  {state.status === "removeError" && (
                    <span className="save-word-error">{t(lang, "cabinet.train5.results.removeError")}</span>
                  )}
                </li>
              );
            })}
          </ul>
          {remaining.length >= 2 && (
            <button type="button" className="train5-add-all-btn" disabled={addingAll} onClick={handleAddAll}>
              <Bookmark size={16} aria-hidden="true" />
              {t(lang, "cabinet.train5.results.addAll")}
            </button>
          )}
        </div>
      )}

      {saveState === "error" && (
        <div className="train-results-save-error">
          <p className="train-status-text">{t(lang, "cabinet.dictionary.train.results.saveError")}</p>
          <button type="button" className="dictionary-context-toggle" onClick={onRetrySave}>
            {t(lang, "cabinet.dictionary.train.results.retrySave")}
          </button>
        </div>
      )}

      <div className="train-cta-bar">
        <div className="train-results-secondary-row">
          <button
            type="button"
            className="cabinet-btn-primary train-cta-button"
            disabled={saveState === "saving"}
            onClick={onAgain}
          >
            {t(lang, "cabinet.dictionary.train.results.anotherRound")}
          </button>
          <button
            type="button"
            className="train-cta-secondary train-cta-button"
            onClick={() => router.push("/cabinet")}
          >
            {t(lang, "cabinet.train5.finished.toCabinet")}
          </button>
        </div>
      </div>
    </div>
  );
}
