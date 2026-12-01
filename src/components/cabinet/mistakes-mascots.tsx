import Image from "next/image";
import { Yellowtail } from "next/font/google";
import { CATS, POOL_FULL, POOL_MEDIUM, POOL_HERO } from "@/lib/cabinet/motivation-cats";

// Шрифт — лише всередині цього компонента (className на обгортках нижче,
// НЕ CSS-змінна в globals.css), тож решта платформи цей font-face не
// підхоплює ніде.
const yellowtail = Yellowtail({ weight: "400", subsets: ["latin"], display: "swap" });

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

type MistakesMascotsProps = {
  // Ординал сцени (список /cabinet/mistakes, той самий порядок) або, якщо
  // недоступний тут дешево, стабільний хеш sceneId — викликач вирішує й
  // передає вже готове ціле число.
  sceneIndex: number;
  // Та сама кількість, що чип "Залишилось N вправ" показує на монтуванні
  // (мороженa, щоб ярус не "стрибав" під час сесії виправлення).
  remainingCount: number;
  allDone: boolean;
};

// Гаттер-шар двох котів (sticky-оверлей, STEP 2) — ЛИШЕ сцена-сторінка
// "Робота над помилками" (/cabinet/mistakes/[sceneId]). Чисто декоративний:
// aria-hidden, pointer-events:none (globals.css), ніколи не перехоплює
// клік/наведення. Детермінована вибірка (без Math.random) — ідентичний
// рендер на сервері й клієнті, жодного гідраційного мисматчу.
export function MistakesMascots({ sceneIndex, remainingCount, allDone }: MistakesMascotsProps) {
  const tier = resolveTier(remainingCount, allDone);
  const n = CATS.length;
  const idx = sceneIndex;

  const leftCat = CATS[(((2 * idx) % n) + n) % n];
  const rightCat = CATS[(((2 * idx + 1) % n) + n) % n];

  const pool = tier === "full" ? POOL_FULL : tier === "medium" ? POOL_MEDIUM : POOL_HERO;
  const leftPhrase = pickFrom(pool, 2 * idx);
  const rightPhrase = pickFrom(pool, 2 * idx + 1);
  const leftColor = neonColor(idx, 0);
  const rightColor = neonColor(idx, 1);

  return (
    <div aria-hidden="true" className={`mistakes-mascots mistakes-mascots--${tier} ${yellowtail.className}`}>
      <div className="mistakes-mascots-sticky">
        <div className="mistakes-mascots-cat mistakes-mascots-cat--left">
          {tier !== "hero" && (
            <span className="mistakes-mascots-phrase mistakes-mascots-phrase--left" style={{ color: leftColor }}>
              {leftPhrase}
            </span>
          )}
          <Image
            src={leftCat.src}
            width={leftCat.width}
            height={leftCat.height}
            alt=""
            draggable={false}
            className="mistakes-mascots-img"
          />
        </div>
        <div className="mistakes-mascots-cat mistakes-mascots-cat--right">
          <Image
            src={rightCat.src}
            width={rightCat.width}
            height={rightCat.height}
            alt=""
            draggable={false}
            className="mistakes-mascots-img"
          />
          {tier !== "hero" && (
            <span className="mistakes-mascots-phrase mistakes-mascots-phrase--right" style={{ color: rightColor }}>
              {rightPhrase}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// Велика центрована фраза (STEP 2, hero-ярус) — звичайний елемент потоку
// "під карткою порожнього стану" (page.tsx вставляє його сам, одразу після
// .mistakes-empty-card: той самий margin-top:44px тоді працює як звичайний
// проміжок потоку, а не абсолютне позиціювання). НЕ aria-hidden: це
// змістовний текст підтримки, а не фонова прикраса гаттер-шару вище.
export function MistakesHeroPhrase({ sceneIndex }: { sceneIndex: number }) {
  const phrase = pickFrom(POOL_HERO, sceneIndex);
  const color = neonColor(sceneIndex, 0);
  return (
    <p className={`mistakes-mascots-hero-phrase ${yellowtail.className}`} style={{ color }}>
      {splitIntoTwoLines(phrase)}
    </p>
  );
}
