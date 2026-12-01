"use client";

import { useState } from "react";
import Image from "next/image";
// Точка заміни шрифту (задача "font swap", owner report) — ОДНА ця
// імпорт-пара: назва Google-фонту (ключ next/font/google, пробіли →
// підкреслення) + локальний алиас MascotFont. Кандидати з тим самим
// почерковим/рукописним стилем: Pacifico, Damion, Courgette, Leckerli_One
// (Leckerli One). Інших змін десь нижче НЕ потрібно — весь файл читає
// лише mascotFont.className.
import { Kaushan_Script as MascotFont } from "next/font/google";
import { CATS, POOL_FULL, POOL_MEDIUM, POOL_HERO, type MotivationCat } from "@/lib/cabinet/motivation-cats";
import { useMistakesActiveOrdinal } from "@/lib/cabinet/mistakes-active-exercise";

const mascotFont = MascotFont({ weight: "400", subsets: ["latin"], display: "swap" });

type MascotTier = "full" | "medium" | "hero";

function resolveTier(remainingCount: number, allDone: boolean): MascotTier {
  if (allDone) return "hero";
  return remainingCount >= 3 ? "full" : "medium";
}

// (idx+side) mod 3 — gold/indigo/blue по колу; side 0=ліво, 1=право.
const NEON_VARS = ["var(--mm-gold)", "var(--mm-indigo)", "var(--mm-blue)"] as const;
function neonColor(idx: number, side: 0 | 1): string {
  return NEON_VARS[((idx + side) % 3 + 3) % 3];
}

function pickFrom<T>(pool: T[], n: number): T {
  return pool[((n % pool.length) + pool.length) % pool.length];
}

function catAt(idx: number, side: 0 | 1): MotivationCat {
  const n = CATS.length;
  return CATS[(((2 * idx + side) % n) + n) % n];
}

// Ділить фразу на 2 рядки в точці, де різниця довжин half-ів мінімальна
// (hero-фраза, white-space: pre-line у globals.css читає цей "\n").
function splitIntoTwoLines(phrase: string): string {
  const words = phrase.split(" ");
  if (words.length < 2) return phrase;
  let bestAt = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const line1 = words.slice(0, i).join(" ");
    const line2 = words.slice(i).join(" ");
    const diff = Math.abs(line1.length - line2.length);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestAt = i;
    }
  }
  return `${words.slice(0, bestAt).join(" ")}\n${words.slice(bestAt).join(" ")}`;
}

type MistakesMascotsLayerProps = {
  // Ординал сцени (список /cabinet/mistakes, той самий порядок) або, якщо
  // недоступний тут дешево, стабільний хеш sceneId — викликач вирішує й
  // передає вже готове ціле число (page.tsx, тонка серверна частина).
  sceneHash: number;
  // Та сама кількість, що чип "Залишилось N вправ" показує на монтуванні
  // (мороженa, щоб ярус не "стрибав" під час сесії виправлення) — тут
  // ЗАМОРОЖУЄТЬСЯ ЩЕ РАЗ, явним useState-ініціалізатором нижче: ця
  // пропса сама може змінитись пізніше без перемонтування (router.refresh()
  // усередині ErrorReviewBlock оновлює пропси сервер-компонента-предка
  // без розмонтування клієнтського дерева — той самий факт, що вже
  // задокументований у error-review-block.tsx для hiddenAtMountTaskIds).
  remainingCount: number;
  allDone: boolean;
};

// Гаттер-шар двох котів (sticky-оверлей) — ЛИШЕ сцена-сторінка "Робота
// над помилками" (/cabinet/mistakes/[sceneId]). Чисто декоративний:
// aria-hidden, pointer-events:none (globals.css), ніколи не перехоплює
// клік/наведення. Клієнтський компонент (задача "mascots change per
// exercise", owner report) — читає активний ординал вправи з
// MistakesActiveExerciseProvider (page.tsx обгортає цей шар і
// ErrorReviewBlock разом), щоб коти/фрази змінювались при КОЖНОМУ
// перемиканні чипа, не лише між сценами: idx = sceneHash + ordinal,
// Picking-формули (leftCat/rightCat/фрази/колір) — ТІ САМІ, що в
// попередній (серверній) версії, просто idx тепер динамічний, не
// статичний на весь час монтування.
export function MistakesMascotsLayer({ sceneHash, remainingCount, allDone }: MistakesMascotsLayerProps) {
  // tier — заморожений ОДИН раз на монтуванні (useState-ініціалізатор, не
  // просте обчислення з пропсів): пропси remainingCount/allDone самі
  // можуть змінитись пізніше без розмонтування (коментар на пропсі
  // вище) — лише ініціалізатор справді "бачить" тільки ПЕРШЕ значення.
  const [tier] = useState<MascotTier>(() => resolveTier(remainingCount, allDone));
  const ordinal = useMistakesActiveOrdinal();
  const idx = sceneHash + ordinal;

  const leftCat = catAt(idx, 0);
  const rightCat = catAt(idx, 1);

  const pool = tier === "full" ? POOL_FULL : tier === "medium" ? POOL_MEDIUM : POOL_HERO;
  const leftPhrase = pickFrom(pool, 2 * idx);
  const rightPhrase = pickFrom(pool, 2 * idx + 1);
  const leftColor = neonColor(idx, 0);
  const rightColor = neonColor(idx, 1);

  return (
    <div aria-hidden="true" className={`mistakes-mascots mistakes-mascots--${tier} ${mascotFont.className}`}>
      <div className="mistakes-mascots-sticky">
        <div
          className={`mistakes-mascots-cat mistakes-mascots-cat--left${
            leftCat.bottomOnly ? " mistakes-mascots-cat--bottom-only" : ""
          }`}
        >
          {tier !== "hero" && (
            <span
              key={`left-phrase-${idx}`}
              className="mistakes-mascots-phrase mistakes-mascots-phrase--left mistakes-mascots-fade"
              style={{ color: leftColor }}
            >
              {leftPhrase}
            </span>
          )}
          <Image
            key={`left-img-${idx}`}
            src={leftCat.src}
            width={leftCat.width}
            height={leftCat.height}
            alt=""
            draggable={false}
            className="mistakes-mascots-img mistakes-mascots-fade"
          />
        </div>
        <div
          className={`mistakes-mascots-cat mistakes-mascots-cat--right${
            rightCat.bottomOnly ? " mistakes-mascots-cat--bottom-only" : ""
          }${rightCat.phraseAbove ? " mistakes-mascots-cat--phrase-above" : ""}`}
        >
          <Image
            key={`right-img-${idx}`}
            src={rightCat.src}
            width={rightCat.width}
            height={rightCat.height}
            alt=""
            draggable={false}
            className="mistakes-mascots-img mistakes-mascots-fade"
          />
          {tier !== "hero" && (
            <span
              key={`right-phrase-${idx}`}
              className="mistakes-mascots-phrase mistakes-mascots-phrase--right mistakes-mascots-fade"
              style={{ color: rightColor }}
            >
              {rightPhrase}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// Велика центрована фраза (hero-ярус) — звичайний елемент потоку "під
// карткою порожнього стану" (page.tsx вставляє його сам, одразу після
// .mistakes-empty-card: той самий margin-top:44px тоді працює як звичайний
// проміжок потоку, а не абсолютне позиціювання). НЕ aria-hidden: це
// змістовний текст підтримки, а не фонова прикраса гаттер-шару вище. Не
// залежить від активної вправи (hero — коли список вправ уже ПОРОЖНІЙ,
// ErrorReviewBlock взагалі не монтується, перемикати нічого) — лишається
// простим, лише sceneHash.
export function MistakesHeroPhrase({ sceneIndex }: { sceneIndex: number }) {
  const phrase = pickFrom(POOL_HERO, sceneIndex);
  const color = neonColor(sceneIndex, 0);
  return (
    <p className={`mistakes-mascots-hero-phrase ${mascotFont.className}`} style={{ color }}>
      {splitIntoTwoLines(phrase)}
    </p>
  );
}
