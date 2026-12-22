"use client";

import { Fragment } from "react";
import { CalendarDays, Info, MapPin, Phone, type LucideIcon } from "lucide-react";
import { DelfReadingText } from "@/app/courses/[productId]/delf-reading-text";
import { splitNotesLines, type CeFrame, type NotesIconType } from "@/lib/delf/parse-ce-block";
import type { ExplicationHighlightRange } from "@/lib/delf/explication-highlights";
import { frenchNbsp } from "@/lib/text/french-typography";
import {
  initialsFrom,
  parseAnnonceContent,
  parseCourrierContent,
  parseEmailContent,
  parseForumContent,
  parseFormulaireContent,
  parseInterviewContent,
  parseLettreContent,
  parseMenuContent,
  parsePresseContent,
  parseSmsContent,
  parseTableauContent,
  parseWebContent,
} from "@/lib/delf/parse-frame-content";

// Рамка-тема оформлення документа DELF CE (задача "add themed document
// frames to the student CE reading block") — 15 тем, кожна в своїй
// функції нижче, диспетчеризовані одним switch (дозволений варіант
// "one file with a switch" із задачі). Сам текст для читання ЗАВЖДИ йде
// крізь DelfReadingText (.delf-frame-prose обгортка нижче нейтралізує її
// власну білу панель/рамку — усюди в рамках текст сидить просто на
// "паперовому" фоні самої рамки, слова лишаються клікабельними, жоден
// рядок ніколи не рендериться як картинка).
//
// frame === null -> та сама стара поведінка (назва документа + текст +
// приписки), без жодної зміни для вже наявного контенту без [[cadre]].
export function DelfDocumentFrame({
  frame,
  texte,
  titre,
  sousTitre,
  rubrique,
  etiquette,
  site,
  accroche,
  notes,
  notesIcon,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  accrocheHighlights,
  stackedColumns,
}: {
  frame: CeFrame | null;
  texte: string;
  titre: string | null;
  sousTitre: string | null;
  rubrique: string | null;
  etiquette: string | null;
  site: string | null;
  // "make the affiche frame look like a real advertising leaflet" —
  // лише AfficheFrame показує це окремо (заголовок у тілі документа);
  // будь-яка ІНША тема (і "без теми" нижче) просто не знає про accroche
  // — тут домальовуємо його НАЗАД як звичайний перший абзац texteWithAccroche
  // (а не мовчки губимо рядок), той самий принцип, що п.1 задачі.
  accroche: string | null;
  notes: string | null;
  // "make the affiche footer band optional and content-driven" — лише
  // AfficheFrame вибирає іконку нижньої стрічки за цим; інші теми
  // отримують його через {...common} нижче, але просто не читають
  // (п.3 задачі — "they ignore notesIcon").
  notesIcon: NotesIconType | null;
  productId: string;
  sourceId: string;
  allowAddWord: boolean;
  // "add an Explication panel to the student CE exercise rows" — лише
  // панель "Explication" (delf-ce-block.tsx) передає це, для СВОЄЇ
  // окремої другої копії документа; рядкова (row's own) копія цей проп
  // не отримує взагалі. Офсети — локальні щодо texte/accroche ОКРЕМО
  // (не об'єднаного texteWithAccroche). Підтримується для "без теми",
  // affiche, і (задача "add the Explication feature to the stacked DELF
  // CE exercises") presse/interview — ЛИШЕ коли stackedColumns=true
  // (offset-aware парсери нижче); решта 12 тем самі перекроюють texte
  // до непередбачуваних офсетів, тож підсвітка там НЕ застосовується
  // (документ рендериться коректно, просто без виділень); див. звіт
  // задачі.
  textHighlights?: ExplicationHighlightRange[];
  accrocheHighlights?: ExplicationHighlightRange[];
  // "new CE exercise layout for single-document clusters", п.2 — лише
  // delf-ce-block.tsx (isStacked, текстовий блок рядка) передає це; будь-
  // який інший виклик-сайт лишається без зміни (undefined -> PresseFrame
  // рендерить РІВНО як раніше). Читає лише PresseFrame нижче — інші 14
  // тем і "без теми" про цей проп не знають.
  stackedColumns?: boolean;
}) {
  const texteWithAccroche = accroche ? `${accroche}\n\n${texte}` : texte;

  if (!frame) {
    if (!textHighlights && !accrocheHighlights) {
      return (
        <>
          {renderPlainTitle(titre)}
          <Prose text={texteWithAccroche} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} />
          {notes && (
            <div className="delf-ce-notes-block">
              {splitNotesLines(notes).map((line, i) => (
                <p key={i} className="delf-ce-notes">
                  {line}
                </p>
              ))}
            </div>
          )}
        </>
      );
    }
    // Підсвітка потрібна — accroche/texte ОКРЕМИМИ Prose-викликами
    // (не об'єднаним texteWithAccroche), щоб офсети кожного лишались
    // локальними щодо свого власного рядка.
    return (
      <>
        {renderPlainTitle(titre)}
        <div className="flex flex-col gap-3">
          {accroche && (
            <Prose
              text={accroche}
              productId={productId}
              sourceId={`${sourceId}-accroche`}
              allowAddWord={allowAddWord}
              highlightRanges={accrocheHighlights}
            />
          )}
          <Prose
            text={texte}
            productId={productId}
            sourceId={sourceId}
            allowAddWord={allowAddWord}
            highlightRanges={textHighlights}
          />
        </div>
        {notes && (
          <div className="delf-ce-notes-block">
            {splitNotesLines(notes).map((line, i) => (
              <p key={i} className="delf-ce-notes">
                {line}
              </p>
            ))}
          </div>
        )}
      </>
    );
  }

  const common = { productId, sourceId, allowAddWord, titre, sousTitre, rubrique, etiquette, site, notes, notesIcon };

  return (
    <div className="delf-frame" data-palette={frame.palette} data-frame={frame.name}>
      {frame.name === "affiche" && (
        <AfficheFrame
          texte={texte}
          accroche={accroche}
          textHighlights={textHighlights}
          accrocheHighlights={accrocheHighlights}
          {...common}
        />
      )}
      {frame.name === "web" && <WebFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "email" && <EmailFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "sms" && <SmsFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "formulaire" && <FormulaireFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "carte" && <CarteFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "annonce" && <AnnonceFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "presse" && (
        <PresseFrame
          texte={texteWithAccroche}
          stackedColumns={stackedColumns}
          textHighlights={textHighlights}
          {...common}
        />
      )}
      {frame.name === "interview" && (
        <InterviewFrame
          texte={texteWithAccroche}
          stackedColumns={stackedColumns}
          textHighlights={textHighlights}
          {...common}
        />
      )}
      {frame.name === "tableau" && <TableauFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "panneau" && <PanneauFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "menu" && <MenuFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "forum" && <ForumFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "lettre" && <LettreFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "courrier" && <CourrierFrame texte={texteWithAccroche} {...common} />}
    </div>
  );
}

function renderPlainTitle(titre: string | null) {
  if (!titre) return null;
  const m = titre.match(/^(Document\s+\d+)\s*[—–-]\s*(.+)$/i);
  if (m) {
    return (
      <p className="delf-ce-doc-title">
        <span className="delf-ce-doc-badge">{m[1]}</span>
        <span>{m[2]}</span>
      </p>
    );
  }
  return <p className="delf-ce-doc-title">{titre}</p>;
}

// Спільна обгортка для кожного фрагмента, що йде крізь DelfReadingText —
// .delf-frame-prose (globals.css) нейтралізує власну панель/рамку
// DelfReadingText, текст сідає просто на фон самої теми.
function Prose({
  text,
  productId,
  sourceId,
  allowAddWord,
  highlightRanges,
}: {
  text: string;
  productId: string;
  sourceId: string;
  allowAddWord: boolean;
  highlightRanges?: ExplicationHighlightRange[];
}) {
  return (
    <div className="delf-frame-prose">
      <DelfReadingText
        text={text}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        highlightRanges={highlightRanges}
      />
    </div>
  );
}

// Розбиває texte на абзаци за ПОРОЖНІМИ рядками, РАЗОМ із абсолютним
// офсетом початку КОЖНОГО абзацу в ОРИГІНАЛЬНОМУ texte (задача "add an
// Explication panel to the student CE exercise rows", п.3) — потрібно,
// щоб локалізувати textHighlights (офсети щодо ВСЬОГО texte) під кожен
// окремий абзац (офсети щодо лише цього абзацу, AfficheFrame нижче).
// абзац лишає свої власні одиночні переноси рядків/буліти (DelfReadingText
// сам рендерить white-space:pre-wrap, тут нічого додатково не ламаємо).
// Без порожніх рядків у вхідному тексті — один абзац, той самий вигляд,
// що й раніше (зворотна сумісність, п.3 задачі).
type Paragraph = { text: string; start: number };

function splitParagraphs(text: string): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  const re = /\n[ \t]*\n+/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  function push(raw: string, rawStart: number) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    paragraphs.push({ text: trimmed, start: rawStart + (raw.length - raw.trimStart().length) });
  }
  while ((match = re.exec(text))) {
    push(text.slice(lastIndex, match.index), lastIndex);
    lastIndex = match.index + match[0].length;
  }
  push(text.slice(lastIndex), lastIndex);
  return paragraphs;
}

// Переносить textHighlights (офсети щодо ВСЬОГО texte) у ЛОКАЛЬНІ офсети
// одного абзацу (AfficheFrame нижче) — лише ті діапазони, що реально
// перетинають цей абзац; відсічені по межах абзацу (Math.max/min), щоб
// фраза, що випадково перетнула межу двох абзаців (малоймовірно для
// EVIDENCE, що описує суцільну фразу, але безпечно на випадок).
function localizeHighlights(
  ranges: ExplicationHighlightRange[] | undefined,
  paragraphStart: number,
  paragraphLength: number
): ExplicationHighlightRange[] | undefined {
  if (!ranges) return undefined;
  const paragraphEnd = paragraphStart + paragraphLength;
  const local = ranges
    .filter((r) => r.start < paragraphEnd && r.end > paragraphStart)
    .map((r) => ({
      n: r.n,
      start: Math.max(0, r.start - paragraphStart),
      end: Math.min(paragraphLength, r.end - paragraphStart),
    }));
  return local.length > 0 ? local : undefined;
}

// Розбиває абзац НА ОКРЕМІ РЯДКИ (не на абзаци — одинарні "\n", не
// "\n\s*\n+"), з абсолютними офсетами щодо ПОЧАТКУ ОРИГІНАЛЬНОГО тексту
// (не щодо абзацу) — задача "add the Explication feature to the stacked
// DELF CE exercises", п.5/6: приписки presse й рядки питання/відповіді
// interview потребують офсетів по РЯДКАХ усередині вже знайденого
// абзацу. baseOffset — абсолютний офсет початку вхідного `text` (типово
// paragraph.start). Той самий push-патерн, що splitParagraphs вище.
function splitLinesWithOffsets(text: string, baseOffset: number): Paragraph[] {
  const result: Paragraph[] = [];
  const re = /\r\n|\r|\n/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  function push(raw: string, rawStart: number) {
    const trimmed = raw.trim();
    if (!trimmed) return;
    result.push({ text: trimmed, start: baseOffset + rawStart + (raw.length - raw.trimStart().length) });
  }
  while ((match = re.exec(text))) {
    push(text.slice(lastIndex, match.index), lastIndex);
    lastIndex = match.index + match[0].length;
  }
  push(text.slice(lastIndex), lastIndex);
  return result;
}

// presse, з офсетами (задача, п.5/6) — та сама семантика, що
// parsePresseContent+splitPresseFootnotes (parse-frame-content.ts:
// перший абзац -> chapeau, решта -> body/footnotes за першим символом
// "*" першого рядка, приписки додатково розбиті на окремі рядки), але
// тепер кожен шматок несе свій ABSOLUTE .start щодо ОРИГІНАЛЬНОГО texte
// — потрібно лише для stackedColumns (Exercice 2/3 presse): 50/50-
// розкладка (Exercice 1) і далі йде через parsePresseContent без
// офсетів, байтово незмінена.
function splitPresseContentOffsets(texte: string): {
  chapeau: Paragraph | null;
  body: Paragraph[];
  footnotes: Paragraph[];
} {
  const paras = splitParagraphs(texte);
  if (paras.length === 0) return { chapeau: null, body: [], footnotes: [] };
  const [chapeau, ...rest] = paras;
  const footnoteParas = rest.filter((p) => (p.text.split(/\r\n|\r|\n/)[0]?.trim() ?? "").startsWith("*"));
  const bodyParas = rest.filter((p) => !footnoteParas.includes(p));
  const footnotes = footnoteParas.flatMap((p) => splitLinesWithOffsets(p.text, p.start));
  return { chapeau, body: bodyParas, footnotes };
}

// interview, з офсетами (задача, п.5/6) — та сама семантика, що
// parseInterviewContent (perse-frame-content.ts: абзац, чий ПЕРШИЙ
// рядок закінчується на "?", стає qa-парою question+answer; інакше —
// простий текст), лише з ABSOLUTE .start для КОЖНОГО з двох шматків
// qa-пари окремо (кожен іде крізь ОКРЕМИЙ Prose-виклик, офсети мають
// бути локальними щодо СВОЄЇ половини, не щодо всього абзацу). Лише для
// stackedColumns (Exercice 3) — 50/50-розкладка лишається на
// parseInterviewContent без офсетів, байтово незмінена.
type InterviewEntryOffsets =
  | { kind: "qa"; question: Paragraph; answer: Paragraph }
  | { kind: "text"; text: Paragraph };

function parseInterviewOffsets(texte: string): InterviewEntryOffsets[] {
  return splitParagraphs(texte).map((p): InterviewEntryOffsets => {
    const lines = p.text.split(/\r\n|\r|\n/);
    const first = lines[0].trim();
    if (first.endsWith("?")) {
      const answerRaw = lines.slice(1).join("\n");
      const answerText = answerRaw.trim();
      const answerOffsetInPara = lines[0].length + 1 + (answerRaw.length - answerRaw.trimStart().length);
      return {
        kind: "qa",
        question: { text: first, start: p.start },
        answer: { text: answerText, start: p.start + answerOffsetInPara },
      };
    }
    return { kind: "text", text: p };
  });
}

type FrameCommonProps = {
  productId: string;
  sourceId: string;
  allowAddWord: boolean;
  titre: string | null;
  sousTitre: string | null;
  rubrique: string | null;
  etiquette: string | null;
  site: string | null;
  notes: string | null;
  // "make the affiche footer band optional and content-driven" — лише
  // AfficheFrame нижче читає це; усі інші теми отримують проп (через
  // {...common}, DelfDocumentFrame), але ігнорують (п.3 задачі).
  notesIcon: NotesIconType | null;
};

// Іконка нижньої стрічки affiche за типом [[notes:TYPE]] — null (без типу
// чи невідомий тип) означає БЕЗ іконки (п.2 задачі: "Remove the automatic
// calendar icon for typed-less notes" — на відміну від commit 80b0c52,
// де CalendarDays показувався завжди).
const AFFICHE_NOTES_ICONS: Record<NotesIconType, LucideIcon> = {
  calendrier: CalendarDays,
  contact: Phone,
  lieu: MapPin,
  info: Info,
};

// ---- affiche --------------------------------------------------------------
// "make the affiche frame look like a real advertising leaflet, variant B" —
// accroche (гасло, якщо є) — заголовок ТІЛА документа (не шапки), 19px
// sans-serif жирний, крізь DelfReadingText (слова й далі клікабельні);
// texte — розбитий на абзаци (splitParagraphs вище), кожен крізь окремий
// DelfReadingText-виклик; notes — нижня стрічка-банер замість дрібного
// приглушеного тексту (інші теми з [[notes]] — зірочки-примітки — цієї
// стрічки не чіпають, лише affiche).
function AfficheFrame({
  texte,
  titre,
  sousTitre,
  accroche,
  notes,
  notesIcon,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  accrocheHighlights,
}: FrameCommonProps & {
  texte: string;
  accroche: string | null;
  textHighlights?: ExplicationHighlightRange[];
  accrocheHighlights?: ExplicationHighlightRange[];
}) {
  const paragraphs = splitParagraphs(texte);
  const NotesIcon = notesIcon ? AFFICHE_NOTES_ICONS[notesIcon] : null;
  return (
    <div className="border-2 rounded-[10px] overflow-hidden" style={{ borderColor: "var(--f-main)" }}>
      <div className="px-3 py-2.5" style={{ background: "var(--f-main)" }}>
        <p className="text-white text-[16px] font-medium leading-snug">{titre}</p>
        {sousTitre && <p className="text-white/85 text-[13px] mt-0.5">{sousTitre}</p>}
      </div>
      <div className="p-3">
        {accroche && (
          <div className="delf-frame-prose delf-frame-affiche-headline">
            <DelfReadingText
              text={accroche}
              productId={productId}
              sourceId={`${sourceId}-accroche`}
              allowAddWord={allowAddWord}
              highlightRanges={accrocheHighlights}
            />
          </div>
        )}
        {paragraphs.map((paragraph, i) => (
          <div key={i} className="delf-frame-prose delf-frame-affiche-paragraph">
            <DelfReadingText
              text={paragraph.text}
              productId={productId}
              sourceId={`${sourceId}-p-${i}`}
              allowAddWord={allowAddWord}
              highlightRanges={localizeHighlights(textHighlights, paragraph.start, paragraph.text.length)}
            />
          </div>
        ))}
      </div>
      {notes && (
        <div className="delf-frame-affiche-footer">
          {NotesIcon && <NotesIcon size={16} aria-hidden="true" className="delf-frame-affiche-footer-icon" />}
          <div className="delf-frame-prose delf-frame-affiche-footer-text">
            <DelfReadingText
              text={notes}
              productId={productId}
              sourceId={`${sourceId}-notes`}
              allowAddWord={allowAddWord}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ---- web --------------------------------------------------------------
function WebFrame({ texte, titre, sousTitre, site, productId, sourceId, allowAddWord }: FrameCommonProps & { texte: string }) {
  const { body, buttonText } = parseWebContent(texte);
  const brand = !sousTitre && site ? site : sousTitre;
  return (
    <div className="rounded-[10px] overflow-hidden border" style={{ borderColor: "var(--f-divider, #e4cf94)" }}>
      <div
        className="flex items-center gap-1.5 px-3 py-1.5"
        style={{ background: "var(--f-chrome, #ececf2)" }}
      >
        <span className="h-2 w-2 rounded-full bg-[#e4cf94]" />
        <span className="h-2 w-2 rounded-full bg-[#e4cf94]" />
        <span className="h-2 w-2 rounded-full bg-[#e4cf94]" />
        {site && (
          <span
            className="ml-2 inline-flex rounded-full px-2.5 py-0.5 text-[12px] border"
            style={{
              background: "var(--f-paper, #ffffff)",
              color: "var(--f-secondary, #5a5680)",
              borderColor: "var(--f-divider, #e4cf94)",
            }}
          >
            {site}
          </span>
        )}
      </div>
      <div className="px-3 py-2" style={{ background: "var(--f-main)" }}>
        <p className="text-white text-[13px] font-medium">{brand}</p>
      </div>
      <div className="p-3">
        {titre && (
          <p className="text-[17px] font-medium mb-2" style={{ color: "var(--f-accent, var(--f-main))" }}>
            {titre}
          </p>
        )}
        <Prose text={body} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} />
        {buttonText && (
          <span
            role="button"
            aria-hidden="true"
            tabIndex={-1}
            className="mt-3 inline-flex rounded-[6px] px-3 py-1.5 text-[13px] font-medium text-white select-none"
            style={{ background: "var(--f-main)" }}
          >
            {buttonText}
          </span>
        )}
      </div>
    </div>
  );
}

// ---- email --------------------------------------------------------------
function EmailFrame({ texte, productId, sourceId, allowAddWord }: FrameCommonProps & { texte: string }) {
  const { headers, body, initials } = parseEmailContent(texte);
  return (
    <div className="rounded-[10px] overflow-hidden">
      <div className="flex items-start gap-2.5 p-3" style={{ background: "var(--f-soft)" }}>
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-medium"
          style={{
            background: "var(--f-soft)",
            color: "var(--f-accent, var(--f-main))",
            border: "1.5px solid var(--f-main)",
          }}
        >
          {initials}
        </span>
        <div className="min-w-0 flex flex-col gap-0.5">
          {headers.map((h, i) => (
            <p key={i} className="text-[13px] min-w-0 break-words">
              <span className="font-medium" style={{ color: "var(--f-accent, var(--f-main))" }}>
                {h.label} :{" "}
              </span>
              {h.value}
            </p>
          ))}
        </div>
      </div>
      <div className="p-3">
        <Prose text={body} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} />
      </div>
      <div className="h-1" style={{ background: "var(--f-main)" }} />
    </div>
  );
}

// ---- sms --------------------------------------------------------------
function SmsFrame({ texte, titre, productId, sourceId, allowAddWord }: FrameCommonProps & { texte: string }) {
  const bubbles = parseSmsContent(texte);
  const initials = titre ? initialsFrom(titre) : "";
  return (
    <div className="rounded-[10px] overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2" style={{ background: "var(--f-main)" }}>
        <span
          className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full text-[11px] font-medium"
          style={{ background: "#f3d98b", color: "#1a1640" }}
        >
          {initials}
        </span>
        <p className="text-white text-[14px] font-medium">{titre}</p>
      </div>
      <div className="flex flex-col gap-2 p-3" style={{ background: "var(--f-paper, #f4f4f8)" }}>
        {bubbles.map((b, i) => (
          <div key={i} className={`flex ${b.direction === "out" ? "justify-end" : "justify-start"}`}>
            <div
              className="max-w-[85%] min-w-0 rounded-[12px] px-3 py-2 text-[14px] break-words"
              style={
                b.direction === "out"
                  ? { background: "var(--f-soft)", color: "var(--f-ink, #1a1640)" }
                  : {
                      background: "var(--f-paper, #ffffff)",
                      color: "var(--f-ink, #1a1640)",
                      border: "1px solid var(--f-divider, #e4e4ef)",
                    }
              }
            >
              <div className="delf-frame-prose">
                <DelfReadingText
                  text={b.text}
                  productId={productId}
                  sourceId={`${sourceId}-sms-${i}`}
                  allowAddWord={allowAddWord}
                  sourceTitle={titre}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---- formulaire ---------------------------------------------------------
function FormulaireFrame({ texte, titre, productId, sourceId, allowAddWord }: FrameCommonProps & { texte: string }) {
  const fields = parseFormulaireContent(texte);
  return (
    <div className="rounded-[10px] overflow-hidden border" style={{ borderColor: "var(--f-divider, #e4cf94)" }}>
      <div className="px-3 py-2" style={{ background: "var(--f-main)" }}>
        <p className="text-white text-[14px] font-medium">{titre}</p>
      </div>
      <div className="flex flex-col gap-3 p-3">
        {fields.map((f, i) => {
          if (f.kind === "field") {
            return (
              <div key={i} className="flex flex-col gap-1">
                <label className="text-[13px] font-medium" style={{ color: "var(--f-secondary, #5a5680)" }}>
                  {f.label}
                </label>
                <div className="h-5 border-b" style={{ borderColor: "var(--f-main)" }} />
              </div>
            );
          }
          if (f.kind === "checkbox") {
            return (
              <div key={i} className="flex items-center gap-2">
                <span className="h-[13px] w-[13px] shrink-0 rounded-[2px] border" style={{ borderColor: "var(--f-main)" }} />
                <span className="text-[13px]">{f.label}</span>
              </div>
            );
          }
          if (f.kind === "button") {
            return (
              <span
                key={i}
                role="button"
                aria-hidden="true"
                tabIndex={-1}
                className="self-start rounded-[6px] px-3 py-1.5 text-[13px] font-medium select-none"
                style={{
                  background: "var(--f-soft)",
                  color: "var(--f-accent, var(--f-main))",
                  border: "1px solid var(--f-main)",
                }}
              >
                {f.label}
              </span>
            );
          }
          return (
            <div key={i} className="delf-frame-prose">
              <DelfReadingText text={f.text} productId={productId} sourceId={`${sourceId}-form-${i}`} allowAddWord={allowAddWord} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---- carte --------------------------------------------------------------
function CarteFrame({ texte, titre, sousTitre, productId, sourceId, allowAddWord }: FrameCommonProps & { texte: string }) {
  return (
    <div
      className="p-[3px] rounded-[10px]"
      style={{ background: "var(--f-paper-warm, #fbf4ea)", border: "1.5px solid var(--f-main)" }}
    >
      <div
        className="rounded-[8px] p-4 text-center"
        style={{ border: "1px dashed var(--f-main)", background: "var(--f-paper-warm, #fbf4ea)" }}
      >
        {sousTitre && (
          <p className="text-[13px] font-medium mb-1" style={{ color: "var(--f-accent, var(--f-main))" }}>
            {sousTitre}
          </p>
        )}
        {titre && <p className="text-[18px] font-medium mb-3">{titre}</p>}
        <div className="text-left">
          <Prose text={texte} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} />
        </div>
      </div>
    </div>
  );
}

// ---- annonce ------------------------------------------------------------
function AnnonceFrame({ texte, titre, etiquette, productId, sourceId, allowAddWord }: FrameCommonProps & { texte: string }) {
  const { body, contact } = parseAnnonceContent(texte);
  return (
    <div className="rounded-[10px] p-3" style={{ border: "1.5px dashed var(--f-main)" }}>
      {etiquette && (
        <span
          className="inline-flex rounded-full px-2.5 py-0.5 text-[13px] text-white font-medium mb-2"
          style={{ background: "var(--f-main)" }}
        >
          {etiquette}
        </span>
      )}
      {titre && <p className="text-[15px] font-medium mb-2">{titre}</p>}
      <Prose text={body} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} />
      {contact && (
        <p
          className="mt-2 rounded-[6px] px-2.5 py-1.5 text-[13px]"
          style={{ background: "var(--f-soft)", color: "var(--f-ink, #1a1640)" }}
        >
          Contact : {contact}
        </p>
      )}
    </div>
  );
}

// "dark theme fix for DELF article footnotes" — [[notes]] (приписки/
// джерело, splitNotesLines) часто самі починаються з "*" на рядок
// (той самий авторський маркер, що footnotes.map нижче для body-тексту);
// провідну зірочку тут треба відокремити у свій <span> (для темного
// #f3d98b/жирного), решта рядка лишається plain-текстом — тож просто
// рядковий .slice, без офсетів/підсвітки (ці рядки взагалі не йдуть
// крізь DelfReadingText).
function splitLeadingAsterisk(line: string): { marker: boolean; rest: string } {
  if (!line.startsWith("*")) return { marker: false, rest: line };
  return { marker: true, rest: line.slice(1) };
}

// ---- presse ------------------------------------------------------------
function PresseFrame({
  texte,
  titre,
  rubrique,
  notes,
  productId,
  sourceId,
  allowAddWord,
  stackedColumns,
  textHighlights,
}: FrameCommonProps & { texte: string; stackedColumns?: boolean; textHighlights?: ExplicationHighlightRange[] }) {
  // stackedColumns=false/undefined — РІВНО попередня поведінка (усі
  // абзаци, приписки включно, одним Prose-блоком у .delf-frame-presse-
  // columns, колонки за viewport-медіа нижче, textHighlights ІГНОРУЄТЬСЯ):
  // жоден наявний виклик-сайт (50/50-рядок Exercice 1, його власна
  // Explication-панель) не передає stackedColumns, тож лишається
  // байтово незмінним незалежно від задачі "add the Explication feature
  // to the stacked DELF CE exercises" (п.6: presse/interview highlighting
  // — лише для Exercice 2/3, stackedColumns, щоб не "changing how
  // Exercise 1 looks or works", навіть якщо колись Exercise 1 матиме
  // presse-документ із [[explication]]).
  if (!stackedColumns) {
    const { chapeau, columns } = parsePresseContent(texte);
    return (
      <div className="p-3">
        {rubrique && (
          <p
            className="inline-block text-[13px] font-medium pb-1 mb-2"
            style={{ color: "var(--f-accent, var(--f-main))", borderBottom: "2px solid var(--f-main)" }}
          >
            {rubrique}
          </p>
        )}
        {titre && <p className="font-serif mb-2 delf-frame-article-title">{titre}</p>}
        {chapeau && (
          <p className="mb-2 delf-frame-standfirst" style={{ color: "var(--f-secondary, #5a5680)" }}>
            {frenchNbsp(chapeau)}
          </p>
        )}
        <div className="delf-frame-presse-columns">
          <Prose text={frenchNbsp(columns.join("\n\n"))} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} />
        </div>
        {notes && (
          <div className="mt-2 pt-2 border-t" style={{ borderColor: "var(--f-divider, #e4cf94)" }}>
            {splitNotesLines(notes).map((line, i) => {
              const { marker, rest } = splitLeadingAsterisk(line);
              return (
                <p
                  key={i}
                  className={`text-[13px] delf-frame-notes-line ${i > 0 ? "mt-1" : ""}`}
                  style={{ color: "var(--f-secondary, #5a5680)" }}
                >
                  {marker && <span className="delf-frame-notes-asterisk">*</span>}
                  {frenchNbsp(rest)}
                </p>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // "add the Explication feature to the stacked DELF CE exercises",
  // п.5/6 — offset-aware split (splitPresseContentOffsets): той самий
  // chapeau/body/footnotes поділ, що раніше (parsePresseContent +
  // splitPresseFootnotes), лише з ABSOLUTE .start щодо ОРИГІНАЛЬНОГО
  // texte на кожному шматку — localizeHighlights нижче відсікає
  // textHighlights (офсети щодо ВСЬОГО texte, computeExplicationHighlights
  // у delf-ce-block.tsx) до діапазону КОЖНОГО окремого Prose-виклику.
  const { chapeau, body, footnotes } = splitPresseContentOffsets(texte);
  return (
    <div className="p-3">
      {rubrique && (
        <p
          className="inline-block text-[13px] font-medium pb-1 mb-2"
          style={{ color: "var(--f-accent, var(--f-main))", borderBottom: "2px solid var(--f-main)" }}
        >
          {rubrique}
        </p>
      )}
      {titre && <p className="font-serif mb-2 delf-frame-article-title">{titre}</p>}
      {chapeau && (
        <p className="mb-2 delf-frame-standfirst" style={{ color: "var(--f-secondary, #5a5680)" }}>
          {frenchNbsp(chapeau.text)}
        </p>
      )}
      <div className="delf-frame-presse-columns delf-frame-presse-columns--stacked">
        {body.map((para, i) => (
          <div key={i} className="delf-frame-presse-paragraph">
            <Prose
              text={frenchNbsp(para.text)}
              productId={productId}
              sourceId={`${sourceId}-p${i}`}
              allowAddWord={allowAddWord}
              highlightRanges={localizeHighlights(textHighlights, para.start, para.text.length)}
            />
          </div>
        ))}
      </div>
      {footnotes.length > 0 && (
        <div className="delf-frame-presse-footnotes">
          <div className="delf-frame-presse-footnotes-columns">
            {footnotes.map((f, i) => (
              <div
                key={i}
                className={`delf-frame-presse-footnote-item${f.text.startsWith("*") ? " delf-frame-footnote-has-marker" : ""}`}
              >
                <Prose
                  text={frenchNbsp(f.text)}
                  productId={productId}
                  sourceId={`${sourceId}-footnotes-${i}`}
                  allowAddWord={allowAddWord}
                  highlightRanges={localizeHighlights(textHighlights, f.start, f.text.length)}
                />
              </div>
            ))}
          </div>
        </div>
      )}
      {/* [[notes]] ("presse frame article text", п.2) — рядок на блок,
          той самий splitNotesLines, що "без теми" вище (DelfDocumentFrame),
          лише зі своїм інлайновим Tailwind-оформленням (не .delf-ce-notes
          — цей абзац завжди був самостійним стилем presse, не спільним
          класом). frenchNbsp (п.3) — notes тут НЕ проходить крізь Prose/
          DelfReadingText (простий текст, не клікабельний), тож трансформ
          безпечний незалежно від підсвітки/офсетів. */}
      {notes && (
        <div className="mt-2 pt-2 border-t" style={{ borderColor: "var(--f-divider, #e4cf94)" }}>
          {splitNotesLines(notes).map((line, i) => {
            const { marker, rest } = splitLeadingAsterisk(line);
            return (
              <p
                key={i}
                className={`text-[13px] delf-frame-notes-line ${i > 0 ? "mt-1" : ""}`}
                style={{ color: "var(--f-secondary, #5a5680)" }}
              >
                {marker && <span className="delf-frame-notes-asterisk">*</span>}
                {frenchNbsp(rest)}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---- interview ----------------------------------------------------------
function InterviewFrame({
  texte,
  titre,
  rubrique,
  productId,
  sourceId,
  allowAddWord,
  stackedColumns,
  textHighlights,
}: FrameCommonProps & { texte: string; stackedColumns?: boolean; textHighlights?: ExplicationHighlightRange[] }) {
  // stackedColumns=false/undefined — РІВНО попередня поведінка
  // (parseInterviewContent, без офсетів/підсвітки) — Exercice 1 і будь-
  // який інший виклик-сайт без stackedColumns лишається байтово
  // незмінним, той самий принцип, що PresseFrame вище.
  if (!stackedColumns) {
    const entries = parseInterviewContent(texte);
    return (
      <div className="p-3">
        {titre && (
          <p className="mb-2 delf-frame-interview-title delf-frame-article-title" style={{ color: "var(--f-main)" }}>
            {titre}
          </p>
        )}
        <div className="flex flex-col gap-2.5">
          {entries.map((e, i) =>
            e.kind === "qa" ? (
              <Fragment key={i}>
                <p
                  className="rounded-[6px] px-2.5 py-1.5 text-[14px] font-medium delf-frame-interview-question"
                  style={{ background: "var(--f-soft)", color: "var(--f-accent, var(--f-main))" }}
                >
                  {e.question}
                </p>
                <div className="delf-frame-prose pl-1">
                  <DelfReadingText text={e.answer} productId={productId} sourceId={`${sourceId}-qa-${i}`} allowAddWord={allowAddWord} />
                </div>
              </Fragment>
            ) : (
              <div key={i} className="delf-frame-prose">
                <DelfReadingText text={e.text} productId={productId} sourceId={`${sourceId}-qa-${i}`} allowAddWord={allowAddWord} />
              </div>
            )
          )}
        </div>
      </div>
    );
  }

  // "add the Explication feature to the stacked DELF CE exercises",
  // п.5/6 — offset-aware qa-пари (parseInterviewOffsets): question тепер
  // теж крізь DelfReadingText (було простим текстом — ні підсвітки, ні
  // клікабельних слів), обгортку <p> замінено на <div> (block-елемент
  // DelfReadingText всередині <p> — невалідний HTML, браузер сам закрив
  // би <p> до нього). .delf-frame-prose нейтралізує власну
  // панель/padding DelfReadingText, щоб лавандовий чип question
  // лишався тим самим виглядом, що раніше.
  const entries = parseInterviewOffsets(texte);
  // "restyle the DELF CE interview frame", п.2 — lead ("the paragraph(s)
  // before the first question") — ПІДРЯД "text"-записи з САМОГО ПОЧАТКУ
  // entries (accroche, якщо був, тут УЖЕ перший такий запис — merge у
  // texteWithAccroche, DelfDocumentFrame вище, до будь-якого парсингу).
  // "text"-записи ПІСЛЯ першого "qa" (lead закінчився) лишаються
  // звичайним .delf-frame-prose абзацом нижче, той самий вигляд, що й
  // раніше.
  let leadEnd = 0;
  while (leadEnd < entries.length && entries[leadEnd].kind === "text") leadEnd += 1;
  const leadEntries = entries.slice(0, leadEnd) as Extract<InterviewEntryOffsets, { kind: "text" }>[];
  const restEntries = entries.slice(leadEnd);
  return (
    <div className="p-3">
      <p className="delf-frame-interview-rubrique">{rubrique ?? "Entretien"}</p>
      {titre && (
        <p className="mb-2 delf-frame-interview-title delf-frame-article-title" style={{ color: "var(--f-main)" }}>
          {titre}
        </p>
      )}
      {leadEntries.length > 0 && (
        <div className="delf-frame-interview-lead">
          {leadEntries.map((e, i) => (
            <div key={i} className="delf-frame-prose">
              <DelfReadingText
                text={e.text.text}
                productId={productId}
                sourceId={`${sourceId}-lead-${i}`}
                allowAddWord={allowAddWord}
                highlightRanges={localizeHighlights(textHighlights, e.text.start, e.text.text.length)}
              />
            </div>
          ))}
        </div>
      )}
      <div className="delf-frame-interview-qa-list">
        {restEntries.map((e, i) =>
          e.kind === "qa" ? (
            <div key={i} className="delf-frame-interview-qa">
              <div className="delf-frame-prose delf-frame-interview-question">
                <DelfReadingText
                  text={e.question.text}
                  productId={productId}
                  sourceId={`${sourceId}-qa-${i}-q`}
                  allowAddWord={allowAddWord}
                  highlightRanges={localizeHighlights(textHighlights, e.question.start, e.question.text.length)}
                />
              </div>
              <div className="delf-frame-prose delf-frame-interview-answer">
                <DelfReadingText
                  text={e.answer.text}
                  productId={productId}
                  sourceId={`${sourceId}-qa-${i}-a`}
                  allowAddWord={allowAddWord}
                  highlightRanges={localizeHighlights(textHighlights, e.answer.start, e.answer.text.length)}
                />
              </div>
            </div>
          ) : (
            <div key={i} className="delf-frame-prose">
              <DelfReadingText
                text={e.text.text}
                productId={productId}
                sourceId={`${sourceId}-qa-${i}`}
                allowAddWord={allowAddWord}
                highlightRanges={localizeHighlights(textHighlights, e.text.start, e.text.text.length)}
              />
            </div>
          )
        )}
      </div>
    </div>
  );
}

// ---- tableau ------------------------------------------------------------
function TableauFrame({ texte, productId, sourceId, allowAddWord }: FrameCommonProps & { texte: string }) {
  const segments = parseTableauContent(texte);
  return (
    <div className="p-3 flex flex-col gap-3 min-w-0">
      {segments.map((seg, i) =>
        seg.kind === "table" ? (
          <div key={i} className="min-w-0 overflow-x-auto">
            <table className="w-full text-[14px] border-collapse" style={{ tableLayout: "fixed" }}>
              <thead>
                <tr>
                  {seg.header.map((cell, ci) => (
                    <th
                      key={ci}
                      className="text-left font-medium text-[13px] px-2 py-1.5 text-white break-words"
                      style={{ background: "var(--f-main)", border: "1px solid var(--f-divider, #eee)" }}
                    >
                      {cell}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {seg.rows.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className="px-2 py-1.5 break-words align-top"
                        style={{ border: "1px solid var(--f-divider, #eee)" }}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div key={i} className="delf-frame-prose">
            <DelfReadingText text={seg.text} productId={productId} sourceId={`${sourceId}-tbl-${i}`} allowAddWord={allowAddWord} />
          </div>
        )
      )}
    </div>
  );
}

// ---- panneau ------------------------------------------------------------
function PanneauFrame({ texte, titre, productId, sourceId, allowAddWord }: FrameCommonProps & { texte: string }) {
  return (
    <div className="rounded-[10px] overflow-hidden" style={{ border: "2px solid var(--f-main)" }}>
      <div className="flex items-center gap-2 px-3 py-2" style={{ background: "var(--f-main)" }}>
        <Info size={16} aria-hidden="true" className="text-white shrink-0" />
        <p className="text-white text-[14px] font-medium">{titre}</p>
      </div>
      <div className="p-3">
        <Prose text={texte} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} />
      </div>
    </div>
  );
}

// ---- menu --------------------------------------------------------------
function MenuFrame({ texte, titre }: FrameCommonProps & { texte: string }) {
  const entries = parseMenuContent(texte);
  return (
    <div className="rounded-[10px] p-3" style={{ background: "var(--f-soft)", border: "1px solid var(--f-main)" }}>
      {titre && (
        <p className="font-serif text-[16px] font-bold text-center mb-3" style={{ color: "var(--f-accent, var(--f-main))" }}>
          {titre}
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        {entries.map((e, i) =>
          e.kind === "heading" ? (
            <p
              key={i}
              className="text-center text-[13px] font-medium mt-2"
              style={{ color: "var(--f-accent, var(--f-main))" }}
            >
              {e.text}
            </p>
          ) : (
            <div key={i} className="flex items-baseline gap-2 text-[14px]">
              <span className="min-w-0 truncate">{e.label}</span>
              <span className="flex-1 border-b border-dotted" style={{ borderColor: "var(--f-main)" }} />
              <span className="shrink-0">{e.price}</span>
            </div>
          )
        )}
      </div>
    </div>
  );
}

// ---- forum --------------------------------------------------------------
function ForumFrame({ texte, productId, sourceId, allowAddWord }: FrameCommonProps & { texte: string }) {
  const posts = parseForumContent(texte);
  return (
    <div className="p-3 flex flex-col gap-3">
      {posts.map((post, i) => (
        <div
          key={i}
          className={`flex items-start gap-2 min-w-0 ${post.reply ? "ml-[18px] pl-2.5" : ""}`}
          style={post.reply ? { borderLeft: "3px solid var(--f-main)" } : undefined}
        >
          <span
            className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full text-[12px] font-medium"
            style={{ background: "var(--f-soft)", color: "var(--f-accent, var(--f-main))" }}
          >
            {initialsFrom(post.author)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px]">
              <span className="font-medium" style={{ color: "var(--f-accent, var(--f-main))" }}>
                {post.author}
              </span>
              {post.date && <span style={{ color: "var(--f-secondary, #5a5680)" }}> · {post.date}</span>}
            </p>
            <div className="delf-frame-prose">
              <DelfReadingText text={post.text} productId={productId} sourceId={`${sourceId}-post-${i}`} allowAddWord={allowAddWord} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ---- lettre ------------------------------------------------------------
function LettreFrame({ texte, productId, sourceId, allowAddWord }: FrameCommonProps & { texte: string }) {
  const { sender, recipient, objet, body } = parseLettreContent(texte);
  return (
    <div className="p-3 flex flex-col gap-2.5">
      {sender && (
        <p className="text-right text-[13px] whitespace-pre-line" style={{ color: "var(--f-secondary, #5a5680)" }}>
          {sender}
        </p>
      )}
      {recipient && (
        <p className="text-[13px] whitespace-pre-line" style={{ color: "var(--f-secondary, #5a5680)" }}>
          {recipient}
        </p>
      )}
      {objet && (
        <p className="text-[14px] font-bold" style={{ color: "var(--f-accent, var(--f-main))" }}>
          Objet : {objet}
        </p>
      )}
      <Prose text={body} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} />
    </div>
  );
}

// ---- courrier -----------------------------------------------------------
function CourrierFrame({ texte, titre, productId, sourceId, allowAddWord }: FrameCommonProps & { texte: string }) {
  const { body, signature } = parseCourrierContent(texte);
  return (
    <div className="p-3">
      <p
        className="text-center font-serif text-[14px] font-bold py-1.5 mb-3"
        style={{
          borderTop: "3px double var(--f-ink, #1a1640)",
          borderBottom: "1px solid var(--f-ink, #1a1640)",
        }}
      >
        {titre}
      </p>
      <Prose text={body} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} />
      {signature && (
        <p className="text-right italic text-[13px] mt-2" style={{ color: "var(--f-secondary, #5a5680)" }}>
          — {signature}
        </p>
      )}
    </div>
  );
}
