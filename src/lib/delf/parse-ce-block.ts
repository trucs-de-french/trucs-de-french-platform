// Розбір task_groups.content_text для DELF CE-блоку (задача "restyle the
// student DELF test page" — п.6, продовжена "themed document frames"):
// маркери, кожен сам на своєму рядку, нечутливі до регістру, у будь-якому
// порядку:
//   [[exercice:N:P]] — заголовок вправи (номер N, бали P — обидва опційні)
//   [[consigne]]     — усе до наступного маркера йде в панель інструкції
//   [[titre]]        — РІВНО один наступний рядок — назва тексту
//   [[texte]]        — усе до наступного маркера — сам текст для читання
//   [[notes]]        — усе після нього — приписки/джерело; опційний тип
//                      після двокрапки — [[notes:calendrier|contact|lieu|info]]
//                      (задача "make the affiche footer band optional and
//                      content-driven") — лише affiche вибирає за ним
//                      іконку нижньої стрічки; інші теми й невідомий тип
//                      поводяться так само, як просто [[notes]] (без типу)
//   [[cadre:NAME:N]] — тема оформлення документа (frame) + палітра 1-5
//   [[sous-titre]]   — РІВНО один наступний рядок
//   [[rubrique]]     — РІВНО один наступний рядок
//   [[etiquette]]    — РІВНО один наступний рядок
//   [[site]]         — РІВНО один наступний рядок (домен, напр. atelier-mer.be)
//   [[accroche]]     — РІВНО один наступний рядок (гасло/слоган документа,
//                      задача "make the affiche frame look like a real
//                      advertising leaflet" — лише affiche показує це
//                      окремо; інші теми й "без теми" показують цей рядок
//                      як звичайний перший абзац texte, DelfDocumentFrame
//                      сам домальовує його назад у texte для них)
//   [[explication]]  — усе до наступного маркера — пояснення правильних
//                      відповідей (задача "add an Explication panel to
//                      the student CE exercise rows"); сама внутрішня
//                      граматика ("N | ANSWER | EVIDENCE | EXPLANATION"
//                      на рядок) розбирається окремим чистим хелпером
//                      parseExplication (./parse-explication.ts), не тут
// Текст до першого маркера трактується як texte (той самий сенс, що й
// старий формат без маркерів узагалі — зворотна сумісність: body тоді
// дорівнює ВЕСЬ вхідний текст, byte-for-byte, як і раніше). Самі рядки-
// маркери ніколи не потрапляють у жоден буфер.
import { parseExplication, type ExplicationItem } from "./parse-explication";

export type CeBlockExercise = { n: number; points: number | null };

// 15 тем оформлення (DelfDocumentFrame, src/components/delf/frames/) —
// той самий список, що FRAMES.md. Невідома/відсутня назва -> frame=null
// (звичайна біла панель, як і до цієї задачі).
export const CE_FRAME_NAMES = [
  "affiche",
  "web",
  "email",
  "sms",
  "formulaire",
  "carte",
  "annonce",
  "presse",
  "interview",
  "tableau",
  "panneau",
  "menu",
  "forum",
  "lettre",
  "courrier",
] as const;
export type CeFrameName = (typeof CE_FRAME_NAMES)[number];

// [[variante:a|b|c|d|e|f]] (задача "add 3 layout variants for presse/web",
// продовжена "add 3 'website article' variants to web": d/e/f) —
// опційний, незалежний від [[cadre...]] маркер (може стояти до чи після
// нього). a/b/c мають сенс для presse/web, annonce читає лише a, d/e/f
// мають сенс ЛИШЕ для web (три нові "website article" теми) — інші теми
// просто не читають ці значення. Невідоме/відсутнє значення -> null, той
// самий graceful-fallback принцип, що NAME у [[cadre]] — рендер лишається
// РІВНО як сьогодні.
export const CE_FRAME_VARIANTS = ["a", "b", "c", "d", "e", "f"] as const;
export type FrameVariante = (typeof CE_FRAME_VARIANTS)[number];

export type CeFrame = { name: CeFrameName; palette: 1 | 2 | 3 | 4 | 5; variante: FrameVariante | null };

// Типи [[notes:TYPE]] (задача "make the affiche footer band optional and
// content-driven") — лише affiche вибирає іконку нижньої стрічки за цим;
// невідомий/відсутній тип -> notesIcon=null, та сама поведінка, що
// звичайний [[notes]] без типу (НІКОЛИ не помилка).
export const NOTES_ICON_TYPES = ["calendrier", "contact", "lieu", "info"] as const;
export type NotesIconType = (typeof NOTES_ICON_TYPES)[number];

export type ParsedCeBlock = {
  exercise: CeBlockExercise | null;
  consigne: string | null;
  title: string | null;
  body: string;
  notes: string | null;
  notesIcon: NotesIconType | null;
  frame: CeFrame | null;
  sousTitre: string | null;
  rubrique: string | null;
  etiquette: string | null;
  site: string | null;
  accroche: string | null;
  // [[journal]] (задача "add 3 layout variants for presse/web") — РІВНО
  // один наступний рядок, назва газети/журналу; лише PresseFrame читає
  // це (відсутній -> не показувати назву, НЕ вигадувати). Той самий
  // принцип single-line-region, що titre/sousTitre/etc нижче.
  journal: string | null;
  explication: ExplicationItem[];
};

// Регіони з рівно ОДНИМ наступним рядком (titre і 5 нових) — той самий
// принцип, titreLinesLeft нижче узагальнений на всі шість. explication —
// БАГАТОрядковий регіон (як consigne/texte/notes), не входить сюди.
type SingleLineRegion = "titre" | "sous-titre" | "rubrique" | "etiquette" | "site" | "accroche" | "journal";
type Region = "consigne" | "texte" | "notes" | "explication" | SingleLineRegion;

const SINGLE_LINE_REGIONS: readonly SingleLineRegion[] = [
  "titre",
  "sous-titre",
  "rubrique",
  "etiquette",
  "site",
  "accroche",
  "journal",
];

function isCeFrameName(value: string): value is CeFrameName {
  return (CE_FRAME_NAMES as readonly string[]).includes(value);
}

function isCeFrameVariante(value: string): value is FrameVariante {
  return (CE_FRAME_VARIANTS as readonly string[]).includes(value);
}

function isNotesIconType(value: string): value is NotesIconType {
  return (NOTES_ICON_TYPES as readonly string[]).includes(value);
}

// :N і :N:P (exercice) / :NAME:N (cadre) — усі частини опційні, крім NAME
// самого cadre (без нього маркер просто не розпізнається взагалі —
// лишається звичайним текстовим рядком, той самий graceful-fallback
// принцип, що й скрізь у цьому розборі).
const MARKER_RE =
  /^\s*\[\[\s*(exercice|consigne|titre|texte|notes|cadre|variante|journal|sous-titre|rubrique|etiquette|site|accroche|explication)\s*(?::\s*([\w.]+)\s*(?::\s*([\d.]+)\s*)?)?\]\]\s*$/i;

export function parseCeBlockText(raw: string): ParsedCeBlock {
  const lines = raw.split(/\r\n|\r|\n/);

  let exercise: CeBlockExercise | null = null;
  let frame: CeFrame | null = null;
  // [[variante:a|b|c]] — незалежний від [[cadre]] маркер, може з'явитись
  // до чи після нього (markers "can appear in any order") — тримаємо
  // ОКРЕМО від frame і приєднуємо до нього лише в кінці (return нижче).
  let varianteRaw: FrameVariante | null = null;
  let notesIcon: NotesIconType | null = null;
  const buffers: Record<Region, string[]> = {
    consigne: [],
    texte: [],
    notes: [],
    titre: [],
    "sous-titre": [],
    rubrique: [],
    etiquette: [],
    site: [],
    accroche: [],
    journal: [],
    explication: [],
  };
  let current: Region = "texte";
  // Регіони з рівно одним наступним рядком (SINGLE_LINE_REGIONS) — лише
  // РІВНО один рядок після самого маркера (не "до наступного маркера", як
  // consigne/texte/notes).
  let singleLineLeft = 0;

  for (const line of lines) {
    const match = line.match(MARKER_RE);
    if (match) {
      const key = match[1].toLowerCase();
      if (key === "exercice") {
        const n = match[2] !== undefined ? Number(match[2]) : null;
        const points = match[3] !== undefined ? Number(match[3]) : null;
        if (n !== null && Number.isFinite(n)) exercise = { n, points };
        continue;
      }
      if (key === "cadre") {
        const name = (match[2] ?? "").toLowerCase();
        if (isCeFrameName(name)) {
          const paletteNum = match[3] !== undefined ? Number(match[3]) : NaN;
          const palette = paletteNum >= 1 && paletteNum <= 5 ? (Math.trunc(paletteNum) as 1 | 2 | 3 | 4 | 5) : 1;
          frame = { name, palette, variante: null };
        }
        // Невідома назва -> маркер просто проігноровано (frame лишається
        // null, "unknown NAME means no frame", п.1 задачі).
        continue;
      }
      if (key === "variante") {
        const v = (match[2] ?? "").toLowerCase();
        // Невідоме/відсутнє значення -> null, той самий принцип, що
        // невідома NAME у [[cadre]] — рендер лишається без варіанту.
        varianteRaw = isCeFrameVariante(v) ? v : null;
        continue;
      }
      current = key as Region;
      if (key === "notes") {
        const iconRaw = (match[2] ?? "").toLowerCase();
        // Невідомий/відсутній тип -> null, "unknown type behaves as no
        // type", п.1 задачі (явний overwrite на КОЖНОМУ [[notes...]], не
        // лише на першому — той самий принцип "останній маркер виграє",
        // що titre/sous-titre тощо, якби блок мав кілька [[notes]]).
        notesIcon = isNotesIconType(iconRaw) ? iconRaw : null;
      }
      singleLineLeft = SINGLE_LINE_REGIONS.includes(key as SingleLineRegion) ? 1 : 0;
      continue;
    }

    if (SINGLE_LINE_REGIONS.includes(current as SingleLineRegion)) {
      if (singleLineLeft > 0) {
        buffers[current].push(line);
        singleLineLeft -= 1;
      }
      continue;
    }

    buffers[current].push(line);
  }

  function single(region: SingleLineRegion): string | null {
    return buffers[region].length > 0 ? buffers[region][0].trim() || null : null;
  }

  return {
    exercise,
    frame: frame ? { ...frame, variante: varianteRaw } : null,
    consigne: buffers.consigne.length > 0 ? buffers.consigne.join("\n").trim() : null,
    title: single("titre"),
    body: buffers.texte.join("\n"),
    notes: buffers.notes.length > 0 ? buffers.notes.join("\n").trim() : null,
    notesIcon,
    sousTitre: single("sous-titre"),
    rubrique: single("rubrique"),
    etiquette: single("etiquette"),
    site: single("site"),
    accroche: single("accroche"),
    journal: single("journal"),
    explication: parseExplication(buffers.explication.join("\n")),
  };
}

// Мінімальний inline-синтаксис ЛИШЕ для consigne (задача "four small
// appearance fixes", п.4): **текст** -> жирний сегмент. Чисто текстовий
// розбір — жодного HTML/dangerouslySetInnerHTML, рендер лишається на
// викликачі (кожен сегмент — звичайний текстовий вузол або <strong>).
// Непарні/незакриті ** лишаються як є (регулярка вимагає ОБИДВІ зірочки —
// без закриття матч просто не відбувається, рядок повертається одним
// плоским сегментом). \n усередині сегментів зберігається буквально —
// виклик-сайт (.delf-ce-instruction-body, white-space:pre-wrap) і так
// показує їх як переноси рядків/буліти, тут нічого додатково розбивати
// не треба.
export type InlineSegment = { bold: boolean; text: string };

export function parseInlineBold(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    if (match.index > lastIndex) {
      segments.push({ bold: false, text: text.slice(lastIndex, match.index) });
    }
    segments.push({ bold: true, text: match[1] });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    segments.push({ bold: false, text: text.slice(lastIndex) });
  }
  return segments;
}

// Рядки [[notes]] (задача "presse frame article text", п.2) — кожен
// непорожній рядок (зірочка-приписка чи звичайний) має рендеритись
// ОКРЕМИМ блоком, не одним суцільним абзацем; порожній рядок лише
// розділяє (сам у вивід не потрапляє). Порядок — РІВНО як в оригіналі,
// без перегрупування "зірочки спершу" — авторський порядок уже й так
// типово такий (приписки, потім джерело), і зберігати його безпечніше,
// ніж вгадувати перегрупування, якого задача явно не просить.
export function splitNotesLines(notes: string): string[] {
  return notes
    .split(/\r\n|\r|\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}
