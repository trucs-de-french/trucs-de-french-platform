"use client";

import { useState } from "react";
import type { VocabQuizConfig } from "@/lib/exercises/types";
import { HINT_TEXT } from "@/lib/typography-styles";
import { FIELD_LABEL_CLASS, FIELD_HELPER_CLASS } from "../gold-field-styles";
import { ConstructorBlock } from "./constructor-block";

export function VocabQuizFields({
  initialConfig,
  scenes,
}: {
  initialConfig?: Partial<VocabQuizConfig>;
  scenes: { id: string; title: string }[];
}) {
  const [sceneIds, setSceneIds] = useState<string[]>(initialConfig?.sceneIds ?? []);

  function toggle(id: string) {
    setSceneIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <ConstructorBlock
      n={4}
      title="Варіанти вправи"
      description="Сцени-джерела лексики"
      tone="content"
    >
      <input type="hidden" name="vocab_quiz_scene_ids" value={JSON.stringify(sceneIds)} readOnly />

      <div className="flex flex-col gap-1">
        <label className={FIELD_LABEL_CLASS}>Джерело лексики</label>
        <p className={FIELD_HELPER_CLASS}>Сцени курсу.</p>
        {scenes.length === 0 ? (
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            У цьому курсі ще немає сцен.
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            {scenes.map((scene) => (
              <label key={scene.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={sceneIds.includes(scene.id)}
                  onChange={() => toggle(scene.id)}
                />
                {scene.title}
              </label>
            ))}
          </div>
        )}
        <p className={`mt-1 ${HINT_TEXT}`}>
          Лексика тягнеться автоматично зі скрипту обраних сцен (позначені слова в діалозі).
          Рекомендовано обирати сцени, що разом дають щонайменше 4 слова — інакше кількість
          варіантів відповіді автоматично зменшиться.
        </p>
      </div>
    </ConstructorBlock>
  );
}
