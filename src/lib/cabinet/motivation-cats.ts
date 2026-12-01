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
  // Стійкість/композиція (кіт стоїть на колонці/колесами на землі) —
  // mistakes-mascots.tsx завжди приземляє такого кота на дно липкого
  // шару (на БУДЬ-якому боці, у БУДЬ-якому ярусі), фраза згори. Задача
  // "mascots image refresh v2" (owner report) — більше НЕ пов'язано з
  // обрізаним кадром (новий набір зображень, жодне не обрізане знизу);
  // старий translateY(4%)-нудж на це прибрано з globals.css повністю.
  bottomOnly?: boolean;
  // Кіт показує палець угору — у full-ярусі правий кіт (DOM-порядок
  // картинка-фраза) отримує column-reverse, щоб фраза лягла НАД ним, не
  // під (лівий бік і так завжди "фраза згори", medium/hero-правий — уже
  // column-reverse чи без фрази взагалі, тож прапор там без ефекту).
  phraseAbove?: boolean;
};

// Задача "mascots image refresh v2" (owner report) — повна заміна
// набору зображень (13 замість 9, нові імена файлів, старі видалені з
// public/mascots/motivation/). Ширина/висота — зняті напряму з файлів
// (sharp metadata), не оцінка.
export const CATS: MotivationCat[] = [
  { id: "cat-01-vest", src: "/mascots/motivation/cat-01-vest.webp", width: 448, height: 800 },
  { id: "cat-02-leather", src: "/mascots/motivation/cat-02-leather.webp", width: 349, height: 800 },
  { id: "cat-03-goldcoat", src: "/mascots/motivation/cat-03-goldcoat.webp", width: 414, height: 800 },
  { id: "cat-04-fighter", src: "/mascots/motivation/cat-04-fighter.webp", width: 560, height: 673 },
  { id: "cat-05-spike", src: "/mascots/motivation/cat-05-spike.webp", width: 397, height: 800 },
  { id: "cat-06-hoverboard", src: "/mascots/motivation/cat-06-hoverboard.webp", width: 560, height: 730 },
  { id: "cat-07-goggles", src: "/mascots/motivation/cat-07-goggles.webp", width: 560, height: 715 },
  { id: "cat-08-hoodie", src: "/mascots/motivation/cat-08-hoodie.webp", width: 396, height: 800 },
  { id: "cat-09-neonjacket", src: "/mascots/motivation/cat-09-neonjacket.webp", width: 439, height: 800 },
  { id: "cat-10-speaker", src: "/mascots/motivation/cat-10-speaker.webp", width: 306, height: 800, bottomOnly: true },
  { id: "cat-11-spiketdf", src: "/mascots/motivation/cat-11-spiketdf.webp", width: 407, height: 800 },
  {
    id: "cat-12-bike",
    src: "/mascots/motivation/cat-12-bike.webp",
    width: 447,
    height: 800,
    bottomOnly: true,
    phraseAbove: true,
  },
  { id: "cat-13-graffiti", src: "/mascots/motivation/cat-13-graffiti.webp", width: 484, height: 800, phraseAbove: true },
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
