"use client";

import { HINT_TEXT } from "@/lib/typography-styles";
import { useDialogueState } from "./dialogue-state";
import { VocabItemRow } from "./vocab-item-row";

// Плоский, редагований список усіх vocab-записів зі "Скрипту" цієї сцени —
// той самий lines-стан, що DialogueEditor (через useDialogueState),
// редагування тут мутує ОДИН і той самий масив, що й підредактор словника в
// "Скрипті". Додавання НОВИХ слів лишається виключно там (кнопка "+ слово в
// лексику" при конкретній репліці) — у плоскій таблиці немає природного
// способу вибрати, до якої репліки прив'язати новий запис.
export function VocabTable() {
  const { lines } = useDialogueState();

  const rows = lines.flatMap((line, lineIndex) =>
    line.vocab.map((v, vocabIndex) => ({ line, lineIndex, vocabIndex, v }))
  );

  if (rows.length === 0) {
    return (
      <p className={HINT_TEXT}>
        Немає лексики — додайте через &quot;+ слово в лексику&quot; в блоці &quot;Скрипт&quot;.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {rows.map(({ line, lineIndex, vocabIndex, v }) => (
        <VocabItemRow
          key={v.id ?? `${lineIndex}-${vocabIndex}`}
          lineIndex={lineIndex}
          vocabIndex={vocabIndex}
          variant="card"
          // vocabOnly-рядок ("Додати слова з інших сцен") не має реальної
          // репліки — "—: " тут виглядало б як зламаний рядок джерела,
          // тож окремий текст замість speaker/text.
          sourceLine={line.vocabOnly ? "Додано з інших сцен" : `${line.speaker || "—"}: ${line.text}`}
        />
      ))}
    </div>
  );
}
