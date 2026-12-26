"use client";

import { Fragment } from "react";
import { CalendarDays, Info, MapPin, Phone, type LucideIcon } from "lucide-react";
import { DelfReadingText } from "@/app/courses/[productId]/delf-reading-text";
import { splitNotesLines, type CeFrame, type FrameVariante, type NotesIconType } from "@/lib/delf/parse-ce-block";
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
  journal,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  accrocheHighlights,
  notesHighlights,
  stackedColumns,
}: {
  frame: CeFrame | null;
  texte: string;
  titre: string | null;
  sousTitre: string | null;
  rubrique: string | null;
  etiquette: string | null;
  site: string | null;
  // [[journal]] (задача "add 3 layout variants for presse/web") — лише
  // PresseFrame (усі 3 нові варіанти) читає це; будь-яка інша тема й
  // "без теми" про нього не знають.
  journal?: string | null;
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
  // "add 3 layout variants for presse/web" — EVIDENCE-підсвітка всередині
  // [[notes]] (footnotes/джерело) — лише PresseFrame-варіанти a/b/c і
  // WebFrame (усі 4: без варіанту й a/b/c) читають це; presse БЕЗ
  // варіанту, affiche, interview лишаються РІВНО як сьогодні (notes там
  // або взагалі не крізь DelfReadingText, або підсвітка не підтримується
  // — задача явно забороняє їх чіпати).
  notesHighlights?: ExplicationHighlightRange[];
  // "new CE exercise layout for single-document clusters", п.2 — лише
  // delf-ce-block.tsx (isStacked, текстовий блок рядка) передає це; будь-
  // який інший виклик-сайт лишається без зміни (undefined -> PresseFrame
  // рендерить РІВНО як раніше). Читає лише PresseFrame нижче — інші 14
  // тем і "без теми" про цей проп не знають.
  stackedColumns?: boolean;
}) {
  const texteWithAccroche = accroche ? `${accroche}\n\n${texte}` : texte;

  if (!frame) {
    // Задача "show the 'Document N' label outside the frame" стосується
    // ЛИШЕ тем оформлення (frame !== null, нижче) — "без теми" тут уже
    // має власний вигляд бейджа (renderPlainTitle, inline у тому самому
    // рядку, не "всередині рамки", бо рамки взагалі немає) і задача його
    // не згадує, тож лишаємо байтово незмінним.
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

  // "show the 'Document N' label outside the frame instead of inside it"
  // — розбивається ОДИН раз тут, ПЕРЕД тим, як titre потрапляє у будь-
  // яку з 15 тем нижче (через common.titre): жодна тема НЕ торкається
  // цієї логіки сама, кожна й далі просто читає titre як завжди (вже
  // БЕЗ префікса) — той самий принцип "один choke point", що вже дає
  // {...common} для решти спільних полів. Content_text/parsed-дані для
  // оцінювання не чіпаються — це суто рендер-розбиття самого titre.
  const { label: docLabel, rest: titreRest } = splitDocumentLabel(titre);
  const common = {
    productId,
    sourceId,
    allowAddWord,
    titre: titreRest,
    sousTitre,
    rubrique,
    etiquette,
    site,
    notes,
    notesIcon,
  };

  return (
    // Обгортка — ОДИН корінь (не Fragment): виклик-сайт (delf-ce-block.tsx,
    // renderTextBlock) кладе DelfDocumentFrame НАПРЯМУ в grid-колонку
    // (.delf-ce-columns/.delf-ce-stacked-text) без власного <div>-обгортки
    // — Fragment із двома сестринськими дітьми тут розсипав би пілюлю й
    // .delf-frame у ДВА окремих grid-елементи замість одного. align-self
    // перенесено сюди (той самий принцип, що був на .delf-frame).
    <div className="delf-doc-frame-group">
      {docLabel && <p className="delf-doc-label-pill">{docLabel}</p>}
      <div
        className="delf-frame"
        data-palette={frame.palette}
        data-frame={frame.name}
        data-variant={frame.variante ?? undefined}
      >
      {frame.name === "affiche" && (
        <AfficheFrame
          texte={texte}
          accroche={accroche}
          textHighlights={textHighlights}
          accrocheHighlights={accrocheHighlights}
          {...common}
        />
      )}
      {frame.name === "web" && (
        <WebFrame
          texte={texte}
          accroche={accroche}
          journal={journal ?? null}
          variante={frame.variante}
          textHighlights={textHighlights}
          accrocheHighlights={accrocheHighlights}
          notesHighlights={notesHighlights}
          {...common}
        />
      )}
      {frame.name === "email" && <EmailFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "sms" && <SmsFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "formulaire" && <FormulaireFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "carte" && <CarteFrame texte={texteWithAccroche} {...common} />}
      {frame.name === "annonce" && (
        <AnnonceFrame
          texte={texte}
          accroche={accroche}
          variante={frame.variante}
          textHighlights={textHighlights}
          accrocheHighlights={accrocheHighlights}
          notesHighlights={notesHighlights}
          {...common}
        />
      )}
      {frame.name === "presse" && (
        <PresseFrame
          texte={texteWithAccroche}
          journal={journal ?? null}
          variante={frame.variante}
          stackedColumns={stackedColumns}
          textHighlights={textHighlights}
          notesHighlights={notesHighlights}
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
    </div>
  );
}

// "show the 'Document N' label outside the frame instead of inside it" —
// той самий regex, що renderPlainTitle/orgInitialsFromTitre нижче (dash
// — усі три варіанти тире: —, – чи -), лише з `.*` замість `.+` для
// REST: автор міг лишити порожньо після тире (напр. "Document 3 —"),
// тоді rest=null (не порожній рядок) — "render no empty title element".
function splitDocumentLabel(titre: string | null): { label: string | null; rest: string | null } {
  if (!titre) return { label: null, rest: titre };
  const m = titre.match(/^(Document\s+\d+)\s*[—–-]\s*(.*)$/i);
  if (!m) return { label: null, rest: titre };
  const rest = m[2].trim();
  return { label: m[1], rest: rest.length > 0 ? rest : null };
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

// "DELF CE document frames: first column must never be shorter" — усі
// presse/web-d/e/f розкладки лишаються на CSS multi-column (column-
// count/column-width, автобалансування браузера), яке може дати
// коротшу ПЕРШУ колонку (алгоритм балансування оцінює висоту колонки
// наперед, і коли оцінка занижена, цілий абзац з break-inside:avoid
// переїжджає у наступну колонку, залишаючи першу недозаповненою).
// Замість переходу на явний flex-розклад (що вимагав би дублювати
// розмітку абзаців на кожен брейкпоінт) — рахуємо, ПЕРЕД яким абзацом
// примусово почати нову колонку (break-before:column у globals.css,
// scoped у відповідний медіа/container-брейкпоінт лише для цього
// шаблону), лишаючи один і той самий DOM на всіх ширинах. Абзаци
// завжди цілі (ділимо лише МІЖ ними) і в порядку читання (розбиваємо
// по довжині ВЖЕ готового масиву, нічого не переставляємо).
function paragraphTextLength(p: { text: string }): number {
  return p.text.length;
}

// 2 колонки: col1 >= col2, мінімізуючи різницю (перебір усіх цілих
// меж). Якщо жодна межа не дає col1 >= col2 (напр. один дуже довгий
// останній абзац) — компроміс: межа, найближча до балансу.
function computeTwoColumnBreak(paragraphs: { text: string }[]): number | null {
  const n = paragraphs.length;
  if (n < 2) return null;
  const lens = paragraphs.map(paragraphTextLength);
  const prefix: number[] = [0];
  for (const l of lens) prefix.push(prefix[prefix.length - 1] + l);
  const total = prefix[n];

  let best: number | null = null;
  let bestDiff = Infinity;
  for (let k = 1; k < n; k++) {
    const len1 = prefix[k];
    const diff = len1 - (total - len1);
    if (diff >= 0 && diff < bestDiff) {
      bestDiff = diff;
      best = k;
    }
  }
  if (best !== null) return best;

  let fallbackDiff = Infinity;
  for (let k = 1; k < n; k++) {
    const diff = Math.abs(prefix[k] - (total - prefix[k]));
    if (diff < fallbackDiff) {
      fallbackDiff = diff;
      best = k;
    }
  }
  return best;
}

// 3 колонки: довжини нестрого спадають зліва направо (col1 >= col2 >=
// col3), наскільки дозволяють цілі абзаци; серед поділів без порушення
// спадання — найзбалансованіший (мінімальний розкид col1-col3). Коли
// жоден поділ не є суворо спадним — найменш "порушуючий".
function computeThreeColumnBreaks(paragraphs: { text: string }[]): [number, number] | null {
  const n = paragraphs.length;
  if (n < 3) return null;
  const lens = paragraphs.map(paragraphTextLength);
  const prefix: number[] = [0];
  for (const l of lens) prefix.push(prefix[prefix.length - 1] + l);
  const total = prefix[n];

  let best: [number, number] | null = null;
  let bestViolation = Infinity;
  let bestSpread = Infinity;
  for (let i = 1; i < n - 1; i++) {
    for (let j = i + 1; j < n; j++) {
      const len1 = prefix[i];
      const len2 = prefix[j] - prefix[i];
      const len3 = total - prefix[j];
      const violation = Math.max(0, len2 - len1) + Math.max(0, len3 - len2);
      const spread = len1 - len3;
      if (violation < bestViolation || (violation === bestViolation && spread < bestSpread)) {
        bestViolation = violation;
        bestSpread = spread;
        best = [i, j];
      }
    }
  }
  return best;
}

// Переносні класи для break-before:column (globals.css) — порожній
// рядок, коли межа не застосовна (замало абзаців), жодного примусового
// розриву не додається.
function columnBreakClassName(index: number, twoColBreak: number | null, threeColBreaks: [number, number] | null): string {
  let cls = "";
  if (twoColBreak === index) cls += " delf-frame-colbreak-2";
  if (threeColBreaks) {
    if (threeColBreaks[0] === index) cls += " delf-frame-colbreak-3a";
    if (threeColBreaks[1] === index) cls += " delf-frame-colbreak-3b";
  }
  return cls;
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
        {titre && <p className="text-white text-[16px] font-medium leading-snug">{titre}</p>}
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
// Dot-bar (décor, inchangé) — browser-chrome factice partagée par les 4
// présentations (par défaut + a/b/c), задача "add 3 layout variants for
// presse/web": рядок трьох крапок + pill з доменом [[site]].
function WebDotBar({ site }: { site: string | null }) {
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5" style={{ background: "var(--f-chrome, #ececf2)" }}>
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
  );
}

// Іконка нижньої стрічки notes — та сама, що affiche (AFFICHE_NOTES_ICONS
// нижче в файлі), повторно використана тут (задача, п. "footer note with
// icon" для КОЖНОЇ web-презентації).
function WebFooterNote({
  notes,
  notesIcon,
  productId,
  sourceId,
  allowAddWord,
  notesHighlights,
  className,
}: {
  notes: string | null;
  notesIcon: NotesIconType | null;
  productId: string;
  sourceId: string;
  allowAddWord: boolean;
  notesHighlights?: ExplicationHighlightRange[];
  // "restyle the annonce variant a notes strip" — опційний ДОДАТКОВИЙ
  // клас поверх .delf-frame-affiche-footer, лише для AnnonceFrameA
  // (14px відступ зверху + border-radius 8px, globals.css). Жоден
  // інший виклик-сайт (affiche не використовує цей компонент узагалі;
  // web default/a/b/c) його не передає, тож їхній вигляд лишається
  // РІВНО як сьогодні.
  className?: string;
}) {
  if (!notes) return null;
  // Повторно використовує стилі нижньої стрічки affiche (.delf-frame-
  // affiche-footer*, задача "add 3 layout variants for presse/web": don't
  // duplicate CSS) — той самий м'який фон/жирний акцентний текст,
  // байдужий до конкретної теми (клас не прив'язаний до data-frame).
  const NotesIcon = notesIcon ? AFFICHE_NOTES_ICONS[notesIcon] : null;
  const lines = splitLinesWithOffsets(notes, 0);
  return (
    <div className={className ? `delf-frame-affiche-footer ${className}` : "delf-frame-affiche-footer"}>
      {NotesIcon && <NotesIcon size={16} aria-hidden="true" className="delf-frame-affiche-footer-icon" />}
      <div className="min-w-0 flex flex-col gap-1">
        {lines.map((line, i) => (
          <div key={i} className="delf-frame-prose delf-frame-affiche-footer-text">
            <DelfReadingText
              text={line.text}
              productId={productId}
              sourceId={`${sourceId}-notes-${i}`}
              allowAddWord={allowAddWord}
              highlightRanges={localizeHighlights(notesHighlights, line.start, line.text.length)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

// Короткі французькі службові слова (артиклі/прийменники/сполучник) —
// ПРОПУСКАЮТЬСЯ при виборі перших двох "значущих" слів організації
// (задача "make orgInitialsFromTitre skip French short words", напр.
// "Académie des Langues Vivantes" -> "AL", не "AD"). Лише ця функція —
// спільний initialsFrom (email/sms/forum) НЕ чіпається, бо задача явно
// називає orgInitialsFromTitre, а не initialsFrom.
const FRENCH_SHORT_WORDS = new Set(["de", "des", "du", "la", "le", "les", "l'", "d'", "et", "à", "au", "aux"]);

function isFrenchShortWord(word: string): boolean {
  return FRENCH_SHORT_WORDS.has(word.toLowerCase().replace(/[’ʼ]/g, "'"));
}

// Ініціали "організації" з titre, ігноруючи префікс "Document N — "
// (той самий regex, що renderPlainTitle/splitDocumentLabel вище) — лише
// variante b, задача "initials badge derived from the organisation name
// in titre, ignoring a leading 'Document N —'". Префікс сьогодні вже й
// так знятий раніше (DelfDocumentFrame, splitDocumentLabel передає
// titreRest у common.titre) — regex тут лишається як друга, незалежна
// лінія захисту, якщо колись titre дійде сюди не через той choke point.
function orgInitialsFromTitre(titre: string | null): string {
  if (!titre) return "";
  const m = titre.match(/^Document\s+\d+\s*[—–-]\s*(.+)$/i);
  const name = (m ? m[1] : titre).trim();
  const words = name.split(/\s+/).filter(Boolean).filter((w) => !isFrenchShortWord(w));
  return words
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

type WebFrameProps = FrameCommonProps & {
  texte: string;
  accroche: string | null;
  // [[journal]] (задача "add 3 'website article' variants to web") —
  // лише d/e/f читають це як "назву бренду сайту" (той самий маркер, що
  // PresseFrame вже читає як назву газети) — a/b/c/default про нього не
  // знають. rubrique/etiquette — вже й так у FrameCommonProps (spread
  // через {...common}), лише ТУТ явно додані до типу, щоб d/e/f могли
  // їх деструктурувати (a/b/c/default лишаються без змін, просто не
  // читають ці два поля).
  journal?: string | null;
  variante: FrameVariante | null;
  textHighlights?: ExplicationHighlightRange[];
  accrocheHighlights?: ExplicationHighlightRange[];
  notesHighlights?: ExplicationHighlightRange[];
};

function WebFrame({
  texte,
  titre,
  sousTitre,
  rubrique,
  etiquette,
  site,
  accroche,
  notes,
  notesIcon,
  journal,
  variante,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  accrocheHighlights,
  notesHighlights,
}: WebFrameProps) {
  if (variante === "a") {
    return (
      <WebFrameA
        texte={texte}
        titre={titre}
        site={site}
        accroche={accroche}
        notes={notes}
        notesIcon={notesIcon}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        textHighlights={textHighlights}
        accrocheHighlights={accrocheHighlights}
        notesHighlights={notesHighlights}
      />
    );
  }
  if (variante === "b") {
    return (
      <WebFrameB
        texte={texte}
        titre={titre}
        site={site}
        accroche={accroche}
        notes={notes}
        notesIcon={notesIcon}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        textHighlights={textHighlights}
        accrocheHighlights={accrocheHighlights}
        notesHighlights={notesHighlights}
      />
    );
  }
  if (variante === "c") {
    return (
      <WebFrameC
        texte={texte}
        titre={titre}
        site={site}
        accroche={accroche}
        notes={notes}
        notesIcon={notesIcon}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        textHighlights={textHighlights}
        accrocheHighlights={accrocheHighlights}
        notesHighlights={notesHighlights}
      />
    );
  }
  if (variante === "d" || variante === "e" || variante === "f") {
    // "website article" варіанти (задача "add 3 'website article'
    // variants to web", d/e/f) — спільні props, один dispatcher. accroche
    // ОКРЕМО від texte (не змережена наперед) — splitWebArticleContent
    // нижче сама вирішує, чи accroche стає chapeau, чи це перший
    // абзац texte (точні офсети для обох джерел зберігаються окремо,
    // жодного зсуву підсвітки).
    const WebArticleVariant = variante === "d" ? WebFrameD : variante === "e" ? WebFrameE : WebFrameF;
    return (
      <WebArticleVariant
        texte={texte}
        titre={titre}
        sousTitre={sousTitre}
        rubrique={rubrique}
        etiquette={etiquette}
        site={site}
        journal={journal ?? null}
        accroche={accroche}
        notes={notes}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        textHighlights={textHighlights}
        accrocheHighlights={accrocheHighlights}
        notesHighlights={notesHighlights}
      />
    );
  }

  // Без [[variante]] (чи невідоме значення) — РІВНО попередній вигляд
  // (dot-bar + nav-смуга з брендом + тіло), ОКРІМ двох речей, навмисно
  // виправлених тут незалежно від variante (задача: "today web may
  // ignore accroche and notes, nothing from content_text may be
  // dropped"): accroche тепер окремий Prose-абзац (а не змережений у
  // texte до виклику) і notes тепер РЕНДЕРИТЬСЯ (раніше взагалі
  // губився — WebFrame не читав notes/notesIcon). Візуально це майже
  // непомітно (accroche і раніше був просто першим абзацем тіла), але
  // дозволяє EVIDENCE-підсвітку (textHighlights/accrocheHighlights/
  // notesHighlights) працювати і без variante (задача, розділ
  // HIGHLIGHTS: "Also enable it for web without variante").
  const { body, buttonText } = parseWebContent(texte);
  const brand = !sousTitre && site ? site : sousTitre;
  return (
    <div className="rounded-[10px] overflow-hidden border" style={{ borderColor: "var(--f-divider, #e4cf94)" }}>
      <WebDotBar site={site} />
      <div className="px-3 py-2" style={{ background: "var(--f-main)" }}>
        <p className="text-white text-[13px] font-medium">{brand}</p>
      </div>
      <div className="p-3">
        {titre && (
          <p className="text-[17px] font-medium mb-2" style={{ color: "var(--f-accent, var(--f-main))" }}>
            {titre}
          </p>
        )}
        {accroche && (
          <Prose
            text={accroche}
            productId={productId}
            sourceId={`${sourceId}-accroche`}
            allowAddWord={allowAddWord}
            highlightRanges={accrocheHighlights}
          />
        )}
        <Prose text={body} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} highlightRanges={textHighlights} />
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
      <WebFooterNote
        notes={notes}
        notesIcon={notesIcon}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        notesHighlights={notesHighlights}
      />
    </div>
  );
}

// ---- web variante a : "school site" --------------------------------------
// Dot-bar + hero plein (--f-main, titre+accroche centrés, blanc) + corps +
// note de pied avec icône (задача: PRESSE/WEB VARIANTS, web a).
function WebFrameA({
  texte,
  titre,
  site,
  accroche,
  notes,
  notesIcon,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  accrocheHighlights,
  notesHighlights,
}: Omit<WebFrameProps, "variante" | "sousTitre" | "rubrique" | "etiquette">) {
  const { body, buttonText } = parseWebContent(texte);
  return (
    <div className="rounded-[10px] overflow-hidden border" style={{ borderColor: "var(--f-divider, #e4cf94)" }}>
      <WebDotBar site={site} />
      <div className="px-4 py-5 text-center" style={{ background: "var(--f-main)" }}>
        {/* "Document N — name" (задача: "keep the title fully visible") —
            тут це ЄДИНИЙ titre-рядок, white-space:normal + overflow-wrap,
            ніколи не обрізаний (ні truncate, ні фіксована висота). */}
        {titre && <p className="delf-frame-web-hero-title">{titre}</p>}
        {accroche && (
          <div className="delf-frame-prose delf-frame-web-hero-text">
            <DelfReadingText
              text={accroche}
              productId={productId}
              sourceId={`${sourceId}-accroche`}
              allowAddWord={allowAddWord}
              highlightRanges={accrocheHighlights}
            />
          </div>
        )}
      </div>
      <div className="p-3">
        <Prose text={body} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} highlightRanges={textHighlights} />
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
      <WebFooterNote
        notes={notes}
        notesIcon={notesIcon}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        notesHighlights={notesHighlights}
      />
    </div>
  );
}

// ---- web variante b : "portal card" ---------------------------------------
// Breadcrumb (site) + ряд: квадратний бейдж-ініціали (з titre, без
// "Document N —") + titre/accroche + корпус + note в м'якому боксі.
function WebFrameB({
  texte,
  titre,
  site,
  accroche,
  notes,
  notesIcon,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  accrocheHighlights,
  notesHighlights,
}: Omit<WebFrameProps, "variante" | "sousTitre" | "rubrique" | "etiquette">) {
  const { body, buttonText } = parseWebContent(texte);
  const initials = orgInitialsFromTitre(titre);
  return (
    <div className="rounded-[10px] overflow-hidden border" style={{ borderColor: "var(--f-divider, #e4cf94)" }}>
      <div
        className="px-3 py-1.5 text-[12px]"
        style={{ background: "var(--f-chrome, #ececf2)", color: "var(--f-secondary, #5a5680)" }}
      >
        {site ?? " "}
      </div>
      <div className="p-3">
        <div className="flex items-start gap-2.5 mb-2 min-w-0">
          {initials && (
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-[13px] font-medium text-white"
              style={{ background: "var(--f-main)" }}
              aria-hidden="true"
            >
              {initials}
            </span>
          )}
          <div className="min-w-0 flex flex-col gap-0.5">
            {titre && <p className="delf-frame-web-portal-title">{titre}</p>}
            {accroche && (
              <div className="delf-frame-prose">
                <DelfReadingText
                  text={accroche}
                  productId={productId}
                  sourceId={`${sourceId}-accroche`}
                  allowAddWord={allowAddWord}
                  highlightRanges={accrocheHighlights}
                />
              </div>
            )}
          </div>
        </div>
        <Prose text={body} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} highlightRanges={textHighlights} />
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
      <WebFooterNote
        notes={notes}
        notesIcon={notesIcon}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        notesHighlights={notesHighlights}
      />
    </div>
  );
}

// ---- web variante c : "page with menu" ------------------------------------
// Site + décoratif non-cliquable "Accueil · Cours · Contact" au-dessus
// d'un filet d'accent; grand titre à gauche, accroche, corps avec filet
// gauche, note de pied avec icône.
function WebFrameC({
  texte,
  titre,
  site,
  accroche,
  notes,
  notesIcon,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  accrocheHighlights,
  notesHighlights,
}: Omit<WebFrameProps, "variante" | "sousTitre" | "rubrique" | "etiquette">) {
  const { body, buttonText } = parseWebContent(texte);
  return (
    <div className="rounded-[10px] overflow-hidden border" style={{ borderColor: "var(--f-divider, #e4cf94)" }}>
      <div
        className="flex items-center justify-between gap-2 px-3 py-2 flex-wrap"
        style={{ borderBottom: "2px solid var(--f-main)" }}
      >
        <span className="text-[14px] font-medium" style={{ color: "var(--f-accent, var(--f-main))" }}>
          {site}
        </span>
        {/* Décoratif — jamais cliquable/focusable (задача: "decorative
            non-clickable"), aria-hidden pour les lecteurs d'écran. */}
        <span
          className="delf-frame-web-nav text-[12px]"
          aria-hidden="true"
          style={{ color: "var(--f-secondary, #5a5680)" }}
        >
          Accueil · Cours · Contact
        </span>
      </div>
      <div className="p-3">
        {titre && <p className="delf-frame-web-c-title">{titre}</p>}
        {accroche && (
          <div className="delf-frame-prose delf-frame-web-c-accroche">
            <DelfReadingText
              text={accroche}
              productId={productId}
              sourceId={`${sourceId}-accroche`}
              allowAddWord={allowAddWord}
              highlightRanges={accrocheHighlights}
            />
          </div>
        )}
        <div className="delf-frame-web-c-body" style={{ borderLeft: "3px solid var(--f-main)" }}>
          <Prose text={body} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} highlightRanges={textHighlights} />
        </div>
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
      <WebFooterNote
        notes={notes}
        notesIcon={notesIcon}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        notesHighlights={notesHighlights}
      />
    </div>
  );
}

// ---- web variantes d/e/f : "website article" -----------------------------
// Спільна підготовка chapeau/body (задача "add 3 'website article'
// variants to web") — та сама семантика, що presse ("the first paragraph
// is the chapeau"), АЛЕ коли [[accroche]] є — вона стає chapeau замість
// першого абзацу texte, НЕ змережуючись рядково у texte (на відміну від
// presse/AnnonceFrameDefault): accrocheHighlights/textHighlights кожен
// лишається офсетами у СВОЄМУ джерелі (accroche/texte окремо), жодного
// перерахунку зсувів при об'єднанні не потрібно. Коли accroche відсутня
// — перший абзац texte стає chapeau, решта — body (РІВНО як presse).
type WebArticlePiece = { text: string; highlightRanges?: ExplicationHighlightRange[] };

function splitWebArticleContent(
  texte: string,
  accroche: string | null,
  textHighlights: ExplicationHighlightRange[] | undefined,
  accrocheHighlights: ExplicationHighlightRange[] | undefined
): { chapeau: WebArticlePiece | null; body: WebArticlePiece[] } {
  if (accroche) {
    const body = splitParagraphs(texte).map((p) => ({
      text: p.text,
      highlightRanges: localizeHighlights(textHighlights, p.start, p.text.length),
    }));
    return { chapeau: { text: accroche, highlightRanges: accrocheHighlights }, body };
  }
  const paras = splitParagraphs(texte);
  if (paras.length === 0) return { chapeau: null, body: [] };
  const [first, ...rest] = paras;
  return {
    chapeau: { text: first.text, highlightRanges: localizeHighlights(textHighlights, first.start, first.text.length) },
    body: rest.map((p) => ({ text: p.text, highlightRanges: localizeHighlights(textHighlights, p.start, p.text.length) })),
  };
}

// Приписки [[notes]] — рядок за рядком, під розділювачем, без TYPE-іконки
// (задача не просить її для d/e/f, на відміну від affiche/web-default/
// annonce-a) — спільно для d/e; f має власний вигляд "soft card" нижче.
// Той самий offset-aware принцип, що presseFootnoteLines/WebFooterNote.
function webArticleFootnoteLines(notes: string | null): Paragraph[] {
  return notes ? splitLinesWithOffsets(notes, 0) : [];
}

// f "association site" — приписки як "soft card" (термін жирним,
// визначення під ним), задача: "keeping the asterisk relation readable".
// Провідна зірочка (той самий авторський маркер, що splitLeadingAsterisk
// усюди інде у файлі) відокремлюється від терміну, але НЕ йде крізь
// DelfReadingText сама (пунктуаційний гліф, не слово для підсвітки) —
// term/definition лишаються ОКРЕМИМИ підрядками з ВЛАСНИМИ absolute
// offsets щодо ОРИГІНАЛЬНОГО notes (plain indexOf/slice, без regex-
// індексів — .exec().indices вимагав би флаг "d", зайвий ризик типізації
// для цієї дрібниці), щоб localizeHighlights міг коректно розрізати
// notesHighlights на кожен шматок без зсуву.
type WebArticleFootnoteCard = {
  marker: boolean;
  term: { text: string; start: number; length: number };
  definition: { text: string; start: number; length: number } | null;
};

function parseWebArticleFootnoteCard(line: Paragraph): WebArticleFootnoteCard {
  const raw = line.text;
  const marker = raw.startsWith("*");
  const rest = marker ? raw.slice(1) : raw;
  const restStart = line.start + (marker ? 1 : 0);
  const colonIdx = rest.indexOf(":");
  if (colonIdx === -1) {
    const termLeading = rest.length - rest.trimStart().length;
    const termTrimmed = rest.trim();
    return { marker, term: { text: termTrimmed, start: restStart + termLeading, length: termTrimmed.length }, definition: null };
  }
  const termRaw = rest.slice(0, colonIdx);
  const termLeading = termRaw.length - termRaw.trimStart().length;
  const termTrimmed = termRaw.trim();
  const defRaw = rest.slice(colonIdx + 1);
  const defLeading = defRaw.length - defRaw.trimStart().length;
  const defTrimmed = defRaw.trim();
  return {
    marker,
    term: { text: termTrimmed, start: restStart + termLeading, length: termTrimmed.length },
    definition: defTrimmed
      ? { text: defTrimmed, start: restStart + colonIdx + 1 + defLeading, length: defTrimmed.length }
      : null,
  };
}

// Один рядок виноски [[notes]] "* слово : пояснення": жирним лише слово.
// Рядок без двокрапки лишається звичайним.
function FootnoteLine({
  line,
  productId,
  sourceId,
  allowAddWord,
  notesHighlights,
}: {
  line: Paragraph;
  productId: string;
  sourceId: string;
  allowAddWord: boolean;
  notesHighlights?: ExplicationHighlightRange[];
}) {
  const { marker, term, definition } = parseWebArticleFootnoteCard(line);
  const part = (p: { text: string; start: number; length: number }, id: string) => (
    <DelfReadingText
      text={p.text}
      productId={productId}
      sourceId={id}
      allowAddWord={allowAddWord}
      highlightRanges={localizeHighlights(notesHighlights, p.start, p.length)}
    />
  );
  return (
    <div className="delf-frame-prose delf-frame-article-footnote-item delf-footnote-line">
      {marker && <span className="delf-frame-notes-asterisk">* </span>}
      <span className={definition ? "font-bold" : undefined}>{part(term, `${sourceId}-term`)}</span>
      {definition && (
        <>
          {"\u00a0: "}
          {part(definition, sourceId)}
        </>
      )}
    </div>
  );
}

type WebArticleVariantProps = {
  texte: string;
  titre: string | null;
  sousTitre: string | null;
  rubrique: string | null;
  etiquette: string | null;
  site: string | null;
  journal: string | null;
  accroche: string | null;
  notes: string | null;
  productId: string;
  sourceId: string;
  allowAddWord: boolean;
  textHighlights?: ExplicationHighlightRange[];
  accrocheHighlights?: ExplicationHighlightRange[];
  notesHighlights?: ExplicationHighlightRange[];
};

// ---- web variante d : "magazine site" -------------------------------------
// Dot-bar + шапка (бренд [[journal]] зліва, декоративний "Accueil ·
// [[rubrique]] · Société · Contact" справа, 3px акцентна лінія знизу) ->
// центрований serif заголовок -> курсивний chapeau -> тіло до 3 колонок
// (column-width ~165px) з лінією-роздільником -> приписки під лінією.
function WebFrameD({
  texte,
  titre,
  sousTitre,
  rubrique,
  site,
  journal,
  accroche,
  notes,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  accrocheHighlights,
  notesHighlights,
}: WebArticleVariantProps) {
  const { chapeau, body } = splitWebArticleContent(texte, accroche, textHighlights, accrocheHighlights);
  const footnotes = webArticleFootnoteLines(notes);
  // "Accueil"/"Société"/"Contact" — фіксовані декоративні слова самого
  // макету (не авторський контент); rubrique — єдине реальне поле тут,
  // пропускається мовчки, якщо відсутнє (filter(Boolean)), не вигадується.
  const navRight = ["Accueil", rubrique, "Société", "Contact"].filter(Boolean).join(" · ");
  return (
    <div className="rounded-[10px] overflow-hidden border" style={{ borderColor: "var(--f-divider, #e4cf94)" }}>
      <WebDotBar site={site} />
      <div
        className="flex items-center justify-between gap-2 px-3 py-2 flex-wrap"
        style={{ borderBottom: "3px solid var(--f-main)" }}
      >
        {journal && <span className="font-serif text-[15px] font-bold">{journal}</span>}
        {/* Реальний контент (rubrique) всередині — НЕ aria-hidden (на
            відміну від f нижче, де права смуга чисто декоративна без
            жодного маркера); лишається простим некліка­бельним текстом
            (без ролі/tabIndex — "decorative and not focusable"). */}
        <span className="text-[12px]" style={{ color: "var(--f-secondary, #5a5680)" }}>
          {navRight}
        </span>
      </div>
      <div className="p-3">
        {titre && <p className="font-serif delf-frame-article-title text-center">{titre}</p>}
        {sousTitre && (
          <p className="text-[13px] text-center mt-1" style={{ color: "var(--f-secondary, #5a5680)" }}>
            {sousTitre}
          </p>
        )}
        {chapeau && (
          <div
            className="delf-frame-prose text-center italic mt-2 mb-2"
            style={{ color: "var(--f-secondary, #5a5680)" }}
          >
            <DelfReadingText
              text={chapeau.text}
              productId={productId}
              sourceId={`${sourceId}-chapeau`}
              allowAddWord={allowAddWord}
              highlightRanges={chapeau.highlightRanges}
            />
          </div>
        )}
        <div className="delf-frame-web-article-columns-d">
          {(() => {
            const twoColBreak = computeTwoColumnBreak(body);
            const threeColBreaks = computeThreeColumnBreaks(body);
            return body.map((p, i) => (
              <div
                key={i}
                className={`delf-frame-prose delf-frame-presse-paragraph${columnBreakClassName(i, twoColBreak, threeColBreaks)}`}
              >
                <DelfReadingText
                  text={p.text}
                  productId={productId}
                  sourceId={`${sourceId}-p${i}`}
                  allowAddWord={allowAddWord}
                  highlightRanges={p.highlightRanges}
                />
              </div>
            ));
          })()}
        </div>
        {footnotes.length > 0 && (
          <div
            className={`mt-2 pt-2 delf-frame-article-footnotes-list${footnotes.length >= 4 ? " delf-frame-article-footnotes-list--columns" : ""}`}
            style={{ borderTop: "1px solid var(--f-divider, #e4cf94)" }}
          >
            {footnotes.map((line, i) => (
              <FootnoteLine
                key={i}
                line={line}
                productId={productId}
                sourceId={`${sourceId}-notes-${i}`}
                allowAddWord={allowAddWord}
                notesHighlights={notesHighlights}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---- web variante e : "news portal" ---------------------------------------
// Залита --f-main верхня стрічка з брендом [[journal]] -> breadcrumb
// "Accueil › [[rubrique]]" -> великий лівий serif заголовок -> жирний
// chapeau з лівою акцентною смугою -> тіло до 2 колонок -> теги з
// [[etiquette]] (через кому) як пілюлі "# tag" -> приписки.
function WebFrameE({
  texte,
  titre,
  sousTitre,
  rubrique,
  etiquette,
  accroche,
  notes,
  journal,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  accrocheHighlights,
  notesHighlights,
}: WebArticleVariantProps) {
  const { chapeau, body } = splitWebArticleContent(texte, accroche, textHighlights, accrocheHighlights);
  const footnotes = webArticleFootnoteLines(notes);
  const breadcrumb = ["Accueil", rubrique].filter(Boolean).join(" › ");
  const tags = etiquette
    ? etiquette
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : [];
  return (
    <div className="rounded-[10px] overflow-hidden border" style={{ borderColor: "var(--f-divider, #e4cf94)" }}>
      <div className="px-3 py-2" style={{ background: "var(--f-main)" }}>
        {journal && <p className="text-white text-[14px] font-semibold">{journal}</p>}
      </div>
      <div className="p-3">
        {breadcrumb && (
          <p className="text-[12px] mb-1.5" style={{ color: "var(--f-secondary, #5a5680)" }}>
            {breadcrumb}
          </p>
        )}
        {titre && <p className="font-serif delf-frame-article-title text-left">{titre}</p>}
        {sousTitre && (
          <p className="text-[13px] mt-1" style={{ color: "var(--f-secondary, #5a5680)" }}>
            {sousTitre}
          </p>
        )}
        {chapeau && (
          <div className="delf-frame-prose font-bold mt-2 mb-2 pl-3" style={{ borderLeft: "3px solid var(--f-main)" }}>
            <DelfReadingText
              text={chapeau.text}
              productId={productId}
              sourceId={`${sourceId}-chapeau`}
              allowAddWord={allowAddWord}
              highlightRanges={chapeau.highlightRanges}
            />
          </div>
        )}
        <div className="delf-frame-web-article-columns-e">
          {(() => {
            const twoColBreak = computeTwoColumnBreak(body);
            return body.map((p, i) => (
              <div key={i} className={`delf-frame-prose delf-frame-presse-paragraph${columnBreakClassName(i, twoColBreak, null)}`}>
                <DelfReadingText
                  text={p.text}
                  productId={productId}
                  sourceId={`${sourceId}-p${i}`}
                  allowAddWord={allowAddWord}
                  highlightRanges={p.highlightRanges}
                />
              </div>
            ));
          })()}
        </div>
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {tags.map((tag, i) => (
              <span
                key={i}
                className="inline-flex rounded-full px-2 py-0.5 text-[12px] font-medium"
                style={{ background: "var(--f-soft)", color: "var(--f-accent, var(--f-main))" }}
              >
                # {tag}
              </span>
            ))}
          </div>
        )}
        {footnotes.length > 0 && (
          <div
            className={`mt-2 pt-2 delf-frame-article-footnotes-list${footnotes.length >= 4 ? " delf-frame-article-footnotes-list--columns" : ""}`}
            style={{ borderTop: "1px solid var(--f-divider, #e4cf94)" }}
          >
            {footnotes.map((line, i) => (
              <FootnoteLine
                key={i}
                line={line}
                productId={productId}
                sourceId={`${sourceId}-notes-${i}`}
                allowAddWord={allowAddWord}
                notesHighlights={notesHighlights}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---- web variante f : "association site" -----------------------------------
// Залита --f-main шапка ("◆ [[journal]]" зліва, декоративний чисто
// декоративний "Actualités · Projets · Agenda" справа — aria-hidden, на
// відміну від d/e, бо тут немає жодного реального маркера всередині) ->
// м'який hero-блок (breadcrumb "[[site]] › [[rubrique]]", заголовок,
// курсивний chapeau) -> тіло до 2 колонок (column-width ~240px) ->
// приписки як м'які картки (термін жирним, визначення під ним).
function WebFrameF({
  texte,
  titre,
  rubrique,
  site,
  journal,
  accroche,
  notes,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  accrocheHighlights,
  notesHighlights,
}: WebArticleVariantProps) {
  const { chapeau, body } = splitWebArticleContent(texte, accroche, textHighlights, accrocheHighlights);
  const footnoteLines = webArticleFootnoteLines(notes);
  const footnoteCards = footnoteLines.map((line) => ({ line, card: parseWebArticleFootnoteCard(line) }));
  const breadcrumb = [site, rubrique].filter(Boolean).join(" › ");
  return (
    <div className="rounded-[10px] overflow-hidden border" style={{ borderColor: "var(--f-divider, #e4cf94)" }}>
      <div
        className="flex items-center justify-between gap-2 px-3 py-2 flex-wrap text-white"
        style={{ background: "var(--f-main)" }}
      >
        {journal && <span className="text-[14px] font-semibold">◆ {journal}</span>}
        <span className="text-[12px] text-white/80" aria-hidden="true">
          Actualités · Projets · Agenda
        </span>
      </div>
      <div className="p-3 rounded-[8px] m-3" style={{ background: "var(--f-soft)" }}>
        {breadcrumb && (
          <p className="text-[12px] mb-1.5" style={{ color: "var(--f-accent, var(--f-main))" }}>
            {breadcrumb}
          </p>
        )}
        {titre && <p className="font-serif delf-frame-article-title">{titre}</p>}
        {chapeau && (
          <div className="delf-frame-prose italic mt-2" style={{ color: "var(--f-secondary, #5a5680)" }}>
            <DelfReadingText
              text={chapeau.text}
              productId={productId}
              sourceId={`${sourceId}-chapeau`}
              allowAddWord={allowAddWord}
              highlightRanges={chapeau.highlightRanges}
            />
          </div>
        )}
      </div>
      <div className="px-3 pb-3">
        <div className="delf-frame-web-article-columns-f">
          {(() => {
            const twoColBreak = computeTwoColumnBreak(body);
            return body.map((p, i) => (
              <div key={i} className={`delf-frame-prose delf-frame-presse-paragraph${columnBreakClassName(i, twoColBreak, null)}`}>
                <DelfReadingText
                  text={p.text}
                  productId={productId}
                  sourceId={`${sourceId}-p${i}`}
                  allowAddWord={allowAddWord}
                  highlightRanges={p.highlightRanges}
                />
              </div>
            ));
          })()}
        </div>
        {footnoteCards.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {footnoteCards.map(({ card }, i) => (
              <div
                key={i}
                className="min-w-[150px] flex-1 rounded-[8px] p-2.5 text-[13px]"
                style={{ background: "var(--f-soft)" }}
              >
                <div
                  className="delf-frame-prose delf-frame-footnote-card-text font-bold mb-0.5 flex items-baseline gap-0.5 flex-wrap"
                  style={{ color: "var(--f-accent, var(--f-main))" }}
                >
                  {/* Провідна зірочка — окремий пунктуаційний гліф (не
                      слово для словника/підсвітки), той самий принцип,
                      що splitLeadingAsterisk усюди інде у файлі. Термін —
                      крізь DelfReadingText (клікабельний, і далі
                      підсвітка evidence, задача: "including evidence
                      containing an asterisk mark" — токенізатор все одно
                      НЕ бачить саму зірочку, оскільки вона тут поза
                      DelfReadingText, але підтримує збіг фрази, що
                      включає "*", у normalizeForMatch/computeExplication
                      Highlights над ПОВНИМ рядком notes). */}
                  {card.marker && <span aria-hidden="true">*</span>}
                  <DelfReadingText
                    text={card.term.text}
                    productId={productId}
                    sourceId={`${sourceId}-term-${i}`}
                    allowAddWord={allowAddWord}
                    highlightRanges={localizeHighlights(notesHighlights, card.term.start, card.term.length)}
                  />
                </div>
                {card.definition && (
                  <div className="delf-frame-prose delf-frame-footnote-card-text">
                    <DelfReadingText
                      text={card.definition.text}
                      productId={productId}
                      sourceId={`${sourceId}-notes-${i}`}
                      allowAddWord={allowAddWord}
                      highlightRanges={localizeHighlights(notesHighlights, card.definition.start, card.definition.length)}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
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
        {titre && <p className="text-white text-[14px] font-medium">{titre}</p>}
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
        {titre && <p className="text-white text-[14px] font-medium">{titre}</p>}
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
type AnnonceFrameProps = FrameCommonProps & {
  texte: string;
  accroche: string | null;
  variante: FrameVariante | null;
  textHighlights?: ExplicationHighlightRange[];
  accrocheHighlights?: ExplicationHighlightRange[];
  notesHighlights?: ExplicationHighlightRange[];
};

// [[variante:a]] (задача "add an advertisement layout for annonce") —
// лише ця назва; будь-яке інше/відсутнє значення -> РІВНО попередня
// поведінка (AnnonceFrameDefault, байтово незмінена логіка, просто
// перейменована з колишнього AnnonceFrame). accroche тут отримується
// ОКРЕМО (не змережена наперед у texte, як для web): variante a показує
// її як великий заголовок, тож default-гілка сама рахує той самий
// texteWithAccroche, що раніше рахував DelfDocumentFrame до виклику.
function AnnonceFrame({
  texte,
  titre,
  sousTitre,
  etiquette,
  accroche,
  notes,
  notesIcon,
  variante,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  accrocheHighlights,
  notesHighlights,
}: AnnonceFrameProps) {
  if (variante === "a") {
    return (
      <AnnonceFrameA
        texte={texte}
        titre={titre}
        sousTitre={sousTitre}
        etiquette={etiquette}
        accroche={accroche}
        notes={notes}
        notesIcon={notesIcon}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        textHighlights={textHighlights}
        accrocheHighlights={accrocheHighlights}
        notesHighlights={notesHighlights}
      />
    );
  }
  const texteWithAccroche = accroche ? `${accroche}\n\n${texte}` : texte;
  return <AnnonceFrameDefault texte={texteWithAccroche} titre={titre} etiquette={etiquette} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} />;
}

function AnnonceFrameDefault({
  texte,
  titre,
  etiquette,
  productId,
  sourceId,
  allowAddWord,
}: Omit<FrameCommonProps, "sousTitre" | "rubrique" | "site" | "notes" | "notesIcon"> & { texte: string }) {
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

// Offset-aware версія parseAnnonceContent (parse-frame-content.ts) —
// абзаци texte (splitParagraphs, ABSOLUTE .start щодо ОРИГІНАЛЬНОГО
// texte, той самий принцип, що presse/web варіанти вище) + винесений
// "Contact :" (останній непорожній рядок останнього абзацу, та сама
// семантика, що parseAnnonceContent) — localizeHighlights нижче відсікає
// textHighlights до діапазону КОЖНОГО окремого абзацу. Прибирається
// ЛИШЕ сам рядок Contact (не весь абзац), щоб .start решти абзаців не
// зсувався; якщо абзац після цього порожній — прибирається абзац
// цілком (задача: "no Contact strip unless the text contains a line").
function splitAnnonceContentOffsets(texte: string): { paragraphs: Paragraph[]; contact: string | null } {
  const paras = splitParagraphs(texte);
  if (paras.length === 0) return { paragraphs: [], contact: null };
  const last = paras[paras.length - 1];
  const lines = last.text.split(/\r\n|\r|\n/);
  const lastLine = lines[lines.length - 1].trim();
  const m = lastLine.match(/^Contact\s*:\s*(.*)$/i);
  if (!m) return { paragraphs: paras, contact: null };
  const withoutLast = lines.slice(0, -1).join("\n").trim();
  const paragraphs = withoutLast
    ? [...paras.slice(0, -1), { text: withoutLast, start: last.start }]
    : paras.slice(0, -1);
  return { paragraphs, contact: m[1].trim() };
}

type AnnonceVariantAProps = {
  texte: string;
  titre: string | null;
  sousTitre: string | null;
  etiquette: string | null;
  accroche: string | null;
  notes: string | null;
  notesIcon: NotesIconType | null;
  productId: string;
  sourceId: string;
  allowAddWord: boolean;
  textHighlights?: ExplicationHighlightRange[];
  accrocheHighlights?: ExplicationHighlightRange[];
  notesHighlights?: ExplicationHighlightRange[];
};

// ---- annonce variante a : "advertisement" --------------------------------
// Пунктирна рамка --f-main (задача: 2px dashed, radius 12px, padding
// 14px) — тег ([[etiquette]], м'яка пілюля) -> accroche як великий
// заголовок (--f-main, serif, 21px/18px телефон) -> sousTitre (якщо є,
// під заголовком — "nothing from content_text may be dropped") -> titre
// як підпис рекламодавця -> абзаци texte -> нижня стрічка notes (той
// самий WebFooterNote, що web-варіанти — "the same way as in the web
// variants") -> Contact-смуга (та сама, що AnnonceFrameDefault), лише
// коли реально є "Contact :" рядок.
function AnnonceFrameA({
  texte,
  titre,
  sousTitre,
  etiquette,
  accroche,
  notes,
  notesIcon,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  accrocheHighlights,
  notesHighlights,
}: AnnonceVariantAProps) {
  const { paragraphs, contact } = splitAnnonceContentOffsets(texte);
  return (
    <div className="rounded-[12px] p-[14px]" style={{ border: "2px dashed var(--f-main)" }}>
      {etiquette && (
        <span
          className="inline-flex rounded-full px-2.5 py-0.5 text-[13px] font-medium mb-2"
          style={{ background: "var(--f-soft)", color: "var(--f-accent, var(--f-main))" }}
        >
          {etiquette}
        </span>
      )}
      {accroche && (
        <div className="delf-frame-prose delf-frame-annonce-headline">
          <DelfReadingText
            text={accroche}
            productId={productId}
            sourceId={`${sourceId}-accroche`}
            allowAddWord={allowAddWord}
            highlightRanges={accrocheHighlights}
          />
        </div>
      )}
      {sousTitre && (
        <p className="text-[13px] mt-1" style={{ color: "var(--f-secondary, #5a5680)" }}>
          {sousTitre}
        </p>
      )}
      {titre && <p className="text-[14px] font-bold mt-1 mb-2">{titre}</p>}
      <div className="flex flex-col gap-2">
        {paragraphs.map((p, i) => (
          <div key={i} className="delf-frame-prose">
            <DelfReadingText
              text={p.text}
              productId={productId}
              sourceId={`${sourceId}-p${i}`}
              allowAddWord={allowAddWord}
              highlightRanges={localizeHighlights(textHighlights, p.start, p.text.length)}
            />
          </div>
        ))}
      </div>
      <WebFooterNote
        notes={notes}
        notesIcon={notesIcon}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        notesHighlights={notesHighlights}
        className="delf-frame-annonce-notes-strip"
      />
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

type PresseFrameProps = FrameCommonProps & {
  texte: string;
  journal?: string | null;
  variante?: FrameVariante | null;
  stackedColumns?: boolean;
  textHighlights?: ExplicationHighlightRange[];
  notesHighlights?: ExplicationHighlightRange[];
};

// ---- presse ------------------------------------------------------------
function PresseFrame({
  texte,
  titre,
  rubrique,
  notes,
  journal,
  variante,
  productId,
  sourceId,
  allowAddWord,
  stackedColumns,
  textHighlights,
  notesHighlights,
}: PresseFrameProps) {
  // [[variante:a|b|c]] (задача "add 3 layout variants for presse/web") —
  // окрема розкладка, НЕЗАЛЕЖНА від stackedColumns (кожен варіант сам
  // визначає свою кількість колонок); без маркера (чи невідоме
  // значення) нижче йде РІВНО попередня логіка, байтово незмінена.
  if (variante === "a") {
    return (
      <PresseFrameA
        texte={texte}
        titre={titre}
        rubrique={rubrique}
        journal={journal ?? null}
        notes={notes}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        textHighlights={textHighlights}
        notesHighlights={notesHighlights}
      />
    );
  }
  if (variante === "b") {
    return (
      <PresseFrameB
        texte={texte}
        titre={titre}
        rubrique={rubrique}
        journal={journal ?? null}
        notes={notes}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        textHighlights={textHighlights}
        notesHighlights={notesHighlights}
      />
    );
  }
  if (variante === "c") {
    return (
      <PresseFrameC
        texte={texte}
        titre={titre}
        rubrique={rubrique}
        journal={journal ?? null}
        notes={notes}
        productId={productId}
        sourceId={sourceId}
        allowAddWord={allowAddWord}
        textHighlights={textHighlights}
        notesHighlights={notesHighlights}
      />
    );
  }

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
    // "restyle article footnotes ([[notes]] with asterisk definitions)" —
    // 4+ рядків І достатньо широкий контейнер (column-width ~300px у CSS)
    // -> 2 колонки; інакше 1 (та сама умова, що stacked-гілка нижче і всі
    // presse/web-d/e варіанти footnotes).
    const noteLines = notes ? splitNotesLines(notes) : [];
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
          {(() => {
            const columnParas = columns.map((text) => ({ text }));
            const twoColBreak = computeTwoColumnBreak(columnParas);
            return columnParas.map((p, i) => (
              <div key={i} className={`delf-frame-presse-paragraph${columnBreakClassName(i, twoColBreak, null)}`}>
                <Prose text={frenchNbsp(p.text)} productId={productId} sourceId={`${sourceId}-p${i}`} allowAddWord={allowAddWord} />
              </div>
            ));
          })()}
        </div>
        {noteLines.length > 0 && (
          <div
            className={`mt-2 pt-2 border-t delf-frame-article-footnotes-list${noteLines.length >= 4 ? " delf-frame-article-footnotes-list--columns" : ""}`}
            style={{ borderColor: "var(--f-divider, #e4cf94)" }}
          >
            {noteLines.map((line, i) => {
              const { marker, rest } = splitLeadingAsterisk(line);
              return (
                <p key={i} className="delf-frame-notes-line delf-frame-article-footnote-item">
                  {marker && <span className="delf-frame-notes-asterisk">*</span>}
                  {rest.includes(":") ? (
                    <>
                      <strong>{rest.slice(0, rest.indexOf(":")).trimEnd()}</strong>
                      {frenchNbsp(` ${rest.slice(rest.indexOf(":"))}`)}
                    </>
                  ) : (
                    frenchNbsp(rest)
                  )}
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
  // "restyle article footnotes ([[notes]] with asterisk definitions)" —
  // ОКРЕМИЙ механізм від `footnotes` вище (той — абзаци ВСЕРЕДИНІ texte,
  // що починаються на "*"; цей — сам [[notes]]). Та сама 4+/column-width
  // умова, що в усіх presse/web-d/e варіантах footnotes нижче у файлі.
  const noteLines = notes ? splitNotesLines(notes) : [];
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
        {(() => {
          const twoColBreak = computeTwoColumnBreak(body);
          const threeColBreaks = computeThreeColumnBreaks(body);
          return body.map((para, i) => (
            <div key={i} className={`delf-frame-presse-paragraph${columnBreakClassName(i, twoColBreak, threeColBreaks)}`}>
              <Prose
                text={frenchNbsp(para.text)}
                productId={productId}
                sourceId={`${sourceId}-p${i}`}
                allowAddWord={allowAddWord}
                highlightRanges={localizeHighlights(textHighlights, para.start, para.text.length)}
              />
            </div>
          ));
        })()}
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
      {noteLines.length > 0 && (
        <div
          className={`mt-2 pt-2 border-t delf-frame-article-footnotes-list${noteLines.length >= 4 ? " delf-frame-article-footnotes-list--columns" : ""}`}
          style={{ borderColor: "var(--f-divider, #e4cf94)" }}
        >
          {noteLines.map((line, i) => {
            const { marker, rest } = splitLeadingAsterisk(line);
            return (
              <p key={i} className="delf-frame-notes-line delf-frame-article-footnote-item">
                {marker && <span className="delf-frame-notes-asterisk">*</span>}
                {rest.includes(":") ? (
                  <>
                    <strong>{rest.slice(0, rest.indexOf(":")).trimEnd()}</strong>
                    {frenchNbsp(` ${rest.slice(rest.indexOf(":"))}`)}
                  </>
                ) : (
                  frenchNbsp(rest)
                )}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}

type PresseVariantProps = {
  texte: string;
  titre: string | null;
  rubrique: string | null;
  journal: string | null;
  notes: string | null;
  productId: string;
  sourceId: string;
  allowAddWord: boolean;
  textHighlights?: ExplicationHighlightRange[];
  notesHighlights?: ExplicationHighlightRange[];
};

// Приписки [[notes]] — рядок за рядком (той самий offset-aware принцип,
// що footnotes ОБ'ЄДНАНОГО texte вище, лише тут джерело офсетів — сам
// notes, не texte: PRESSE VARIANTS читають footnotes з notes, а не з
// абзаців texte, що починаються на "*" — той самий поділ полів, що вже
// має AfficheFrame/WebFooterNote). Повертає [] для notes=null.
function presseFootnoteLines(notes: string | null): Paragraph[] {
  return notes ? splitLinesWithOffsets(notes, 0) : [];
}

// ---- presse variante a : "classic" -----------------------------------
// Газета центрована: подвійна лінія під назвою, рубрика між лініями,
// центрований заголовок, курсивний chapeau, тіло до 3 колонок з лінією-
// роздільником, заголовна буква (drop cap) першого абзацу.
function PresseFrameA({
  texte,
  titre,
  rubrique,
  journal,
  notes,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  notesHighlights,
}: PresseVariantProps) {
  const paras = splitParagraphs(texte);
  const [chapeau, ...body] = paras;
  const footnotes = presseFootnoteLines(notes);
  return (
    <div className="p-3 delf-frame-presse-variant-a">
      {journal && <p className="delf-frame-presse-masthead">{journal}</p>}
      {rubrique && <p className="delf-frame-presse-rubrique-centered">{rubrique}</p>}
      {titre && <p className="font-serif delf-frame-article-title delf-frame-presse-title-centered">{titre}</p>}
      {chapeau && (
        <div className="delf-frame-prose delf-frame-presse-chapeau-centered">
          <DelfReadingText
            text={chapeau.text}
            productId={productId}
            sourceId={`${sourceId}-chapeau`}
            allowAddWord={allowAddWord}
            highlightRanges={localizeHighlights(textHighlights, chapeau.start, chapeau.text.length)}
          />
        </div>
      )}
      <div className="delf-frame-presse-columns-a">
        {(() => {
          const twoColBreak = computeTwoColumnBreak(body);
          const threeColBreaks = computeThreeColumnBreaks(body);
          return body.map((para, i) => (
            <div
              key={i}
              className={`delf-frame-prose delf-frame-presse-paragraph${i === 0 ? " delf-frame-presse-dropcap" : ""}${columnBreakClassName(i, twoColBreak, threeColBreaks)}`}
            >
              <DelfReadingText
                text={para.text}
                productId={productId}
                sourceId={`${sourceId}-p${i}`}
                allowAddWord={allowAddWord}
                highlightRanges={localizeHighlights(textHighlights, para.start, para.text.length)}
              />
            </div>
          ));
        })()}
      </div>
      {footnotes.length > 0 && (
        <div
          className={`mt-2 pt-2 border-t delf-frame-article-footnotes-list${footnotes.length >= 4 ? " delf-frame-article-footnotes-list--columns" : ""}`}
          style={{ borderColor: "var(--f-divider, #e4cf94)" }}
        >
          {footnotes.map((line, i) => (
            <FootnoteLine
              key={i}
              line={line}
              productId={productId}
              sourceId={`${sourceId}-notes-${i}`}
              allowAddWord={allowAddWord}
              notesHighlights={notesHighlights}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ---- presse variante b : "report" --------------------------------------
// Бордюр зверху --f-main, рубрика-пілюля, великий лівий заголовок,
// chapeau з лівою акцентною смугою, тіло у 2 колонках, приписки під
// роздільником.
function PresseFrameB({
  texte,
  titre,
  rubrique,
  journal,
  notes,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  notesHighlights,
}: PresseVariantProps) {
  const paras = splitParagraphs(texte);
  const [chapeau, ...body] = paras;
  const footnotes = presseFootnoteLines(notes);
  return (
    <div className="p-3 delf-frame-presse-variant-b" style={{ borderTop: "6px solid var(--f-main)" }}>
      {rubrique && (
        <span
          className="inline-flex rounded-full px-2.5 py-0.5 text-[12px] text-white font-medium mb-2"
          style={{ background: "var(--f-main)" }}
        >
          {rubrique}
        </span>
      )}
      {journal && (
        <p className="text-[12px] mb-1" style={{ color: "var(--f-secondary, #5a5680)" }}>
          {journal}
        </p>
      )}
      {titre && <p className="font-serif delf-frame-article-title delf-frame-presse-title-left">{titre}</p>}
      {chapeau && (
        <div
          className="delf-frame-prose delf-frame-presse-chapeau-left"
          style={{ borderLeft: "3px solid var(--f-main)" }}
        >
          <DelfReadingText
            text={chapeau.text}
            productId={productId}
            sourceId={`${sourceId}-chapeau`}
            allowAddWord={allowAddWord}
            highlightRanges={localizeHighlights(textHighlights, chapeau.start, chapeau.text.length)}
          />
        </div>
      )}
      <div className="delf-frame-presse-columns-b">
        {(() => {
          const twoColBreak = computeTwoColumnBreak(body);
          return body.map((para, i) => (
            <div key={i} className={`delf-frame-prose delf-frame-presse-paragraph${columnBreakClassName(i, twoColBreak, null)}`}>
              <DelfReadingText
                text={para.text}
                productId={productId}
                sourceId={`${sourceId}-p${i}`}
                allowAddWord={allowAddWord}
                highlightRanges={localizeHighlights(textHighlights, para.start, para.text.length)}
              />
            </div>
          ));
        })()}
      </div>
      {footnotes.length > 0 && (
        <div
          className={`mt-2 pt-2 delf-frame-article-footnotes-list${footnotes.length >= 4 ? " delf-frame-article-footnotes-list--columns" : ""}`}
          style={{ borderTop: "1px solid var(--f-divider, #e4cf94)" }}
        >
          {footnotes.map((line, i) => (
            <FootnoteLine
              key={i}
              line={line}
              productId={productId}
              sourceId={`${sourceId}-notes-${i}`}
              allowAddWord={allowAddWord}
              notesHighlights={notesHighlights}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ---- presse variante c : "bulletin" -------------------------------------
// Суцільний заголовний блок "journal · rubrique" + titre; нижче тіло в
// широкій колонці, приписки — у м'якому боксі "Vocabulaire" (переносить
// під текст на вузькому екрані — flex-wrap, без медіа-запиту).
function PresseFrameC({
  texte,
  titre,
  rubrique,
  journal,
  notes,
  productId,
  sourceId,
  allowAddWord,
  textHighlights,
  notesHighlights,
}: PresseVariantProps) {
  const paras = splitParagraphs(texte);
  const [chapeau, ...body] = paras;
  const footnotes = presseFootnoteLines(notes);
  const kicker = [journal, rubrique].filter(Boolean).join(" · ");
  return (
    <div className="delf-frame-presse-variant-c">
      <div className="px-3 py-2.5" style={{ background: "var(--f-main)" }}>
        {kicker && <p className="text-white/80 text-[12px]">{kicker}</p>}
        {titre && <p className="text-white font-serif text-[17px] font-bold">{titre}</p>}
      </div>
      {/* Vocabulaire стоїть у DOM ПЕРЕД текстом: на широкій рамці він float
          праворуч, і текст обтікає його; на вузькій CSS order повертає його під
          текст (globals.css, .delf-frame-presse-bulletin-flow). */}
      <div className="p-3 delf-frame-presse-bulletin">
        <div className="delf-frame-presse-bulletin-flow">
          {footnotes.length > 0 && (
            <div className="delf-frame-presse-bulletin-side" style={{ background: "var(--f-soft)" }}>
              <p className="delf-frame-presse-bulletin-side-label" style={{ color: "var(--f-accent, var(--f-main))" }}>
                Vocabulaire
              </p>
              <div className="flex flex-col">
                {footnotes.map((line, i) => (
                  <FootnoteLine
                    key={i}
                    line={line}
                    productId={productId}
                    sourceId={`${sourceId}-notes-${i}`}
                    allowAddWord={allowAddWord}
                    notesHighlights={notesHighlights}
                  />
                ))}
              </div>
            </div>
          )}
          <div className="delf-frame-presse-bulletin-body">
            {chapeau && (
              <div className="delf-frame-prose delf-frame-presse-standfirst-left">
                <DelfReadingText
                  text={chapeau.text}
                  productId={productId}
                  sourceId={`${sourceId}-chapeau`}
                  allowAddWord={allowAddWord}
                  highlightRanges={localizeHighlights(textHighlights, chapeau.start, chapeau.text.length)}
                />
              </div>
            )}
            {body.map((para, i) => (
              <div key={i} className="delf-frame-prose delf-frame-presse-paragraph">
                <DelfReadingText
                  text={para.text}
                  productId={productId}
                  sourceId={`${sourceId}-p${i}`}
                  allowAddWord={allowAddWord}
                  highlightRanges={localizeHighlights(textHighlights, para.start, para.text.length)}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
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
        {titre && <p className="text-white text-[14px] font-medium">{titre}</p>}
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
      {titre && (
        <p
          className="text-center font-serif text-[14px] font-bold py-1.5 mb-3"
          style={{
            borderTop: "3px double var(--f-ink, #1a1640)",
            borderBottom: "1px solid var(--f-ink, #1a1640)",
          }}
        >
          {titre}
        </p>
      )}
      <Prose text={body} productId={productId} sourceId={sourceId} allowAddWord={allowAddWord} />
      {signature && (
        <p className="text-right italic text-[13px] mt-2" style={{ color: "var(--f-secondary, #5a5680)" }}>
          — {signature}
        </p>
      )}
    </div>
  );
}
