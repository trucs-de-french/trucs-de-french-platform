"use client";

import { Fragment, useMemo, useRef, useState } from "react";
import { tokenizePlainText, type PlainToken } from "@/components/dictionary/plain-word-panel";
import { SavedWordsProvider } from "@/components/dictionary/saved-words-provider";
import { DelfAddWordCard } from "./delf-add-word-card";
import type { ExplicationHighlightRange } from "@/lib/delf/explication-highlights";
import { frenchNbsp } from "@/lib/text/french-typography";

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

// Фікс бага підсвітки Explication: коли фраза-доказ закінчується на
// "pilotes." і далі в тексті йде " « Nous…", tokenizePlainText склеює
// пробіл+розділові знаки МІЖ словами в ОДИН "literal"-токен (". « " —
// крапка, пробіл, відкриваюча « , пробіл, одним токеном) — тож токен, що
// частково потрапляє в highlightRange (лише крапка належить фразі-доказу),
// раніше тягнув у <mark> ВЕСЬ токен цілком, включно з « наступної цитати.
// Дозволено "приклеїти" до підсвітки лише ЗАКРИВНУ пунктуацію одразу після
// цитати (. , ; : ! ? » …), включно з нерозривним пробілом ПЕРЕД » ! ? ; :
// (типографська норма французької) — відкриваючі « або ( ніколи не
// приклеюються і лишаються поза підсвіткою, після номерної позначки.
const CLOSING_PUNCTUATION = new Set([".", ",", ";", ":", "!", "?", "»", "…"]);
const NBSP = " ";
const NBSP_FOLLOWERS = new Set(["»", "!", "?", ";", ":"]);

function closingAttachLength(text: string): number {
  let j = 0;
  while (j < text.length) {
    const ch = text[j];
    if (ch === NBSP && j + 1 < text.length && NBSP_FOLLOWERS.has(text[j + 1])) {
      j += 2;
      continue;
    }
    if (CLOSING_PUNCTUATION.has(ch)) {
      j += 1;
      continue;
    }
    break;
  }
  return j;
}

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

  // Рендерить вміст одного токена (клікабельне слово, якщо clickable===
  // true, інакше звичайний текст) — без жодної обгортки підсвітки, це
  // робить renderTokens нижче ОДИН раз на цілу фразу. clickable=false
  // вимикає й onClick/onKeyDown, і сам role="button", не лише курсор/
  // декорацію.
  function renderTokenContent({ tok }: TokenSpan, clickable: boolean) {
    const isWordClickable = clickable && tok.type === "word" && tok.clickable;
    if (isWordClickable) {
      return (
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
      );
    }
    // Нерозривні пробіли (frenchNbsp) застосовуються ЛИШЕ тут, до вже
    // токенізованого "literal"-шматка (пробіли/пунктуація) — ПІСЛЯ того,
    // як підсвітка-доказ (renderTokens нижче) співставила offsets із
    // ОРИГІНАЛЬНИМ текстом; символ-в-символ заміна (той самий довжина),
    // тож offsets лишаються коректними, а підсвітка не ламається.
    return <span>{tok.type === "literal" ? frenchNbsp(tok.text) : tok.text}</span>;
  }

  // "restyle the highlighted evidence in the DELF explanation panel",
  // п.1 — ОДНА суцільна підсвітка на фразу-доказ: групує ПІДРЯД токени,
  // що потрапляють у ТОЙ САМИЙ highlightRange (включно з пробільними
  // "literal"-токенами між словами фрази), в ОДИН <mark>, замість
  // окремого <mark> на кожен токен (що й давало "розірвані" заокруглені
  // кути між словами раніше) — box-decoration-break:clone (globals.css)
  // тоді коректно клонує заокруглені кінці на КОЖЕН рядок, якщо фраза
  // переноситься. Номерна позначка — одразу ПІСЛЯ закритого <mark>, що
  // саме так і раніше (isLastOfRange), лише тепер поза циклом групування.
  function renderTokens(clickable: boolean) {
    const nodes: React.ReactNode[] = [];
    let i = 0;
    while (i < tokenSpans.length) {
      const span = tokenSpans[i];
      const range = highlightRanges?.find((r) => span.start < r.end && span.end > r.start);
      if (!range) {
        nodes.push(<Fragment key={i}>{renderTokenContent(span, clickable)}</Fragment>);
        i += 1;
        continue;
      }
      const groupKey = i;
      const groupNodes: React.ReactNode[] = [];
      let trailingText = "";
      while (i < tokenSpans.length && tokenSpans[i].start < range.end && tokenSpans[i].end > range.start) {
        const current = tokenSpans[i];
        if (current.end > range.end) {
          // Токен (найчастіше "literal" — пробіл+пунктуація між словами)
          // виходить за межі range.end: лише закривна пунктуація одразу
          // після цитати приклеюється до підсвітки, решта (включно з
          // відкриваючою « наступної цитати) лишається поза <mark>, після
          // номерної позначки.
          const insideLen = range.end - current.start;
          const afterText = current.tok.text.slice(insideLen);
          const attachLen = closingAttachLength(afterText);
          const isLiteral = current.tok.type === "literal";
          const insideText = current.tok.text.slice(0, insideLen + attachLen);
          groupNodes.push(<Fragment key={i}>{isLiteral ? frenchNbsp(insideText) : insideText}</Fragment>);
          const rest = afterText.slice(attachLen);
          trailingText = isLiteral ? frenchNbsp(rest) : rest;
          i += 1;
          break;
        }
        groupNodes.push(<Fragment key={i}>{renderTokenContent(current, clickable)}</Fragment>);
        i += 1;
      }
      nodes.push(
        <mark key={`h-${groupKey}`} className="delf-reading-highlight">
          {groupNodes}
        </mark>
      );
      nodes.push(
        <sup key={`b-${groupKey}`} className="delf-reading-highlight-badge">
          {range.n}
        </sup>
      );
      if (trailingText) {
        nodes.push(<Fragment key={`t-${groupKey}`}>{trailingText}</Fragment>);
      }
    }
    return nodes;
  }

  if (!allowAddWord) {
    return <div className="delf-reading-panel delf-reading-text">{renderTokens(false)}</div>;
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
          {renderTokens(true)}
        </div>

        {card && (
          <DelfAddWordCard initialWord={card.word} initialContext={card.context} onClose={() => setCard(null)} />
        )}
      </div>
    </SavedWordsProvider>
  );
}
