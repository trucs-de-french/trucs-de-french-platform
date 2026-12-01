// Мотиваційні коти-маскоти для сторінки "Робота над помилками" (сцена,
// /cabinet/mistakes/[sceneId]) — суто декоративний шар (mistakes-mascots.tsx),
// без БД, без локалізації. Фрази — французькі, "від імені кота" (informal
// "tu"), НЕ студентський UI-текст, тож свідомо поза src/lib/i18n/messages/*
// (ui_lang студента на це не впливає).
export type MotivationCat = {
  id: string;
  src: string;
  width: number;
  height: number;
  // Обрізаний знизу кадр (переднє колесо/колонка виходять за межу
  // зображення) — mistakes-mascots.tsx завжди приземляє такого кота на
  // низ липкого шару (на БУДЬ-якому боці, у БУДЬ-якому ярусі) з
  // translateY(4%), щоб обрізаний край сховався за межею панелі.
  bottomOnly?: boolean;
};

export const CATS: MotivationCat[] = [
  { id: "cat-01-goggles", src: "/mascots/motivation/cat-01-goggles.webp", width: 560, height: 756 },
  { id: "cat-02-coat", src: "/mascots/motivation/cat-02-coat.webp", width: 414, height: 800 },
  { id: "cat-03-jacket", src: "/mascots/motivation/cat-03-jacket.webp", width: 436, height: 800 },
  { id: "cat-04-spike", src: "/mascots/motivation/cat-04-spike.webp", width: 398, height: 800 },
  { id: "cat-05-bike", src: "/mascots/motivation/cat-05-bike.webp", width: 449, height: 800, bottomOnly: true },
  { id: "cat-06-assure", src: "/mascots/motivation/cat-06-assure.webp", width: 350, height: 800 },
  { id: "cat-07-briller", src: "/mascots/motivation/cat-07-briller.webp", width: 306, height: 800, bottomOnly: true },
  { id: "cat-08-hoverboard", src: "/mascots/motivation/cat-08-hoverboard.webp", width: 560, height: 730 },
  { id: "cat-09-graffiti", src: "/mascots/motivation/cat-09-graffiti.webp", width: 485, height: 800 },
];

// Без "!" (явна вимога задачі) — тон підтримки, не вигуку.
export const POOL_FULL: string[] = [
  "Tu vas cartonner",
  "Tu en es capable",
  "Ne lâche rien",
  "Crois en toi",
  "Tu vas y arriver",
  "Fonce",
  "Ose rêver",
];

export const POOL_MEDIUM: string[] = ["Tu vas assurer", "Tu vas briller", "Tu vas tout déchirer"];

export const POOL_HERO: string[] = ["Le meilleur reste à venir", "Tu vas tout déchirer"];

// Фолбек-ординал (mistakes-mascots.tsx, STEP 2): коли справжня позиція
// сцени в списку /cabinet/mistakes не дешево доступна на сторінці самої
// сцени (була б потребою повторити важкий overview-запит lib/cabinet/
// mistakes-overview.ts лише для одного числа) — стабільний хеш sceneId
// (FNV-1a 32-бітний) замість неї: той самий детермінізм (однаковий
// sceneId завжди дає те саме число — немає ефекту "блимання" між
// переходами), просто без гарантії "сусідні сцени в списку отримують
// різні числа" (яку давав би справжній ординал).
export function stableIndexFromId(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
