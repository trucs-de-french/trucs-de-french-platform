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
  { id: "cat-07-briller", src: "/mascots/motivation/cat-07-briller.webp", width: 305, height: 800, bottomOnly: true },
  { id: "cat-08-hoverboard", src: "/mascots/motivation/cat-08-hoverboard.webp", width: 560, height: 730 },
  { id: "cat-09-graffiti", src: "/mascots/motivation/cat-09-graffiti.webp", width: 485, height: 800 },
];

// Задача "richer phrase pools" (owner report) — явний виняток із
// загального правила "жодних !" (default-task-labels.ts): це голос кота,
// не студентський UI-текст, і власний список власниці явно в
// французькому вигуковому стилі. Суфікс додається РІВНО тут, одним
// рядком — зміни "!"→щось інше чи прибрати його зовсім торкаються лише
// цієї константи. НЕРОЗРИВНИЙ пробіл (не звичайний " ") — "!" ніколи не
// лишається самотнім на новому рядку; splitIntoTwoLines (mistakes-
// mascots.tsx) ділить рядок лише по звичайних пробілах, тож він і далі
// клеїть цей суфікс до останнього слова, не чіпаючи його.
const PHRASE_SUFFIX = "\u00A0!";
function withSuffix(phrases: string[]): string[] {
  return phrases.map((p) => `${p}${PHRASE_SUFFIX}`);
}

export const POOL_FULL: string[] = withSuffix([
  "Tu vas cartonner",
  "Tu vas faire un carton",
  "Tu en es capable",
  "Ne lâche rien",
  "Crois en toi",
  "Tu vas y arriver",
  "Fonce",
  "Ose rêver",
  "Tout est possible",
  "Tu vas gérer",
  "Tu vas réussir",
  "Donne le meilleur de toi-même",
  "Une erreur, une leçon",
  "Chaque erreur te fait grandir",
  "Respire et continue",
  "Garde le cap",
  "Tu as déjà fait le plus dur",
]);

export const POOL_MEDIUM: string[] = withSuffix([
  "Tu vas assurer",
  "Tu vas briller",
  "Tu vas tout déchirer",
  "Tu y es presque",
  "Encore un effort",
  "La dernière ligne droite",
  "Tu touches au but",
  "Tu es presque au bout",
  "Tu vas gérer",
]);

export const POOL_HERO: string[] = withSuffix([
  "Le meilleur reste à venir",
  "Tu vas tout déchirer",
  "Mission accomplie",
  "Tu as tout corrigé",
  "Tu as assuré",
  "Quel beau travail",
]);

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
