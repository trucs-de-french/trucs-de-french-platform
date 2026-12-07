"use client";

import { useState, useEffect, useMemo, useRef, useId } from "react";
import { ChevronDown, ChevronUp, Eye } from "lucide-react";
import type { FillBlankPublic, FillBlankDetail, FillBlankAnswer, GradeResult } from "@/lib/exercises/types";
import { useExerciseCheck } from "./use-exercise-check";
import {
  DEFAULT_INSTRUCTIONS,
  DEFAULT_TRANSLATION_EN,
  FILL_BLANK_WORD_BANK_SUBINSTRUCTION,
  FILL_BLANK_WORD_BANK_TRANSLATION_EN,
  FILL_BLANK_WORD_BANK_INSTRUCTION_FR,
  taskTranslationLine,
} from "@/lib/exercises/default-instructions";
import { frenchNbsp } from "@/lib/text/french-typography";
import { BUTTON_CHECK, BUTTON_REVEAL_ANSWER } from "@/lib/button-styles";
import { usePracticeCheck } from "./use-practice-check";
import { DiacriticsPopup, useDiacriticsPopup, insertAtCursor, focusAndSetCursor } from "./diacritics-popup";
import { hintExplanationText } from "./hint-explanation";
import { TaskPanelHeader } from "./task-panel-header";
import { BlockTabs } from "./block-navigation";
import { HintBulb, HintUsedBadge } from "./hint-bulb";
import { EXERCISE_STACK, EXERCISE_BODY_ITEMS_GAP } from "@/lib/spacing";
import { TaskResult, TaskResultGapRows } from "./task-result";
import { headerPointsState } from "@/lib/exercises/header-points";
import { useCheckConfirm, CheckConfirmBar } from "./check-confirm";
import {
  crossOutPoolLabel,
  fillBlankWordPoolUsedLabel,
  fillBlankFieldPlaceholder,
  fillBlankFieldPlaceholderShort,
  poolRemainingLabel,
  poolIntruderLabel,
  poolIntruderCount,
} from "@/lib/exercises/default-task-labels";
import { useT } from "@/lib/i18n/context";
import { normalize } from "@/lib/exercises/grade";
import { useFitText } from "./use-fit-text";
import { prunePracticeResults } from "@/lib/exercises/error-review";
import { normalizeGapBefore, splitLeadingAttachedPunctuation } from "@/lib/exercises/format-reveal-answer";

// Мобільний банк (<=640px, texte à trous) — довге слово в пілюлі не
// обрізається: той самий механізм, що відповіді в task-result.tsx
// (FitChip/useFitText) — JS зменшує font-size, доки слово не влізе, а
// .chip-text-fit (глобальний клас, globals.css) дає overflow-wrap/hyphens-
// фолбек на мобільному. Поза мобільним useFitText сам нічого не робить
// (скидає fontSize), тож десктопний <span> лишається звичайним текстом.
function FillBlankBankChipText({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useFitText(ref, text);
  return (
    <span ref={ref} className="word-pool-fb-chip-text chip-text-fit">
      {text}
    </span>
  );
}

// Плитки toggle-картки "Правильні відповіді" для fill_blank — одна плитка
// на РЕЧЕННЯ (не на пропуск): template тут один суцільний текст без
// власного поділу на речення (на відміну від drag_drop.sentences), тож
// межі речень визначаються на льоту — за розділовими знаками [.!?] у самих
// сегментах template.split("{{}}"), той самий текст, що й так уже
// рендериться студенту. Пропуски, що потрапили в межі одного речення,
// збираються в ОДНУ плитку (кілька { word } підряд) — п.2 задачі "кілька
// пропусків в одному реченні — підсвічуються всі".
function buildFillBlankGapRows(
  segments: string[],
  detail: FillBlankDetail
): { number: number; parts: (string | { word: string })[] }[] {
  type Piece = { text: string } | { blank: number };
  const blankCount = segments.length - 1;
  const pieces: Piece[] = [];
  segments.forEach((seg, i) => {
    if (seg) pieces.push({ text: seg });
    if (i < blankCount) pieces.push({ blank: i });
  });

  const sentencePieces: Piece[][] = [];
  let current: Piece[] = [];
  for (const piece of pieces) {
    if ("text" in piece) {
      const re = /[.!?]+(\s+|$)/g;
      let last = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(piece.text))) {
        const end = m.index + m[0].length;
        current.push({ text: piece.text.slice(last, end) });
        sentencePieces.push(current);
        current = [];
        last = end;
      }
      if (last < piece.text.length) current.push({ text: piece.text.slice(last) });
    } else {
      current.push(piece);
    }
  }
  if (current.length) sentencePieces.push(current);

  return sentencePieces.map((pcs, i) => {
    const parts: (string | { word: string })[] = pcs.map((p) =>
      "text" in p ? p.text : { word: detail.blanks[p.blank]?.correctAnswers[0] ?? "" }
    );
    // Задача "equal gap on both sides of the chip" — рівно один пробіл
    // перед кожним чипом (normalizeGapBefore), текст ПІСЛЯ чипа лишається
    // як є (пунктуація без пробілу лишається приклеєною).
    for (let j = 0; j < parts.length - 1; j++) {
      if (typeof parts[j] === "string" && typeof parts[j + 1] === "object") {
        parts[j] = normalizeGapBefore(parts[j] as string);
      }
    }
    if (typeof parts[0] === "string") parts[0] = parts[0].replace(/^\s+/, "");
    const lastIdx = parts.length - 1;
    if (typeof parts[lastIdx] === "string") parts[lastIdx] = parts[lastIdx].replace(/\s+$/, "");
    return { number: i + 1, parts: parts.filter((p) => p !== "") };
  });
}

// Режим практики "Робота над помилками" (пілот, частина 2) — лише
// помилкові ще не виправлені пропуски (onlyItemIds — String(blankIndex),
// error-review.ts). Решта пропусків template лишається видимою (інакше
// речення втрачає сенс), але нерактивна — підміняється нейтральною
// заглушкою замість поля вводу.
export type FillBlankPracticeProps = {
  onlyItemIds: string[];
  failedAttempts: Record<string, number>;
};

export function FillBlankExercise({
  taskId,
  config,
  plaqueText,
  onResult,
  hidePoints,
  isDelf,
  practice,
}: {
  taskId: string;
  config: FillBlankPublic;
  plaqueText?: string;
  pointsVisible: boolean;
  onResult?: (result: GradeResult) => void;
  // Опційний — для блоків у режимі "фіксовано" (TaskGroupBlock), щоб
  // ховати індивідуальний бал задачі БЕЗУМОВНО (і до, і після перевірки),
  // коли на рівні блоку показується лише один загальний підсумок. На
  // відміну від pointsVisible, не має винятку "після перевірки — завжди".
  hidePoints?: boolean;
  // Задача належить DELF-тесту (delf-test-tasks.tsx/exercise-block.tsx) —
  // підказки повністю вимкнені: кнопка-лампочка в попапі не рендериться
  // взагалі (не лише неактивна), сервер (/api/exercises/hint) однаково
  // відхилив би запит, якби хтось обійшов UI.
  isDelf?: boolean;
  practice?: FillBlankPracticeProps;
}) {
  const { t, lang } = useT();
  // Задача "cabinet phone: tighten fill_blank blank" (owner report) —
  // короткий плейсхолдер "впишіть" (замість "впишіть слово") ЛИШЕ на
  // телефоні (<640px) ВСЕРЕДИНІ кабінету (.cabinet-panel, cabinet/layout.tsx):
  // SSR-дефолт false (довгий плейсхолдер) — ідентичний HTML на сервері й при
  // гідратації, як use-working-tile-layout.ts/matching-board.tsx вище
  // (matchMedia + addEventListener("change"), не useLayoutEffect). document.
  // querySelector(".cabinet-panel") — та сама перевірка, що робить десктоп/
  // планшет/публічну сторінку сцени незмінними (там .cabinet-panel-предка
  // немає взагалі), а не isPractice: FillBlankExercise рендериться і в
  // error-review-block.tsx (кабінет), і в exercise-card.tsx (сцена/сторінка
  // помилок по сцені), isPractice сам по собі не відрізняє кабінет від сцени.
  const [isCabinetPhonePlaceholder, setIsCabinetPhonePlaceholder] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639.98px)");
    const update = () => setIsCabinetPhonePlaceholder(mq.matches && !!document.querySelector(".cabinet-panel"));
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const segments = config.template.split("{{}}");
  const blankCount = segments.length - 1;
  const [answers, setAnswers] = useState<string[]>(() => Array(blankCount).fill(""));
  const isPractice = !!practice;
  const practiceSet = new Set(practice?.onlyItemIds ?? []);
  // Задача "punctuation after the eye button must not start a line alone"
  // (практика, телефон <640px) — для кожного пропуску, що РЕАЛЬНО рендерить
  // кнопку "Відповідь"/розкрите слово (isPractice && practiceSet.has),
  // відриваємо від ПОЧАТКУ наступного сегмента (splitLeadingAttachedPunctuation,
  // format-reveal-answer.ts) той знак(и), що мають лишитись приклеєними до
  // кнопки/слова, а не до наступного слова речення. Для пропусків ПОЗА
  // практикою (чи взагалі не в practiceSet) — "" (без ефекту, сегмент
  // рендериться як і раніше, байтово).
  const attachedAfterBlank: string[] = Array.from({ length: blankCount }, (_, i) =>
    isPractice && practiceSet.has(String(i))
      ? splitLeadingAttachedPunctuation(frenchNbsp(segments[i + 1] ?? "")).attached
      : ""
  );
  // Задача "fill_blank: show intruder count too" — той самий intruderCount,
  // що drag-drop.tsx, лише тут "скільки пропусків зараз заповнювати"
  // залежить від режиму: сцена — УСІ пропуски (blankCount), практика —
  // лише ЩЕ НЕ виправлені (practiceSet.size, НЕ blankCount: template тут
  // завжди повний, звужується лише wordBank, sanitizeFillBlankForPractice/
  // filterWordBank). Число СТАЛЕ під час самого викреслювання (не залежить
  // від crossedOut) — залежить лише від config.wordBank.length і режиму,
  // не від того, що студент уже клікнув.
  const intruderCount = poolIntruderCount(config.wordBank?.length ?? 0, isPractice ? practiceSet.size : blankCount);
  const practiceCheck = usePracticeCheck(taskId);
  const [practiceResults, setPracticeResults] = useState<Record<string, boolean>>({});
  const [practiceFailedAttempts, setPracticeFailedAttempts] = useState<Record<string, number>>(
    practice?.failedAttempts ?? {}
  );
  const onlyItemIdsKey = practice?.onlyItemIds.join(",") ?? "";
  // Довідкові бульбашки — суто локальний UI-стан на сесію проходження, не
  // зберігається на сервері й не впливає на перевірку. За ІНДЕКСОМ у
  // wordBank, не за текстом — щоб клік на одне слово не викреслював інше
  // однакове слово, якщо вчитель вписав його двічі. manualCrossedOut —
  // ручні тапи студента (назавжди, автовикреслення ніколи їх не знімає).
  // autoCrossedOut — похідний (useMemo) від поточних answers, перераховується
  // на кожну зміну тексту: слово банку викреслюється, щойно текст у БУДЬ-
  // ЯКОМУ пропуску збігається з ним (чи знову повертається, коли текст
  // змінили/стерли), якщо його не викреслено вручну. Видиме/aria-стан —
  // crossedOut = union обох множин (нижче). Декларація — ДО reset-блоку
  // нижче (не після, як раніше): той блок тепер скидає й цей стан.
  const [manualCrossedOut, setManualCrossedOut] = useState<Set<number>>(new Set());
  // Коригування стану під час рендеру (React-рекомендований патерн — НЕ
  // useEffect, щоб уникнути react-hooks/set-state-in-effect): коли
  // remainingItemIds змінюється (елемент виправлено й зник після
  // router.refresh()), скидаємо локальні результати попередньої спроби, щоб
  // застарілий "✓"/"✕" не лишався на екрані для вже інших елементів.
  // Задача "stay until next open" — усі blankCount пропусків існують
  // ЗАВЖДИ (речення не коротшає), тож тут немає "зникнення" картки; бага
  // проявлялась ІНАКШЕ: pruneStaleResults стирав practiceResults[i]===true
  // ОДРАЗУ, щойно i випадав з onlyItemIds (виправлено, router.refresh()),
  // і зелене поле миттєво сіріло назад до нейтрального. allBlankIds —
  // повний статичний діапазон індексів (не змінюється на цьому монтуванні)
  // — prunePracticeResults (error-review.ts) лишає true-записи НАЗАВЖДИ,
  // доки індекс лишається в цьому діапазоні, і далі прибирає false/
  // непідтверджені, щойно вони випадають з живого onlyItemIds.
  const allBlankIds = useMemo(() => Array.from({ length: blankCount }, (_, i) => String(i)), [blankCount]);
  const [prevOnlyItemIdsKey, setPrevOnlyItemIdsKey] = useState(onlyItemIdsKey);
  if (isPractice && onlyItemIdsKey !== prevOnlyItemIdsKey) {
    setPrevOnlyItemIdsKey(onlyItemIdsKey);
    setPracticeResults((prev) => prunePracticeResults(prev, practice!.onlyItemIds, allBlankIds));
    // Задача "pool shows only what's needed" — щойно розв'язаний пропуск
    // прибирає своє слово з config.wordBank (sanitizeFillBlankForPractice),
    // тож сам масив коротшає й наступні слова зсуваються на інші індекси.
    // manualCrossedOut зберігає ІНДЕКСИ (не текст, коментар вище) — без
    // цього скидання стара позиція вказувала б уже на ІНШЕ слово після
    // того самого router.refresh(), що й змінює onlyItemIdsKey. Той самий
    // момент/умова, що скидання practiceResults вище.
    setManualCrossedOut(new Set());
  }

  // Пропуски, де брали підказку "перша літера" — один раз на пропуск,
  // повторний клік нічого не робить (кнопка неактивна, applyHint нижче).
  const [hintedBlanks, setHintedBlanks] = useState<Set<number>>(new Set());
  const [hintPending, setHintPending] = useState(false);
  // Підказка-переклад (лампочка біля пропуску, незалежна від applyHint/
  // hintedBlanks вище — ОКРЕМИЙ стан, щоб не зачепити "перша літера": той
  // стан очищується в updateAnswer на кожній зміні поля, а "використано"
  // для перекладу має лишатись НАЗАВЖДИ з першого показу). translationHints
  // — монотонний (для балів, grade.ts), visibleTranslations — перемикається
  // кожним кліком (показати/сховати сірий текст), об'єднуються лише в
  // payload submit().
  const [translationHints, setTranslationHints] = useState<Set<number>>(new Set());
  const [visibleTranslations, setVisibleTranslations] = useState<Set<number>>(new Set());
  const hints = config.hints ?? [];
  // Автовикреслення: ЛИШЕ з того, що студент УЖЕ ВПИСАВ (answers) — ніколи
  // не звертається до перевірки/правильних відповідей (п.5 задачі, щоб не
  // виказувати правильність). Той самий normalize(), що й сервер
  // (gradeFillBlank, grade.ts) — єдина точка правди для case/trim/апострофа.
  // Дублікати слова в банку: кожен збіглий пропуск "споживає" щонайбільше
  // одну копію слова — лічимо, скільки пропусків типово збіглось з
  // нормалізованим словом, і скільки копій цього слова є в банку, й
  // викреслюємо min(копій, збігів) штук, у порядку банку (п.4 задачі).
  const autoCrossedOut = useMemo(() => {
    const result = new Set<number>();
    const wordBank = config.wordBank;
    if (!wordBank || wordBank.length === 0) return result;
    const matchCounts = new Map<string, number>();
    for (const a of answers) {
      const v = a.trim();
      if (!v) continue;
      const n = normalize(v);
      matchCounts.set(n, (matchCounts.get(n) ?? 0) + 1);
    }
    if (matchCounts.size === 0) return result;
    const bankIndicesByWord = new Map<string, number[]>();
    wordBank.forEach((word, i) => {
      const n = normalize(word);
      const indices = bankIndicesByWord.get(n);
      if (indices) indices.push(i);
      else bankIndicesByWord.set(n, [i]);
    });
    for (const [word, indices] of bankIndicesByWord) {
      const strikeCount = Math.min(indices.length, matchCounts.get(word) ?? 0);
      for (let k = 0; k < strikeCount; k++) result.add(indices[k]);
    }
    return result;
  }, [answers, config.wordBank]);
  const crossedOut = useMemo(
    () => new Set([...manualCrossedOut, ...autoCrossedOut]),
    [manualCrossedOut, autoCrossedOut]
  );
  // Згорнутий/розгорнутий банк (мобільний, <=640px — CSS нижче ігнорує цей
  // стан поза мобільним) — дефолт залежить лише від кількості слів у банку
  // (не від ширини екрана зараз), далі студент сам керує, доки компонент не
  // перемонтується. aria-controls чипів — стабільний id через useId.
  const [bankExpanded, setBankExpanded] = useState(() => (config.wordBank?.length ?? 0) <= 8);
  const bankChipsId = useId();
  const diacritics = useDiacriticsPopup<string>();
  const { submit, pending, result, error } = useExerciseCheck(taskId);
  const checkConfirm = useCheckConfirm();
  const filledCount = answers.filter((a) => a.trim() !== "").length;
  function submitFillBlank() {
    // Об'єднання двох незалежних "used"-наборів (перша літера + переклад)
    // лише ТУТ, у payload — grade.ts бачить один спільний hintedBlanks, не
    // знає про джерело підказки.
    const answer: FillBlankAnswer = {
      answers,
      hintedBlanks: [...new Set([...hintedBlanks, ...translationHints])],
    };
    submit(answer);
  }
  const detail = result?.detail as FillBlankDetail | undefined;
  const gapRows = detail ? buildFillBlankGapRows(segments, detail) : undefined;
  const hintUsedCount = detail?.blanks.filter((b) => b.hintUsed).length ?? 0;
  const hasWordBank = !!config.wordBank && config.wordBank.length > 0;
  const defaultSubInstruction = hasWordBank
    ? FILL_BLANK_WORD_BANK_SUBINSTRUCTION
    : DEFAULT_INSTRUCTIONS.fill_blank.subInstruction;
  const defaultSubInstructionEn = hasWordBank ? FILL_BLANK_WORD_BANK_TRANSLATION_EN : DEFAULT_TRANSLATION_EN.fill_blank;
  // Банк слів — французька instruction теж має окремий дефолт (сама
  // DEFAULT_INSTRUCTIONS.fill_blank.instruction не пояснює, що слова
  // ВПИСУЮТЬ, а використані викреслюють зі списку) — застосовується лише,
  // коли задача не задала власний config.instructions (DB content), той
  // самий принцип, що defaultSubInstruction вище.
  const defaultInstruction = hasWordBank
    ? FILL_BLANK_WORD_BANK_INSTRUCTION_FR
    : DEFAULT_INSTRUCTIONS.fill_blank.instruction;

  useEffect(() => {
    if (result) onResult?.(result);
  }, [result, onResult]);

  async function submitPractice() {
    // Позиційний масив на ВСІ пропуски (gradeFillBlank/FillBlankAnswer —
    // template-позиційний, не map за id) — пропуски ПОЗА практикою йдуть
    // порожніми, сервер однаково бере з detail.blanks лише запитані
    // itemIds (practice/check route.ts), решта відкидається.
    const fullAnswers = answers.map((v, i) => (practiceSet.has(String(i)) ? v : ""));
    const itemIds = [...practiceSet];
    const practiceResult = await practiceCheck.check(itemIds, {
      answers: fullAnswers,
      hintedBlanks: [...hintedBlanks, ...translationHints].filter((i) => practiceSet.has(String(i))),
    });
    if (!practiceResult) return;
    setPracticeResults((prev) => {
      const next = { ...prev };
      for (const r of practiceResult.results) next[r.itemId] = r.correct;
      return next;
    });
    setPracticeFailedAttempts(practiceResult.failedAttempts);
    // Задача "unify attempt/reveal behaviour" — без автоматичного
    // розкриття (shouldAutoReveal, error-review.ts, завжди false), лише
    // кнопкою "Відповідь" (BUTTON_REVEAL_ANSWER, reveal(id, true)).
  }

  function updateAnswer(i: number, value: string) {
    setAnswers((prev) => prev.map((v, idx) => (idx === i ? value : v)));
    setHintedBlanks((prev) => {
      if (!prev.has(i)) return prev;
      const next = new Set(prev);
      next.delete(i);
      return next;
    });
  }

  // Перша літера правильної відповіді — сервер сам вирішує, яка вона (з
  // кількох допустимих — з першої), FillBlankPublic її ніколи не містить.
  // Вписується на ПОЧАТОК поля: якщо поле порожнє чи починається не з неї —
  // повністю замінює вміст (лишається сама ця літера), інакше лишає як є
  // (перша літера й так уже там). Курсор — одразу після літери, фокус з
  // поля не йде (diacritics.getElement — той самий <input>, що вже в
  // фокусі).
  async function applyHint(i: number) {
    if (hintedBlanks.has(i) || hintPending) return;
    setHintPending(true);
    try {
      const res = await fetch("/api/exercises/hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, kind: "fill_blank", blankIndex: i }),
      });
      if (!res.ok) return;
      const { letter } = (await res.json()) as { letter: string };
      const current = answers[i] ?? "";
      const value = current.startsWith(letter) ? current : letter;
      setAnswers((prev) => prev.map((v, idx) => (idx === i ? value : v)));
      setHintedBlanks((prev) => new Set(prev).add(i));
      focusAndSetCursor(diacritics.getElement(String(i)), letter.length);
    } finally {
      setHintPending(false);
    }
  }

  function toggleTranslationHint(i: number) {
    setTranslationHints((prev) => (prev.has(i) ? prev : new Set(prev).add(i)));
    setVisibleTranslations((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  // Тап завжди перемикає лише MANUAL-множину (auto лишається незмінним і
  // похідним від answers) — саме це й дає "найменш дивну" поведінку з п.2
  // задачі: тап по авто-викресленому (ще не manual) додає його в manual, тож
  // воно лишиться викресленим, навіть коли пропуск очистять; тап по
  // manual-викресленому знімає manual, і воно лишається викресленим ЛИШЕ
  // якщо й досі авто-збігається.
  function toggleCrossedOut(i: number) {
    setManualCrossedOut((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  return (
    <div className={EXERCISE_STACK}>
      <BlockTabs plaqueText={plaqueText} />
      <TaskPanelHeader
        {...(hidePoints
          ? {}
          : headerPointsState(config.points, result ? result.pointsEarned : undefined, lang))}
        instructionText={config.instructions ?? defaultInstruction}
        subInstructionText={taskTranslationLine({ uk: config.subInstructions, en: config.subInstructionsEn }, lang, {
          uk: defaultSubInstruction,
          en: defaultSubInstructionEn,
        })}
        // Задача "cabinet phone: bring back pool drag hints" — та сама
        // умова, що .word-pool-hint нижче (банк існує й не порожній);
        // crossOutHint — ОДИН текст без touch/mouse пари (клік, не
        // драг), тож той самий рядок в обидва пропи.
        cabinetDragHintTouch={config.wordBank && config.wordBank.length > 0 ? t("pool.crossOutHint") : null}
        cabinetDragHintMouse={config.wordBank && config.wordBank.length > 0 ? t("pool.crossOutHint") : null}
        // Задача "Hint legend: restore and keep the bulb explanation
        // visible above the task in all hint exercises" — hasWordBank
        // прибрано з умови: лампочка-переклад усередині поля
        // (.fill-blank-field-lamp, toggleTranslationHint) доступна В ОБОХ
        // режимах (type-in і word-bank/пул) однаково — лише ПОПАП
        // діакритики (applyHint, перша літера) недоступний у word-bank, а
        // легенда тут описує саме лампочку, не попап. Гасіння після
        // перевірки (!!result) прибрано ще задачею "Hint legend: keep the
        // hint bubble always visible above the task" — воно давало
        // порожню invisible-дірку в TaskPanelHeader на мобільному. isDelf/
        // isPractice лишаються — сталі (на весь mount) причини не
        // показувати бульбашку взагалі.
        // Задача "Constructor: editable hint-legend field (uk/fr/en) with
        // defaults" — вчителька може перевизначити цей текст на мову
        // (config.hintLegend); порожнє/відсутнє значення — дефолт.
        hintText={
          isDelf || isPractice
            ? null
            : config.hintLegend?.[lang]?.trim() || hintExplanationText("fill_blank", lang)
        }
      />

      {/* Банк слів (опційний) і саме речення — разом ОДНЕ тіло вправи, тож
          проміжок між ними — EXERCISE_BODY_ITEMS_GAP, не власний margin
          банку: банк суто довідковий (клік лише візуально викреслює/
          повертає слово, не впливає на answers/submit), стоїть перед
          реченням, щоб студент бачив підказки одразу. */}
      <div className={`fill-blank-body flex flex-col ${EXERCISE_BODY_ITEMS_GAP}`}>
        {config.wordBank && config.wordBank.length > 0 && (
          // Спільний липкий трей (.word-pool*, globals.css) — той самий, що
          // image_match (image-match.tsx) і drag_drop (drag-drop.tsx) нижче.
          // На відміну від них: чипи тут НЕ драговані (--static, грип не
          // рендериться), клік лише перемикає "викреслено" (toggleCrossedOut,
          // логіка незмінна) — слово лишається в банку, не зникає.
          <div className={`word-pool word-pool--fb ${!bankExpanded ? "word-pool--fb-collapsed" : ""}`}>
            {/* Лише мобільний (@media max-width:640px, globals.css),
                і лише поки банк згорнутий — нагадує, що слова ховаються
                під рядком заголовка, а не показані відразу. */}
            {!bankExpanded && (
              <p className="word-pool-fb-open-hint" aria-hidden="false">
                {t("pool.openWordList")}
              </p>
            )}
            {/* Задача "remove non-functional desktop chevron" (owner
                report) — на >640px згортання не має ЖОДНОГО візуального
                ефекту (.word-pool--fb-collapsed .word-pool-chips/-hint,
                globals.css, скоуплені лише під @media max-width:640px),
                тож сам рядок заголовка більше НЕ <button> (раніше весь
                рядок — лейбл+пілюлі+шеврон — був ОДНИМ клікабельним
                елементом із aria-expanded, що на десктопі нічого не
                робив). Лейбл+пілюлі лишаються звичайним <div> (той самий
                .word-pool-label-row, та сама розкладка margin-right:auto
                на .word-pool-label — не залежить від кількості дітей,
                пікселево незмінна позиція пілюль). Сам перемикач —
                ОКРЕМИЙ <button> (ЛИШЕ сам шеврон, aria-expanded/
                aria-controls/aria-label перенесені сюди з колишньої
                обгортки) — на desktop/планшеті CSS ховає цей button
                цілком (display:none поза @media max-width:640px,
                globals.css), а display:none прибирає елемент із
                дерева доступності повністю (не лише візуально) — на
                мобільному лишається ТОЧНО той самий клік/aria, що й
                раніше. */}
            <div className="word-pool-label-row">
              <span className="word-pool-label">{crossOutPoolLabel(lang)}</span>
              {/* .word-pool-count-group — та сама обгортка, що drag-drop.tsx
                  (лічильник + "N intrus" поряд, перед шевроном): на
                  десктопі весь рядок лишається nowrap/space-between
                  (.word-pool-label-row), на мобільному (@media max-width:
                  640px, globals.css) переносить ЦІЛУ групу пілюль під
                  підпис, а якщо й сама группа не влазить — переноситься
                  вже всередині себе (та сама CSS-умова, що drag_drop,
                  жодних нових правил не додано). */}
              <span className="word-pool-count-group flex items-center gap-2">
                <span className="word-pool-count">
                  {/* Десктоп/планшет — незмінний текст "X з Y"; мобільний
                      (<=640px, CSS нижче) — "N restants" того самого вигляду,
                      що й у drag-банку (poolRemainingLabel, той самий i18n
                      ключ pool.*, що image-match.tsx/drag-drop.tsx). Два
                      <span> з display-перемикачем — той самий прийом, що
                      .scroll-hint-desktop/-mobile (crossword.tsx), не
                      JS-перевірка ширини. */}
                  <span className="word-pool-count-desktop">
                    {fillBlankWordPoolUsedLabel(lang, crossedOut.size, config.wordBank.length)}
                  </span>
                  <span className="word-pool-count-mobile">
                    {poolRemainingLabel(lang, config.wordBank.length - crossedOut.size)}
                  </span>
                </span>
                {intruderCount > 0 && (
                  <span className="word-pool-count word-pool-count--intruder">
                    {poolIntruderLabel(lang, intruderCount)}
                  </span>
                )}
              </span>
              <button
                type="button"
                className="word-pool-fb-chevron"
                aria-expanded={bankExpanded}
                aria-controls={bankChipsId}
                aria-label={bankExpanded ? t("button.collapse") : t("button.expand")}
                onClick={() => setBankExpanded((v) => !v)}
              >
                {bankExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>
            </div>
            <div className="word-pool-chips" id={bankChipsId}>
              {config.wordBank.map((word, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => toggleCrossedOut(i)}
                  aria-pressed={crossedOut.has(i)}
                  className={`word-pool-chip word-pool-chip--static ${crossedOut.has(i) ? "word-pool-chip--used" : ""}`}
                >
                  <FillBlankBankChipText text={word} />
                </button>
              ))}
            </div>
            {/* Той самий .word-pool-hint, що image_match/drag_drop/
                sort_columns (один текст, не touch/mouse-пара — тут нічого
                не тягнуть) — ховається разом із чипами, коли банк згорнутий
                (.word-pool--fb-collapsed .word-pool-hint нижче,
                globals.css, те саме правило, що й .word-pool-chips). */}
            <p className="word-pool-hint" aria-hidden="false">
              {t("pool.crossOutHint")}
            </p>
          </div>
        )}

        <p className="glass-reading-passage break-words leading-[38px] [overflow-wrap:anywhere]">
          {segments.map((seg, i) => {
            const prevAttached = i > 0 ? attachedAfterBlank[i - 1] : "";
            const segText = frenchNbsp(seg).slice(prevAttached.length);
            return (
            <span key={i} className="fill-blank-slot">
              {segText}
              {i < blankCount && isPractice && !practiceSet.has(String(i)) && (
                // Пропуск ПОЗА поточною практикою (вже виправлений чи не
                // мав помилки) — задача "fill_blank practice: show solved
                // words instead of dashed dots": якщо сервер підтвердив
                // це слово безпечним (config.solvedTexts[String(i)],
                // sanitizeFillBlankForPractice/confirmedSolvedBlankIds —
                // НІКОЛИ для помилкових/ще не виправлених), показуємо його
                // звичайним текстом із легким акцентом — речення читається
                // як цілий текст, не як форма. Нейтральна заглушка "···"
                // лишається фолбеком лише на той рідкий випадок, коли
                // сервер свідомо НЕ підтвердив жодного пропуску (шаблон
                // змінили після всіх історичних спроб) — тоді
                // config.solvedTexts взагалі відсутній.
                config.solvedTexts?.[String(i)] ? (
                  <span className="fill-blank-solved-word">{config.solvedTexts[String(i)]}</span>
                ) : (
                  <span
                    aria-hidden
                    className="mx-1 inline-block w-16 rounded border border-dashed glass-gap-shadow border-[rgba(217,183,101,0.55)] bg-white px-2 py-0.5 text-center text-neutral-400 dark:bg-[var(--card-field-bg)] dark:border-[var(--card-field-border)] dark:text-[rgba(179,191,224,0.8)]"
                  >
                    ···
                  </span>
                )
              )}
              {i < blankCount && (!isPractice || practiceSet.has(String(i))) && (
                // relative-обгортка inline-block — та сама схема, що
                // table-fill.tsx (.table-fill-cell-wrap): лампочка-переклад
                // (мокап "варіант 1") тепер ВСЕРЕДИНІ поля, абсолютно
                // позиціонована (.fill-blank-field-lamp), замість окремого
                // inline-елемента після input. hasFieldValue — той самий
                // принцип, що table_fill: лампочка не рендериться взагалі,
                // щойно в полі є текст (padding симетричний замість місця під
                // лампочку), а не просто ховається.
                // Задача "cabinet phone: input+reveal stay together" —
                // .practice-answer-group обгортає поле і кнопку
                // "Відповідь" РАЗОМ (inline-flex лише на телефоні в
                // кабінеті, .cabinet-panel, globals.css): перенос рядка
                // може розірвати групу ЦІЛОЮ на новий рядок, але не саму
                // кнопку від поля. Поза кабінетом/на desktop/планшеті клас
                // без жодного власного display/розмірного правила —
                // поточна розмітка (два окремі inline-елементи в тексті
                // речення) лишається пікселево незмінною. Generic назва
                // (не .fill-blank-*) — той самий клас бере drag_drop
                // (drag-drop.tsx, лише error-review).
                <span className="practice-answer-group">
                  {(() => {
                    const field = (
                      <input
                        ref={diacritics.fieldRef(String(i))}
                        value={answers[i]}
                        onChange={(e) => updateAnswer(i, e.target.value)}
                        onFocus={() => diacritics.onFocus(String(i))}
                        onBlur={diacritics.onBlur}
                        disabled={
                          isPractice ? practiceCheck.pending || practiceResults[String(i)] === true : !!result
                        }
                        // placeholder — переклад (поки лампочку не натиснули й
                        // поле порожнє) переважає дефолтний "впишіть слово"
                        // ("впишіть" — коротка версія, isCabinetPhonePlaceholder
                        // вище, лише кабінет+телефон); title — повний переклад,
                        // навіть якщо truncate обрізав видиму частину (довгий
                        // переклад, вузьке поле); aria-label — завжди повний
                        // текст ("впишіть слово"), незалежно від скороченого
                        // видимого плейсхолдера (доступне ім'я поля не має
                        // залежати від розміру екрана).
                        placeholder={
                          result
                            ? undefined
                            : visibleTranslations.has(i) && !answers[i] && hints[i]
                              ? hints[i]
                              : !answers[i]
                                ? isCabinetPhonePlaceholder
                                  ? fillBlankFieldPlaceholderShort(lang)
                                  : fillBlankFieldPlaceholder(lang)
                                : undefined
                        }
                        aria-label={fillBlankFieldPlaceholder(lang)}
                        title={hints[i] ?? undefined}
                        className={`fill-blank-field h-[28px] w-[170px] truncate rounded-lg border text-center text-base placeholder:text-[13px] placeholder:font-bold placeholder:text-[#b8a67a] placeholder:not-italic ${
                          !result && !isDelf && !isPractice && hints[i] && !answers[i] ? "pl-[12px] pr-[30px]" : "px-[12px]"
                        } ${hasWordBank ? "scroll-mt-[71px] sm:scroll-mt-[27vh]" : ""} ${
                          isPractice
                            ? practiceResults[String(i)] === true
                              ? "exercise-field exercise-field--correct border-green-500 bg-green-50"
                              : practiceResults[String(i)] === false
                                ? "exercise-field exercise-field--wrong border-red-500 bg-red-50"
                                : "exercise-field border-[rgba(217,183,101,0.7)] bg-white"
                            : detail
                              ? detail.blanks[i]?.isCorrect
                                ? "exercise-field exercise-field--correct border-green-500 bg-green-50"
                                : "exercise-field exercise-field--wrong border-red-500 bg-red-50"
                              : hintedBlanks.has(i)
                                ? "border-sky-400 bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400"
                                : "exercise-field border-[rgba(217,183,101,0.7)] bg-white"
                        }`}
                      />
                    );
                    // Задача "pill-to-eye gap still off, no wrapper" —
                    // practice-режим (кабінет, помилки) рендерить input
                    // ПРЯМО як flex-дитину .practice-answer-group, без
                    // .fill-blank-field-wrap: лампочка/HintUsedBadge і так
                    // НІКОЛИ не рендеряться в practice (обидві умови нижче
                    // вимагають !isPractice), тож сама обгортка (relative/
                    // inline-block/mx-1/align-middle) не мала там жодної
                    // ролі крім контейнера — усунення цього рівня вкладе-
                    // ності усуває БУДЬ-ЯКУ (навіть гіпотетичну) невідпо-
                    // відність інтринсик-ширини contentbox між обгорткою й
                    // полем: .practice-answer-group{gap:10px} тепер міряє
                    // РІВНО від правої межі самого input, не через
                    // посередника. Сторінка сцени (!isPractice, лампочка
                    // видима) лишається з обгорткою — байтово незмінна.
                    if (isPractice) return field;
                    return (
                      <span className="relative mx-1 inline-block align-middle fill-blank-field-wrap">
                        {field}
                        {!result && !isDelf && !isPractice && hints[i] && !answers[i] && (
                          <HintBulb
                            state={translationHints.has(i) ? "used" : "available"}
                            label={t("dragdrop.hintTranslation")}
                            onClick={() => toggleTranslationHint(i)}
                            className="fill-blank-field-lamp"
                          />
                        )}
                        {detail?.blanks[i]?.hintUsed && <HintUsedBadge />}
                      </span>
                    );
                  })()}
                  {isPractice && practiceSet.has(String(i)) && (
                    <>
                      {/* Задача "let the eye/chip wrap separately from the
                          pill on phone" — <wbr/> перед кнопкою/чипом: на
                          десктоп/планшеті .practice-answer-group лишається
                          inline-flex (gap:10px, без жодного ефекту від
                          <wbr/> — не точка розриву в межах того самого
                          flex-рядка). На телефоні (<639.98px) група стає
                          звичайним display:inline (globals.css) — поле й
                          кнопка/чип тоді ЗВИЧАЙНІ сусідні inline-елементи
                          без жодного пробілу між ними в JSX, тож БЕЗ
                          <wbr/> браузер не мав би точки розриву між ними
                          взагалі (клеїлись би в пару так само, як раніше
                          весь inline-flex-блок). <wbr/> — нульової
                          ширини, невидимий, нічого не рендерить, лише
                          дозволяє розрив рядка РІВНО тут, коли треба. */}
                      <wbr />
                      {/* Задача "fill_blank: keep input editable after reveal" —
                          слово-підказка (fill-blank-revealed-word) тепер
                          ЗАМІНЮЄ кнопку "Відповідь" ТУТ, У ТІЙ САМІЙ позиції
                          всередині .practice-answer-group, а не ховає всю
                          групу через :has() (попередня версія, globals.css).
                          Поле лишається видимим/редагованим — не торкаємось
                          disabled/value тут, розкриття НІКОЛИ не записує
                          відповідь і не впливає на прогрес
                          (practiceCheck.reveal, той самий принцип, що
                          error-review.ts "practice NEVER auto-reveals into
                          input"). */}
                      {/* Задача "punctuation after the eye button must not
                          start a line alone" — span групує кнопку/розкрите
                          слово РАЗОМ із прив'язаним знаком пунктуації
                          (attachedAfterBlank, відірваним від ПОЧАТКУ
                          наступного сегмента вище) в ОДНОМУ flex-елементі
                          .practice-answer-group: на десктопі/планшеті
                          (inline-flex, gap:10px) проміжок і далі рахується
                          МІЖ полем і цим одним елементом — той самий 10px,
                          що раніше був МІЖ полем і самою кнопкою.
                          .fill-blank-eye-glue (globals.css, усі ширини) —
                          line-height:1, щоб голий текст пунктуації не
                          успадкував 38px/1.5 рядковий інтервал абзацу й не
                          "роздув" сам span вище за 28px кнопки (що зсунуло
                          б вирівнювання по висоті в .practice-answer-group
                          відносно стану ДО цієї задачі). --punct
                          (globals.css, лише коли attachedAfterBlank[i]
                          непорожній) — white-space:nowrap: без own
                          display:flex/block браузери дають soft-wrap-
                          можливість ПЕРЕД/ПІСЛЯ атомарного inline (сама
                          кнопка) НАВІТЬ без пробілу/<wbr/> (на відміну від
                          поля й кнопки, де явний <wbr/> якраз ТРЕБА було
                          додати, щоб точка розриву з'явилась) — nowrap
                          забороняє й цю, непотрібну тут, можливість.
                          Розрив МІЖ полем і цим span (той самий <wbr/>
                          вище) лишається чинним — nowrap діє лише
                          всередині самого span, не перед ним. */}
                      <span
                        className={`fill-blank-eye-glue${attachedAfterBlank[i] ? " fill-blank-eye-glue--punct" : ""}`}
                      >
                        {practiceCheck.revealed[String(i)] ? (
                          // Задача "pill-to-eye gap still off" — без ml-1:
                          // цей блок рендериться ЛИШЕ коли isPractice===true
                          // (зовнішня умова, рядок вище), тож Tailwind-margin
                          // тут взагалі ніколи не потрібен, не лише скинутий.
                          <span
                            className="fill-blank-revealed-word text-xs text-amber-700 dark:text-amber-400"
                            aria-live="polite"
                          >
                            {t("answer.correctInlineParen", { value: practiceCheck.revealed[String(i)].join(" / ") })}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => practiceCheck.reveal(String(i), true)}
                            disabled={!!practiceCheck.revealPending[String(i)]}
                            aria-label={t("button.showAnswer")}
                            title={t("button.showAnswer")}
                            className={BUTTON_REVEAL_ANSWER}
                          >
                            <Eye size={14} aria-hidden="true" />
                            {t("button.answerShort")}
                          </button>
                        )}
                        {attachedAfterBlank[i]}
                      </span>
                    </>
                  )}
                </span>
              )}
              {i < blankCount && isPractice && practiceSet.has(String(i)) && practiceResults[String(i)] === false && (
                <span className="ml-1 text-xs text-[var(--text-muted-caption)] dark:text-[var(--text-muted-caption)]">
                  {t("status.failedAttemptParen", { n: practiceFailedAttempts[String(i)] ?? 0 })}
                </span>
              )}
              {i < blankCount && !result && !isPractice && visibleTranslations.has(i) && hints[i] && answers[i] && (
                <span className="text-xs italic text-[var(--text-muted-hint)] dark:text-[var(--text-muted-caption)]" title={hints[i] ?? undefined}>
                  ({hints[i]})
                </span>
              )}
            </span>
            );
          })}
        </p>
      </div>

      {diacritics.rect && !result && diacritics.activeKey && (
        <DiacriticsPopup
          rect={diacritics.rect}
          onPick={(ch) => {
            const i = Number(diacritics.activeKey);
            const el = diacritics.getElement(String(i));
            const { value, cursor } = insertAtCursor(el, answers[i], ch);
            updateAnswer(i, value);
            focusAndSetCursor(el, cursor);
          }}
          onHint={
            isDelf || hasWordBank || isPractice ? undefined : () => applyHint(Number(diacritics.activeKey))
          }
          hintDisabled={hintPending || hintedBlanks.has(Number(diacritics.activeKey))}
          hintUsed={hintedBlanks.has(Number(diacritics.activeKey))}
        />
      )}

      {isPractice ? (
        // Задача "stay until next open", п.4 — practiceSet (живий, лише
        // ще неправильні) порожній: кнопка/помилка ховаються, зелені поля
        // вище (RISK 1, error-review-block.tsx тримає обгортку
        // змонтованою) лишаються видимі самі по собі.
        practiceSet.size > 0 && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={submitPractice}
              disabled={practiceCheck.pending}
              className={`self-start ${BUTTON_CHECK}`}
            >
              {practiceCheck.pending ? t("button.checking") : t("button.check")}
            </button>
            {practiceCheck.error && <p className="text-sm text-red-600 dark:text-red-400">{practiceCheck.error}</p>}
          </div>
        )
      ) : (
        <div className="flex flex-col gap-3">
          {!result ? (
            <div className="flex flex-col items-start gap-2">
              <button
                type="button"
                onClick={() => checkConfirm.attemptCheck(blankCount - filledCount, submitFillBlank)}
                disabled={pending}
                className={`self-start ${BUTTON_CHECK}`}
              >
                {pending ? t("button.checking") : t("button.check")}
              </button>
              {checkConfirm.confirming && (
                <CheckConfirmBar
                  unansweredCount={blankCount - filledCount}
                  onConfirm={() => checkConfirm.confirmCheck(submitFillBlank)}
                  onCancel={checkConfirm.cancelCheck}
                />
              )}
            </div>
          ) : (
            <TaskResult
              correct={result.correct}
              pointsEarned={result.pointsEarned}
              pointsPossible={result.pointsPossible}
              toggleTitle={t("panel.correctAnswers")}
              toggleCount={gapRows?.length}
              hintSummary={{ hintCount: hintUsedCount, reducesPoints: config.hintsReducePoints }}
            >
              {gapRows && <TaskResultGapRows rows={gapRows} />}
            </TaskResult>
          )}
          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        </div>
      )}
    </div>
  );
}
