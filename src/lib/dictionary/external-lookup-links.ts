import type { UiLang } from "@/lib/ui/product-lang";
import type { MessageKey } from "@/lib/i18n/messages/uk";

// Спільна побудова посилань "Chercher dans Reverso"/"Google Traduction"
// (раніше лише delf-add-word-card.tsx, жорстко french-ukrainian) — тепер
// набір і напрям залежать від МОВИ ІНТЕРФЕЙСУ студента (не мови продукту):
// uk/en — Reverso+Google Translate FR->UK чи FR->EN; fr — Larousse+Le
// Robert (одномовні словники, інтерфейс уже французький, перекладу не
// треба).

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

// word — як студент його ввів (може лишатись порожнім/самою пунктуацією
// під час набору) — порожній масив, якщо після чистки нічого не лишилось,
// викликачі просто не рендерять блок лінків.
export function buildExternalLookupLinks(word: string, lang: UiLang): ExternalLookupLink[] {
  const cleaned = cleanWordForLookup(word);
  if (!cleaned) return [];

  if (lang === "fr") {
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
