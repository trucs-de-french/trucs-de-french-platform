"use client";

import { Fragment, useMemo, useRef, useState } from "react";
import { tokenizePlainText, type PlainToken } from "@/components/dictionary/plain-word-panel";
import { SavedWordsProvider } from "@/components/dictionary/saved-words-provider";
import { DelfAddWordCard } from "./delf-add-word-card";
import type { ExplicationHighlightRange } from "@/lib/delf/explication-highlights";

type SentenceSpan = { text: string; start: number; end: number };

// Межі речень за офсетами в ОРИГІНАЛЬНОМУ тексті (не окремий рендер на
// речення — токенізується ВЕСЬ текст одним масивом нижче, щоб жоден
// оригінальний пробіл/перенос рядка між реченнями не загубився, white-
// space:pre-wrap показує їх як є). Найменше рішення для звичайного DELF-
// тексту (короткий, без складних скорочень) — немає роздільника взагалі ->
// увесь текст одним "реченням".
function splitIntoSentenceSpans(text: string): SentenceSpan[] {
  const spans: SentenceSpan[] = [];
  const re = /[.!?…]+(?=\s|$)/gu;
  let start = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    const end = match.index + match[0].length;
    spans.push({ start, end, text: text.slice(start, end).trim() });
    start = end;
  }
  if (start < text.length) spans.push({ start, end: text.length, text: text.slice(start).trim() });
  return spans.length > 0 ? spans : [{ start: 0, end: text.length, text }];
}

function sentenceAtOffset(spans: SentenceSpan[], offset: number, fallback: string): string {
  return spans.find((s) => offset >= s.start && offset < s.end)?.text || fallback;
}

// Офсети [start,end) для КОЖНОГО токена (задача "add an Explication
// panel to the student CE exercise rows", п.3) — tokenizePlainText дає
// start лише для "word"-токенів (plain-word-panel.tsx), тут рахуємо
// власний прохідний курсор для ВСІХ токенів (включно з "literal" —
// пробіли/розділові знаки), щоб підсвітка охоплювала фразу суцільно,
// без розривів на пробілах усередині неї.
type TokenSpan = { tok: PlainToken; start: number; end: number };

function tokenSpansOf(tokens: PlainToken[]): TokenSpan[] {
  let cursor = 0;
  return tokens.map((tok) => {
    const start = cursor;
    cursor += tok.text.length;
    return { tok, start, end: cursor };
  });
}

// Текст для читання DELF CE (задача A+B) — спільний для кількох завдань
// блоку (task_groups.content_text, той самий блок, що вже "+ Блок" на
// сторінці тесту), показаний ОДИН раз над ними (TaskGroupBlock). allowAddWord
// (задача B.3) — єдиний перемикач "додавання слів": у звичайному
// (нетаймованому) режимі true; у режимі "Examen" (ще не побудований —
// delf-mode-tabs.tsx лишається текстовою заглушкою) має бути false, доки
// відповіді не здані — виклик цього компонента звідти просто не існує,
// тож нічого вмикати не потрібно. false — провайдер словника не монтується
// взагалі (ні кліків, ні записів у saved_words).
export function DelfReadingText({
  text,
  productId,
  sourceId,
  sourceTitle,
  allowAddWord,
  highlightRanges,
}: {
  text: string;
  productId: string;
  sourceId: string;
  sourceTitle?: string | null;
  allowAddWord: boolean;
  // "add an Explication panel to the student CE exercise rows", п.3 —
  // фрази-докази (EVIDENCE), підсвічені прямо в тексті, з номерною
  // позначкою після кожної. Лише панель "Explication" передає це
  // (delf-ce-block.tsx, через DelfDocumentFrame/Prose) — undefined для
  // звичайного рендеру рядка (жодної зміни вигляду деінде).
  highlightRanges?: ExplicationHighlightRange[];
}) {
  const sentenceSpans = useMemo(() => splitIntoSentenceSpans(text), [text]);
  const tokens = useMemo(() => tokenizePlainText(text), [text]);
  const tokenSpans = useMemo(() => tokenSpansOf(tokens), [tokens]);
  const containerRef = useRef<HTMLDivElement>(null);
  // Виставляється в handleSelectionEnd ПІСЛЯ реальної фрази-виділення —
  // наступний click окремого слова (той самий mouseup, що завершує drag,
  // бульбашиться й до onClick слова) один раз пропускається, щоб не
  // відкрити ДРУГУ картку поверх щойно відкритої для фрази.
  const justSelectedRef = useRef(false);
  const [card, setCard] = useState<{ word: string; context: string } | null>(null);

  function handleWordClick(start: number, word: string) {
    if (justSelectedRef.current) {
      justSelectedRef.current = false;
      return;
    }
    setCard({ word, context: sentenceAtOffset(sentenceSpans, start, word) });
  }

  // Виділення фрази (задача B.1 — "selecting a short phrase") — звичайне
  // браузерне виділення тексту (не кастомні сусідні chip-и, як
  // PlainWordPanel): контекстне речення — те, що МІСТИТЬ виділений текст
  // (достатньо надійно для короткого уривку DELF, без символьного
  // відстеження офсету виділення в DOM).
  function handleSelectionEnd() {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;
    const selected = selection.toString().trim();
    if (!selected || selected.length > 80) return;
    if (!containerRef.current?.contains(selection.anchorNode)) return;
    const context = sentenceSpans.find((s) => s.text.includes(selected))?.text ?? selected;
    justSelectedRef.current = true;
    setCard({ word: selected, context });
  }

  // Рендерить один токен (клікабельне слово, якщо clickable===true, інакше
  // звичайний текст), обгорнутий у <mark> підсвітки, якщо токен потрапляє в
  // ОДИН із highlightRanges — і номерну позначку одразу ПІСЛЯ останнього
  // токена цього діапазону. Спільна для обох гілок (allowAddWord true/
  // false) нижче — clickable=false тут вимикає й onClick/onKeyDown, і сам
  // role="button", не лише курсор/декорацію.
  function renderToken({ tok, start, end }: TokenSpan, i: number, clickable: boolean) {
    const range = highlightRanges?.find((r) => start < r.end && end > r.start);
    const isWordClickable = clickable && tok.type === "word" && tok.clickable;
    const content = isWordClickable ? (
      <span
        role="button"
        tabIndex={0}
        onClick={() => handleWordClick(tok.start, tok.text)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleWordClick(tok.start, tok.text);
          }
        }}
        className="delf-reading-word"
      >
        {tok.text}
      </span>
    ) : (
      <span>{tok.text}</span>
    );
    const isLastOfRange = !!range && (i === tokenSpans.length - 1 || tokenSpans[i + 1].start >= range.end);
    return (
      <Fragment key={i}>
        {range ? <mark className="delf-reading-highlight">{content}</mark> : content}
        {isLastOfRange && <sup className="delf-reading-highlight-badge">{range.n}</sup>}
      </Fragment>
    );
  }

  if (!allowAddWord) {
    return (
      <div className="delf-reading-panel delf-reading-text">
        {tokenSpans.map((span, i) => renderToken(span, i, false))}
      </div>
    );
  }

  return (
    <SavedWordsProvider
      sourceType="story"
      sourceId={sourceId}
      productId={productId}
      sourceTitle={sourceTitle ?? "Текст для читання"}
      initialSaved={[]}
    >
      <div className="delf-reading-panel">
        <div ref={containerRef} className="delf-reading-text" onMouseUp={handleSelectionEnd} onTouchEnd={handleSelectionEnd}>
          {tokenSpans.map((span, i) => renderToken(span, i, true))}
        </div>

        {card && (
          <DelfAddWordCard initialWord={card.word} initialContext={card.context} onClose={() => setCard(null)} />
        )}
      </div>
    </SavedWordsProvider>
  );
}
