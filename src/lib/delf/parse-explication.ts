// Розбір вмісту [[explication]] (задача "add an Explication panel to
// the student CE exercise rows") — чистий, React-вільний хелпер: кожен
// НЕпорожній рядок усередині регіону [[explication]] (parse-ce-block.ts
// вже вирізав сам текст регіону, тут лише його внутрішня граматика) —
// один елемент:
//   N | ANSWER | EVIDENCE | EXPLANATION
// розділені " | " (ПРОБІЛ-ТРУБА-ПРОБІЛ, рівно так, не лише "|" саму по
// собі — щоб трубу всередині самого тексту відповіді/пояснення не
// сплутати з роздільником). EVIDENCE — одна чи кілька фраз, розділених
// " ;; " (той самий принцип "пробіл-роздільник-пробіл"). Рядок без РІВНО
// чотирьох частин чи з нечисловим N — пропускається мовчки (НІКОЛИ не
// кидає виняток, той самий graceful-fallback принцип, що решта
// parse-ce-block.ts).
export type ExplicationItem = {
  n: number;
  answer: string;
  evidence: string[];
  explanation: string;
};

export function parseExplication(raw: string): ExplicationItem[] {
  const items: ExplicationItem[] = [];
  for (const rawLine of raw.split(/\r\n|\r|\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const parts = line.split(" | ");
    if (parts.length !== 4) continue;
    const n = Number(parts[0].trim());
    if (!Number.isFinite(n)) continue;
    const answer = parts[1].trim();
    const evidence = parts[2]
      .split(" ;; ")
      .map((phrase) => phrase.trim())
      .filter(Boolean);
    const explanation = parts[3].trim();
    items.push({ n, answer, evidence, explanation });
  }
  return items;
}
