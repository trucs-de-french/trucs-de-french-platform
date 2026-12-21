// Розбір task_groups.content_text для DELF CE-блоку (задача "restyle the
// student DELF test page" — п.6) на маркери, кожен сам на своєму рядку,
// нечутливі до регістру, у будь-якому порядку:
//   [[exercice:N:P]] — заголовок вправи (номер N, бали P — обидва опційні)
//   [[consigne]]     — усе до наступного маркера йде в панель інструкції
//   [[titre]]        — РІВНО один наступний рядок — назва тексту
//   [[texte]]        — усе до наступного маркера — сам текст для читання
//   [[notes]]        — усе після нього — приписки/джерело
// Текст до першого маркера трактується як texte (той самий сенс, що й
// старий формат без маркерів узагалі — зворотна сумісність: body тоді
// дорівнює ВЕСЬ вхідний текст, byte-for-byte, як і раніше). Самі рядки-
// маркери ніколи не потрапляють у жоден буфер.
export type CeBlockExercise = { n: number; points: number | null };

export type ParsedCeBlock = {
  exercise: CeBlockExercise | null;
  consigne: string | null;
  title: string | null;
  body: string;
  notes: string | null;
};

type Region = "consigne" | "titre" | "texte" | "notes";

// :N і :N:P — обидва опційні (саме "[[exercice]]" без чисел теж валідний
// маркер, просто без заголовка балів/номера нижче).
const MARKER_RE = /^\s*\[\[\s*(exercice|consigne|titre|texte|notes)\s*(?::\s*(\d+)\s*(?::\s*([\d.]+)\s*)?)?\]\]\s*$/i;

export function parseCeBlockText(raw: string): ParsedCeBlock {
  const lines = raw.split(/\r\n|\r|\n/);

  let exercise: CeBlockExercise | null = null;
  const buffers: Record<Region, string[]> = { consigne: [], titre: [], texte: [], notes: [] };
  let current: Region = "texte";
  // titre — особливий регіон: лише РІВНО один наступний рядок після
  // самого маркера (не "до наступного маркера", як решта трьох).
  let titreLinesLeft = 0;

  for (const line of lines) {
    const match = line.match(MARKER_RE);
    if (match) {
      const key = match[1].toLowerCase();
      if (key === "exercice") {
        const n = match[2] !== undefined ? Number(match[2]) : null;
        const points = match[3] !== undefined ? Number(match[3]) : null;
        if (n !== null) exercise = { n, points };
        continue;
      }
      current = key as Region;
      titreLinesLeft = key === "titre" ? 1 : 0;
      continue;
    }

    if (current === "titre") {
      if (titreLinesLeft > 0) {
        buffers.titre.push(line);
        titreLinesLeft -= 1;
      }
      continue;
    }

    buffers[current].push(line);
  }

  return {
    exercise,
    consigne: buffers.consigne.length > 0 ? buffers.consigne.join("\n").trim() : null,
    title: buffers.titre.length > 0 ? buffers.titre[0].trim() : null,
    body: buffers.texte.join("\n"),
    notes: buffers.notes.length > 0 ? buffers.notes.join("\n").trim() : null,
  };
}
