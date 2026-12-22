"use client";

import { useState, type ReactNode } from "react";
import { sanitizeInstructionsHtml } from "@/lib/sanitize-instructions-html";
import { frenchNbspHtml } from "@/lib/text/french-typography";
import { HintBulb } from "./hint-bulb";
import { useT } from "@/lib/i18n/context";

// Єдина "зона заголовка" панелі задачі (дизайн-варіант 3) — перший елемент
// усередині .glass-block-panel, одразу над картками вправи: інструкція
// (FR / UK, рядок a), пілюля балів + пілюля підказки-лампочки (рядок b),
// тонка лінія-роздільник (c). Пагінація блоків (підпис "Блок N з M" +
// прогрес-смужка) більше не живе тут узагалі — вона переїхала у вкладки
// над панеллю (BlockTabs, block-navigation.tsx); пілюля балів тепер ЗАВЖДИ
// в рядку (b), незалежно від blockCount. Дані (бали/інструкція/підказка)
// лишаються СЕРВЕР-ОБЧИСЛЕНИМИ самим викликачем (як і раніше) — цей
// компонент лише розкладає вже готові значення у новий вигляд.
// Єдиний рендер рядка "FR-інструкція / UK-пояснення" (мокап "варіант 4") —
// раніше жив лише тут, інлайн; винесений в окрему функцію, щоб інші
// заголовки (flip-cards.tsx через TaskPanelHeader нижче, і будь-який
// майбутній виклик-сайт) не копіювали ту саму розмітку. fr/uk — уже
// санітизований HTML (sanitizeInstructionsHtml) або null/undefined.
// "/" рендериться лише коли ОБИДВА тексти не пусті; лишається всередині
// того самого inline-елемента, що й FR-текст (fr-group), тож не може
// перенестись на новий рядок окремо чи опинитись після UK-тексту.
// cabinetDragHintTouch/cabinetDragHintMouse — задача "cabinet phone: bring
// back pool drag hints" (owner report): сцена вже показує цю саму
// підказку ВСЕРЕДИНІ самого пулу (.word-pool-hint, globals.css) — там
// вона й лишається для публічної сторінки/десктопа/планшета. У кабінеті
// на телефоні (<640px) пул закріплений і компактний, .word-pool-hint там
// СХОВАНИЙ (окрема задача, 8464e64/f08e47a) — ЦЕЙ другий рядок під UK-
// підзавданням, видимий ЛИШЕ в .cabinet-panel на тому самому вужчому
// брейкпоінті (globals.css, .task-panel-cabinet-drag-hint), — дублікат
// ТОГО САМОГО тексту (ніякого нового формулювання), що й ніколи не
// показується РАЗОМ із пуловою версією (одна завжди CSS-схована, коли
// друга видима). touch/mouse — ТІ САМІ два <span> і той самий CSS-
// перемикач (.word-pool-hint-touch/-mouse, globals.css), що вже вмикає/
// вимикає потрібний варіант за (max-width:640px),(pointer:coarse) —
// жодної нової детекції дотику/миші тут не додано.
export function TaskInstructionLine({
  fr,
  uk,
  cabinetDragHintTouch,
  cabinetDragHintMouse,
}: {
  fr?: string | null;
  uk?: string | null;
  cabinetDragHintTouch?: string | null;
  cabinetDragHintMouse?: string | null;
}) {
  if (!fr && !uk) return null;
  return (
    <div className="task-panel-instruction-line">
      {fr && (
        <span className="task-panel-instruction-fr-group">
          <span
            className="task-panel-instruction-fr"
            data-instruction-fr=""
            dangerouslySetInnerHTML={{ __html: fr }}
          />
          {uk && (
            <span className="task-panel-instruction-slash" data-instruction-slash="">
              /
            </span>
          )}
        </span>
      )}
      {uk && (
        <span
          className="task-panel-instruction-uk"
          data-instruction-uk=""
          dangerouslySetInnerHTML={{ __html: uk }}
        />
      )}
      {(cabinetDragHintTouch || cabinetDragHintMouse) && (
        <p className="task-panel-cabinet-drag-hint" aria-hidden="false">
          {cabinetDragHintTouch && <span className="word-pool-hint-touch">{cabinetDragHintTouch}</span>}
          {cabinetDragHintMouse && <span className="word-pool-hint-mouse">{cabinetDragHintMouse}</span>}
        </p>
      )}
    </div>
  );
}

export function TaskPanelHeader({
  pointsText,
  instructionText,
  subInstructionText,
  cabinetDragHintTouch,
  cabinetDragHintMouse,
  hintText,
  counter,
  rightContent,
  compactHeader,
  compactPointsText,
}: {
  // blockCount/activeBlock/onChangeBlock/isBlockChecked/labels/blockLabel —
  // пагінація блоків більше не рендериться тут (переїхала у вкладки,
  // BlockTabs, block-navigation.tsx): лишаються в типі пропсів, щоб ~20
  // виклик-сайтів вправ, що й досі їх передають, не вимагали правок.
  blockCount?: number;
  activeBlock?: number;
  onChangeBlock?: (index: number) => void;
  isBlockChecked?: (index: number) => boolean;
  labels?: (string | undefined)[];
  // "Блок" (типово) / "Сторінка" (flip-cards.tsx).
  blockLabel?: string;
  // Уже готовий текст пілюлі балів ("6 балів", "3/6 балів") — викликач
  // вирішує, коли й що показати (pointsVisible/hidePoints/до чи після
  // перевірки), той самий принцип, що й раніше. Відсутній — пілюля не
  // рендериться.
  pointsText?: string;
  // Санітизується тут же (як і раніше в InstructionsText) — сире HTML з
  // БД, не довіряти без санітизації навіть повторно.
  instructionText?: string;
  subInstructionText?: string;
  // Текст пулової підказки "затисніть/перетягніть" (pool.dragHint*,
  // default-task-labels.ts/i18n) — відсутній/null для типів без пулу
  // (showInstructionLine тоді просто без другого рядка). Див. коментар
  // над TaskInstructionLine нижче.
  cabinetDragHintTouch?: string | null;
  cabinetDragHintMouse?: string | null;
  // Готовий текст підказки (hintExplanationText, hint-explanation.tsx) —
  // відсутній/null — пілюля підказки не рендериться.
  hintText?: string | null;
  // Пілюля-лічильник питань вікторини ("N / M") — поруч із пілюлею балів,
  // ліворуч від пілюлі підказки. total <= 1 — викликач сам не передає
  // counter (vocab-quiz.tsx ховає пілюлю на екрані результату й коли
  // питань замало для лічильника).
  counter?: { current: number; total: number } | null;
  // Мокап "варіант 1" — task-специфічні контролі праворуч у тому самому
  // інфо-рядку (зараз лише зум сітки word_search/crossword,
  // GridZoomControls) — відсутній, слот просто не рендериться.
  rightContent?: ReactNode;
  // Задача "refine the student DELF CE exercise block", п.7 — великий
  // заголовок + велика пілюля балів замінюються ОДНИМ малим рядком
  // (інструкція зліва, бали простим текстом справа, без пілюлі/зірки) над
  // карткою задачі всередині CE-блоку. "hidden" — рядок не рендериться
  // взагалі (dedup: кілька задач блоку зі СПІЛЬНОЮ інструкцією показують
  // рядок лише над першою, delf-ce-block.tsx). Відсутній — звичайна
  // поведінка цього компонента, без жодної зміни для будь-якого іншого
  // виклик-сайту.
  // "only" — задача "new CE exercise layout for single-document
  // clusters": для цього компонента поводиться ТОЧНО як "shown" (тут
  // рендериться лише сам компактний заголовок незалежно від режиму) —
  // відмінність "only"/"shown" важлива лише для caller'а (multiple-
  // choice.tsx/true-false.tsx: "only" там означає "і БІЛЬШЕ НІЧОГО, крім
  // цього заголовка", "shown" — "заголовок, а СИТКА/кнопка/результат
  // нижче як завжди").
  compactHeader?: "shown" | "hidden" | "only";
  // Задача "fix layout issues in the CE exercise rows", п.2 — вже
  // готовий текст пілюлі суми балів РЯДКА кластера ("8 балів" тощо, не
  // балів цієї конкретної задачі) — передається ЛИШЕ для першої задачі
  // кожного рядка (delf-ce-block.tsx), рендериться на тій самій лінії,
  // що інструкція (margin-left:auto, globals.css). Відсутній/null —
  // пілюля тут не рендериться (решта задач рядка, чи рядок без балів).
  compactPointsText?: string | null;
}) {
  const safeText = instructionText ? frenchNbspHtml(sanitizeInstructionsHtml(instructionText)) : null;
  const safeSub = subInstructionText ? frenchNbspHtml(sanitizeInstructionsHtml(subInstructionText)) : null;
  const showInstructionLine = !!safeText || !!safeSub;
  // Задача "Hint legend: keep the hint bubble always visible above the
  // task" — бульбашка-підказка тепер СТАТИЧНА: власники (crossword.tsx/
  // fill-blank.tsx/letter-gaps.tsx/letter-rearrangement.tsx/table-fill.tsx/
  // word-search.tsx) більше не гасять hintText після перевірки, тож тут
  // достатньо пам'ятати останній НЕпорожній текст (react-hooks/refs
  // забороняє читати ref.current під час рендеру — умовний setState під
  // час рендеру лишається офіційним React-паттерном "remember info from
  // previous render") і завжди показувати саме його — захист на випадок,
  // якщо якийсь виклик-сайт хвилинно пришле null під час перемикання
  // стану (block tabs, async результат), не ховаючи бульбашку в цю
  // мить. Типи, де підказок узагалі нема (isDelf чи конфіг без жодної
  // підказки), hintText лишається null із самого початку — lastHintText
  // тут теж null, пілюля не рендериться і місце під неї НЕ резервується.
  const [lastHintText, setLastHintText] = useState<string | null>(hintText ?? null);
  if (hintText && hintText !== lastHintText) setLastHintText(hintText);
  const effectiveHintText = hintText ?? lastHintText;
  const showPillsRow = !!pointsText || !!effectiveHintText || !!counter || !!rightContent;

  if (compactHeader === "hidden") return null;
  if (compactHeader === "shown" || compactHeader === "only") {
    // Задача "fix layout issues in the CE exercise rows", п.2 — пілюля
    // суми балів РЯДКА (compactPointsText, не pointsText — той і далі
    // лишається обчисленим, але тут не рендериться) повертається на цю
    // лінію, праворуч від інструкції (margin-left:auto, globals.css).
    if (!showInstructionLine && !compactPointsText) return null;
    return (
      <div className="task-panel-header task-panel-header--compact" data-task-header="">
        <div className="task-panel-header-compact-row">
          {showInstructionLine && <TaskInstructionLine fr={safeText} uk={safeSub} />}
          {compactPointsText && <span className="delf-ce-row-points-pill">{compactPointsText}</span>}
        </div>
      </div>
    );
  }

  if (!showInstructionLine && !showPillsRow) return null;

  return (
    <div className="task-panel-header" data-task-header="">
      {showInstructionLine && (
        <TaskInstructionLine
          fr={safeText}
          uk={safeSub}
          cabinetDragHintTouch={cabinetDragHintTouch}
          cabinetDragHintMouse={cabinetDragHintMouse}
        />
      )}
      {showPillsRow && (
        <div className="task-panel-pills-row">
          <div className="task-panel-pills-left">
            {pointsText && <PointsPill text={pointsText} />}
            {counter && <CounterPill current={counter.current} total={counter.total} />}
            {effectiveHintText && <HintPill text={effectiveHintText} />}
          </div>
          {rightContent && <div className="task-panel-controls-right">{rightContent}</div>}
        </div>
      )}
      <div className="task-panel-header-divider" data-header-divider="" />
    </div>
  );
}

// Остання вправа, що показувала пілюлю балів/прогрес-смужку в "рядку 1"
// панелі (flip-cards.tsx, TaskPanelProgressRow) тепер малює ту саму смужку
// вкладок, що й усі інші типи (BlockTabs, block-navigation.tsx) — сам
// TaskPanelProgressRow і BlockSegments, які він єдиний використовував,
// стали мертвим кодом і видалені разом.
export function PointsPill({ text }: { text: string }) {
  return (
    <span className="points-pill-gradient">
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="#f6dc8e"
        aria-hidden="true"
        className="points-pill-star"
      >
        <path d="M12 2l2.9 6.6 7.1.7-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.3l7.1-.7z" />
      </svg>
      {text}
    </span>
  );
}

// Лічильник питань вікторини ("N / M") у рядку (b) поруч із пілюлею балів
// (мокап "варіант 1") — замінює колишній тонкий прогрес-бар/текст
// "Питання N з M" під роздільником (vocab-quiz.tsx). role="status" +
// aria-live="polite" на самій пілюлі — зміна current/total (новий
// aria-label) оголошується скрінридером без окремого live-region-елемента.
export function CounterPill({ current, total }: { current: number; total: number }) {
  const { t } = useT();
  return (
    <span
      className="counter-pill"
      role="status"
      aria-live="polite"
      aria-label={t("aria.questionOfTotal", { current, total })}
    >
      <span className="counter-pill-current">{current}</span>
      <span className="counter-pill-total">{` / ${total}`}</span>
    </span>
  );
}

// Мокап "варіант 1" — коротка пілюля-підказка: лампочка — компактний
// 22px гурток (.task-panel-hint-bulb, globals.css — локальний override
// над стандартним 28px HintBulb, лише тут, бульбашка-кнопка підказки під
// реченням word_choice/chronological_order лишається стандартного
// розміру), текст короткий, з жирним напівжирним лейблом "Підказка:"
// перед ним (решта тексту — weight 600 через font-semibold на самому
// контейнері, лейбл локально переважає його font-bold'ом). Висота
// пілюлі — h-8 (32px), РІВНО як .points-pill-gradient/.task-result-chip
// (задача "стабільна висота рядка пілюль" — усі пілюлі одного рядка мають
// бути однієї висоти, інакше .task-panel-pills-row росте/стискається
// залежно від того, яка саме пілюля зараз показана).
// Задача "Chronological order: static hint legend with editable text" —
// chronological-order.tsx малює ВЛАСНИЙ заголовок (TaskInstructionLine +
// PointsPill напряму, не через TaskPanelHeader), тож не може передати
// hintText сюди звичайним пропом; export — щоб той файл міг вставити ТУ
// САМУ пілюлю (однаковий вигляд/клас/лампочка) у свій рядок .task-panel-
// pills-row/-left без дублювання розмітки.
export function HintPill({ text }: { text: string }) {
  const { t } = useT();
  return (
    <span className="task-panel-hint-pill inline-flex h-8 min-w-0 max-w-full items-center gap-2 rounded-full border border-[rgba(217,183,101,0.55)] bg-white px-3 font-body text-[14px] font-semibold text-[#6b4a14] dark:border-[rgba(243,217,139,0.28)] dark:bg-[var(--dark-surface-fill)] dark:text-[#f6dc8e]">
      <HintBulb state="available" as="span" className="task-panel-hint-bulb" />
      <span className="task-panel-hint-pill-text min-w-0">
        <span className="font-bold">{t("panel.hintPrefix")}</span> {text}
      </span>
    </span>
  );
}
