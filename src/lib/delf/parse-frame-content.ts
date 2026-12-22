// Чисті функції розбору ВМІСТУ ВСЕРЕДИНІ рамки (DelfDocumentFrame,
// src/components/delf/frames/) — задача "add themed document frames to
// the student CE reading block". Жодного React тут немає: кожна функція
// бере вже готовий `texte` (ParsedCeBlock.body) і повертає малу типізовану
// структуру для свого типу рамки; компонент сам вирішує, як її намалювати.
//
// 3 з 15 тем (affiche/carte/panneau) не потребують жодного додаткового
// розбору рядків понад те, що вже дає parseCeBlockText (titre/sousTitre/
// texte/notes) — для них немає окремої функції тут, компонент читає ці
// поля напряму.
//
// Усюди — graceful degradation: нерозпізнаний/відсутній рядок ніколи не
// кидає виняток і не губить текст, лише потрапляє у фолбек-кошик (звичайний
// абзац) замість структурованого елемента.

function splitLines(text: string): string[] {
  return text.split(/\r\n|\r|\n/);
}

function nonEmptyLines(text: string): string[] {
  return splitLines(text)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

function paragraphs(text: string): string[] {
  return text
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

// Ініціали для круглих аватарів (email/sms/forum) — до 2 перших слів,
// великими літерами; email-адреса в "<...>" відкидається (беремо лише
// ім'я перед нею, якщо воно є). Порожній/дивний вхід -> порожній рядок
// (компонент сам вирішує, що показати замість аватара, напр. нічого).
export function initialsFrom(text: string): string {
  const name = text.replace(/<[^>]*>/g, "").trim();
  const words = name.split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

// ---- web --------------------------------------------------------------
// Декоративна некликабельна кнопка — рівно один рядок "[bouton] Текст"
// будь-де в texte; прибирається з тіла, решта лишається як є.
export type WebFrameContent = { body: string; buttonText: string | null };

export function parseWebContent(texte: string): WebFrameContent {
  const kept: string[] = [];
  let buttonText: string | null = null;
  for (const line of splitLines(texte)) {
    const m: RegExpMatchArray | null = buttonText === null ? line.match(/^\s*\[bouton\]\s*(.*)$/i) : null;
    if (m) {
      buttonText = m[1].trim() || null;
      continue;
    }
    kept.push(line);
  }
  return { body: kept.join("\n"), buttonText };
}

// ---- email --------------------------------------------------------------
// Провідні рядки "De :"/"À :" (чи "A :" без діакритики)/"Objet :" —
// збираються, доки трапляються (порожні рядки між ними пропускаються);
// перший рядок, що не підходить під жоден з трьох лейблів, закінчує шапку
// — усе від нього й далі є тілом листа.
export type EmailHeaderLine = { label: "De" | "À" | "Objet"; value: string };
export type EmailFrameContent = { headers: EmailHeaderLine[]; body: string; initials: string };

const EMAIL_HEADER_RE = /^(De|À|A|Objet)\s*:\s*(.*)$/i;

export function parseEmailContent(texte: string): EmailFrameContent {
  const ls = splitLines(texte);
  const headers: EmailHeaderLine[] = [];
  let i = 0;
  while (i < ls.length) {
    const trimmed = ls[i].trim();
    if (trimmed.length === 0) {
      i++;
      continue;
    }
    const m = trimmed.match(EMAIL_HEADER_RE);
    if (!m) break;
    const rawLabel = m[1].toLowerCase();
    const label: EmailHeaderLine["label"] = rawLabel === "de" ? "De" : rawLabel === "objet" ? "Objet" : "À";
    headers.push({ label, value: m[2].trim() });
    i++;
  }
  const body = ls.slice(i).join("\n").trim();
  const de = headers.find((h) => h.label === "De");
  return { headers, body, initials: de ? initialsFrom(de.value) : "" };
}

// ---- sms --------------------------------------------------------------
// Кожен непорожній рядок — одна бульбашка; "> " -> вхідна, "< " ->
// вихідна (префікс прибирається перед показом); рядок без жодного
// префікса — за замовчуванням вхідна (найменш руйнівна деградація:
// текст лишається видимим, просто без "власного" боку чату).
export type SmsBubble = { text: string; direction: "in" | "out" };

export function parseSmsContent(texte: string): SmsBubble[] {
  return nonEmptyLines(texte).map((line) => {
    if (line.startsWith("> ")) return { text: line.slice(2).trim(), direction: "in" as const };
    if (line.startsWith("< ")) return { text: line.slice(2).trim(), direction: "out" as const };
    return { text: line, direction: "in" as const };
  });
}

// ---- formulaire ---------------------------------------------------------
// Рядок, що закінчується на ":" -> підписане порожнє поле; "[ ] Текст" ->
// чекбокс; "[bouton] Текст" -> кнопка; будь-який інший рядок -> звичайний
// абзац-фолбек (kind "text"), текст ніколи не губиться.
export type FormulaireField =
  | { kind: "field"; label: string }
  | { kind: "checkbox"; label: string }
  | { kind: "button"; label: string }
  | { kind: "text"; text: string };

export function parseFormulaireContent(texte: string): FormulaireField[] {
  return nonEmptyLines(texte).map((line): FormulaireField => {
    const checkbox = line.match(/^\[\s*\]\s*(.*)$/);
    if (checkbox) return { kind: "checkbox", label: checkbox[1].trim() };
    const button = line.match(/^\[bouton\]\s*(.*)$/i);
    if (button) return { kind: "button", label: button[1].trim() };
    if (line.endsWith(":")) return { kind: "field", label: line.slice(0, -1).trim() };
    return { kind: "text", text: line };
  });
}

// ---- annonce ------------------------------------------------------------
// ОСТАННІЙ непорожній рядок, якщо він починається на "Contact :" ->
// виокремлюється на приглушену смугу; інакше просто немає contact-смуги.
export type AnnonceFrameContent = { body: string; contact: string | null };

export function parseAnnonceContent(texte: string): AnnonceFrameContent {
  const ls = splitLines(texte);
  let lastNonEmpty = -1;
  for (let i = ls.length - 1; i >= 0; i--) {
    if (ls[i].trim().length > 0) {
      lastNonEmpty = i;
      break;
    }
  }
  if (lastNonEmpty === -1) return { body: "", contact: null };
  const lastLine = ls[lastNonEmpty].trim();
  const m = lastLine.match(/^Contact\s*:\s*(.*)$/i);
  if (!m) return { body: texte, contact: null };
  return { body: ls.slice(0, lastNonEmpty).join("\n").trim(), contact: m[1].trim() };
}

// ---- presse ------------------------------------------------------------
// Перший абзац -> chapeau (курсив, приглушений); решта абзаців -> колонки.
export type PresseFrameContent = { chapeau: string | null; columns: string[] };

export function parsePresseContent(texte: string): PresseFrameContent {
  const paras = paragraphs(texte);
  if (paras.length === 0) return { chapeau: null, columns: [] };
  const [chapeau, ...rest] = paras;
  return { chapeau, columns: rest };
}

// Приписки presse ("new CE exercise layout for single-document clusters",
// п.2) — абзац, чий ПЕРШИЙ рядок (після trim) починається на "*", це
// приписка: лишається ОСТАННЬОЮ, поза багатоколонковим потоком тексту
// (інакше column-count розклав би її десь усередині середньої колонки,
// не "внизу на всю ширину"). Відносний порядок збережено і для body, і
// для footnotes окремо; жодна приписка не губиться, нічого не кидає
// винятку на вході без жодної.
export function splitPresseFootnotes(columns: string[]): { body: string[]; footnotes: string[] } {
  const body: string[] = [];
  const footnoteParagraphs: string[] = [];
  for (const para of columns) {
    const firstLine = para.split(/\r\n|\r|\n/)[0]?.trim() ?? "";
    (firstLine.startsWith("*") ? footnoteParagraphs : body).push(para);
  }
  // "presse frame small fixes" — приписки часто авторяться ПІДРЯД, одна
  // під одною, БЕЗ порожнього рядка між ними (" * perceuse : ...\n*
  // médiathèque : ..." — один paragraphs()-абзац, не два): якщо лишити
  // footnotes на РІВНІ абзаців (як раніше), дві приписки з такого джерела
  // склались би в ОДИН елемент масиву — 2-колонковій розкладці (globals.
  // css, .delf-frame-presse-footnotes-columns) просто нічого розбивати
  // навпіл. Розбиваємо ДОДАТКОВО на РЯДКИ (той самий принцип, що
  // splitNotesLines, parse-ce-block.ts) — кожна приписка стає окремим
  // елементом незалежно від того, чи була вона своїм абзацом чи сусіднім
  // рядком у спільному.
  const footnotes = footnoteParagraphs
    .flatMap((para) => para.split(/\r\n|\r|\n/))
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  return { body, footnotes };
}

// ---- interview ----------------------------------------------------------
// Абзац, чий ПЕРШИЙ рядок закінчується на "?" -> питання (цей рядок) +
// відповідь (решта рядків абзацу); інакше абзац лишається звичайним
// текстом (kind "text") — фолбек для будь-якого іншого формату.
export type InterviewEntry = { kind: "qa"; question: string; answer: string } | { kind: "text"; text: string };

export function parseInterviewContent(texte: string): InterviewEntry[] {
  return paragraphs(texte).map((p): InterviewEntry => {
    const ls = p.split(/\r\n|\r|\n/);
    const first = ls[0].trim();
    if (first.endsWith("?")) {
      return { kind: "qa", question: first, answer: ls.slice(1).join("\n").trim() };
    }
    return { kind: "text", text: p };
  });
}

// ---- tableau ------------------------------------------------------------
// Підряд рядки, що містять " | ", утворюють одну таблицю (перший такий
// рядок — шапка); рядки без " | " утворюють текстовий сегмент між
// таблицями — порядок сегментів у виводі той самий, що в вхідному тексті.
export type TableauSegment = { kind: "table"; header: string[]; rows: string[][] } | { kind: "text"; text: string };

export function parseTableauContent(texte: string): TableauSegment[] {
  const ls = splitLines(texte);
  const segments: TableauSegment[] = [];
  let i = 0;
  while (i < ls.length) {
    if (ls[i].includes(" | ")) {
      const tableRows: string[][] = [];
      while (i < ls.length && ls[i].includes(" | ")) {
        tableRows.push(ls[i].split(" | ").map((cell) => cell.trim()));
        i++;
      }
      const [header, ...rows] = tableRows;
      segments.push({ kind: "table", header, rows });
      continue;
    }
    const start = i;
    while (i < ls.length && !ls[i].includes(" | ")) i++;
    const text = ls.slice(start, i).join("\n").trim();
    if (text) segments.push({ kind: "text", text });
  }
  return segments;
}

// ---- menu --------------------------------------------------------------
// Рядок із " | " -> пункт меню (назва | ціна, розбивка за ПЕРШИМ
// входженням " | "); будь-який інший непорожній рядок -> центрований
// підзаголовок.
export type MenuEntry = { kind: "item"; label: string; price: string } | { kind: "heading"; text: string };

export function parseMenuContent(texte: string): MenuEntry[] {
  return nonEmptyLines(texte).map((line): MenuEntry => {
    const idx = line.indexOf(" | ");
    if (idx >= 0) {
      return { kind: "item", label: line.slice(0, idx).trim(), price: line.slice(idx + 3).trim() };
    }
    return { kind: "heading", text: line };
  });
}

// ---- forum --------------------------------------------------------------
// Рядок "@Ім'я · дата" починає новий допис (один "@"), "@@Ім'я · дата" —
// відповідь (два "@", перевіряється ПЕРШИМ, інакше збіглося б і з
// одинарним патерном); " · дата" опційна. Рядки після такого заголовка,
// що самі не починаються на "@"/"@@", — текст цього допису (накопичується,
// доки не трапиться наступний заголовок). Рядок ДО першого заголовка (якщо
// є) не має допису, до якого прикріпитись, — тихо пропускається.
export type ForumPost = { author: string; date: string | null; text: string; reply: boolean };

export function parseForumContent(texte: string): ForumPost[] {
  const posts: ForumPost[] = [];
  let current: ForumPost | null = null;

  for (const raw of splitLines(texte)) {
    const line = raw.trim();
    if (!line) continue;

    const isReply = line.startsWith("@@");
    const isPost = !isReply && line.startsWith("@");
    if (isReply || isPost) {
      if (current) posts.push(current);
      const rest = line.slice(isReply ? 2 : 1).trim();
      const sepIdx = rest.indexOf(" · ");
      const author = sepIdx >= 0 ? rest.slice(0, sepIdx).trim() : rest;
      const date = sepIdx >= 0 ? rest.slice(sepIdx + 3).trim() : null;
      current = { author, date, text: "", reply: isReply };
      continue;
    }

    if (current) {
      current.text = current.text ? `${current.text}\n${line}` : line;
    }
  }
  if (current) posts.push(current);
  return posts;
}

// ---- lettre ------------------------------------------------------------
// Перший абзац -> відправник (праворуч), другий -> отримувач; рядок
// "Objet :" (будь-де далі) -> виокремлюється жирним; решта абзаців -> тіло.
export type LettreFrameContent = { sender: string | null; recipient: string | null; objet: string | null; body: string };

export function parseLettreContent(texte: string): LettreFrameContent {
  const paras = paragraphs(texte);
  const sender = paras[0] ?? null;
  const recipient = paras[1] ?? null;
  let objet: string | null = null;
  const rest = paras.slice(2).filter((p) => {
    if (objet !== null) return true;
    const m = p.match(/^Objet\s*:\s*(.*)$/i);
    if (!m) return true;
    objet = m[1].trim();
    return false;
  });
  return { sender, recipient, objet, body: rest.join("\n\n") };
}

// ---- courrier -----------------------------------------------------------
// ОСТАННІЙ непорожній рядок, якщо він починається на "— ", -> підпис
// (праворуч, курсив); інакше підпису немає.
export type CourrierFrameContent = { body: string; signature: string | null };

export function parseCourrierContent(texte: string): CourrierFrameContent {
  const ls = splitLines(texte);
  let lastNonEmpty = -1;
  for (let i = ls.length - 1; i >= 0; i--) {
    if (ls[i].trim().length > 0) {
      lastNonEmpty = i;
      break;
    }
  }
  if (lastNonEmpty === -1) return { body: "", signature: null };
  const lastLine = ls[lastNonEmpty].trim();
  if (!lastLine.startsWith("— ")) return { body: texte, signature: null };
  return { body: ls.slice(0, lastNonEmpty).join("\n").trim(), signature: lastLine.slice(2).trim() };
}
