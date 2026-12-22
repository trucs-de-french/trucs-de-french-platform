import type { UiLang } from "@/lib/ui/product-lang";
import type { MessageKey } from "@/lib/i18n/messages/uk";

// Спільна побудова посилань на зовнішній словник/перекладач — ДВІ
// незалежні групи (задача-виправлення "two separate groups of lookup
// links"): "translation" (Reverso+Google Translate, під полем перекладу,
// напрям за МОВОЮ ІНТЕРФЕЙСУ: uk/fr -> українська, en -> англійська) і
// "definition" (Larousse+Le Robert, під полем тлумачення, завжди
// французько-французькі, для БУДЬ-ЯКОЇ мови інтерфейсу). Обидві групи
// рендеряться завжди разом (не взаємовиключно, як у першій версії) —
// викликач сам вирішує, під яким полем яку малювати.

export type ExternalLookupLink = {
  key: "reverso" | "google" | "larousse" | "lerobert";
  href: string;
  labelKey: MessageKey;
};

// Пунктуація прибирається (задача, п.2) — лишаються літери/діакритика/
// цифри/пробіли/апостроф/дефіс (апостроф і дефіс — частина самого слова,
// "aujourd'hui"/"peut-être", не "пунктуація" в сенсі цієї вимоги).
const STRIP_PUNCTUATION_RE = /[^\p{L}\p{M}\p{N}\s'’ʼ-]/gu;

function cleanWordForLookup(raw: string): string {
  return raw
    .trim()
    .replace(STRIP_PUNCTUATION_RE, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Лише ОДИН провідний артикль/зворотний займенник (задача, п.2: "le, la,
// les, l', un, une, des, se, s'") — застосовується лише для Larousse/Le
// Robert (одномовні словникові статті заголовка БЕЗ артикля), не для
// Reverso/Google Translate (ті й сьогодні приймають фразу як є).
const FR_LEADING_PARTICLE_RE = /^(?:(?:les?|la|un|une|des|se)\s+|[ls]['’ʼ])/iu;

function stripFrenchLeadingParticle(word: string): string {
  const stripped = word.replace(FR_LEADING_PARTICLE_RE, "").trim();
  return stripped.length > 0 ? stripped : word;
}

// Reverso/Google Translate, під полем перекладу — uk і fr інтерфейс обидва
// йдуть на французько-УКРАЇНСЬКИЙ напрям (студент французького інтерфейсу
// все одно вчить українську, не французьку-французьку, тут напрям
// перекладу); en — французько-англійський. Лейбли — ключі
// readingReversoLink/readingGoogleTranslateLink, кожен свій текст на мову
// (fr-текст — просто "Reverso"/"Google Traduction", без "Chercher dans").
export function buildTranslationLookupLinks(word: string, lang: UiLang): ExternalLookupLink[] {
  const cleaned = cleanWordForLookup(word);
  if (!cleaned) return [];

  const encoded = encodeURIComponent(cleaned);
  const targetLang = lang === "en" ? "english" : "ukrainian";
  const targetCode = lang === "en" ? "en" : "uk";
  return [
    {
      key: "reverso",
      href: `https://dictionary.reverso.net/french-${targetLang}/${encoded}`,
      labelKey: "dictionary.readingReversoLink",
    },
    {
      key: "google",
      href: `https://translate.google.com/?sl=fr&tl=${targetCode}&text=${encoded}&op=translate`,
      labelKey: "dictionary.readingGoogleTranslateLink",
    },
  ];
}

// Larousse/Le Robert, під полем тлумачення — ОДНАКОВО для будь-якої мови
// інтерфейсу (одномовні французькі словники, не прив'язані до напряму
// перекладу студента).
export function buildDefinitionLookupLinks(word: string): ExternalLookupLink[] {
  const cleaned = cleanWordForLookup(word);
  if (!cleaned) return [];

  const encoded = encodeURIComponent(stripFrenchLeadingParticle(cleaned));
  return [
    {
      key: "larousse",
      href: `https://www.larousse.fr/dictionnaires/francais/${encoded}`,
      labelKey: "dictionary.readingLarousseLink",
    },
    {
      key: "lerobert",
      href: `https://dictionnaire.lerobert.com/definition/${encoded}`,
      labelKey: "dictionary.readingLeRobertLink",
    },
  ];
}
