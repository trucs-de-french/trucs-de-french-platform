import type { ReactNode } from "react";
import Image from "next/image";
import { Trophy, TrendingUp } from "lucide-react";
import type { UiLang } from "@/lib/ui/product-lang";
import { t } from "@/lib/i18n/t";
import { frenchNbsp } from "@/lib/text/french-typography";
import { formatScoreLocalized, formatPointsCountLocalized } from "@/lib/exercises/format-points";
import { bilanVerdict, bilanTrophyImage, pointsToNextVerdict, type SceneSummary } from "@/lib/exercises/scene-summary";
import { SectionHeaderBar } from "@/components/scene-header-bar";
import { SavedWordsCount } from "@/components/dictionary/saved-words-count";
import type { ReviewWord } from "@/lib/cabinet/saved-words.server";
import { BilanTrainCta } from "./bilan-train-cta";

// Новий сценовий підсумок (BILAN) — НЕ замінює "Підсумок завдання"
// (TaskSummaryCard, block-navigation.tsx): цей блок рахує ЦІЛУ сцену, той —
// лише блоки однієї вправи, обидва лишаються на сторінці одночасно.
//
// Вердикт (bilanVerdict) і сам підпис "BILAN" — завжди французькою,
// незалежно від ui_lang продукту (явна вимога задачі), тому НЕ через
// t()/i18n-словники нижче: лише ОДИН рядок французькою, не три. Решта
// підписів картки — звичайний t(lang, ...).
//
// Задача-редизайн "Bilan v2" (аудит + ця задача) прибрала: відсоток
// (жодного "%" у цьому блоці — лише бали й French-вердикт), список
// "Exercices à refaire" і кнопку "Scène suivante"/"Retour au cours" (їхні
// i18n-ключі видалені разом із кодом, bilanVerdict/percent лишаються
// ВНУТРІШНЬОЮ арифметикою — задача явно просить "Keep percent internally
// for the verdict"). Натомість: підказка "Ще N балів до «Bien»"
// (pointsToNextVerdict, scene-summary.ts), три статкартки, "Mots à
// revoir" і кнопка/підказка тренування слів ЦІЄЇ сцени.
export function BilanCard({
  lang,
  sceneId,
  summary,
  sceneVocabCount,
  savedWordsCount,
  reviewWords,
}: {
  lang: UiLang;
  sceneId: string;
  summary: SceneSummary;
  // Скільки слів УСЬОГО у сцені (collectSceneVocab(dialogue).length,
  // page.tsx) — задача "Слова сцени" статкартка; НЕ те саме, що раніше
  // malloc тут було під назвою newWordsCount (те рахувало те саме число,
  // просто під неточною назвою "нові слова" — задача-аудит це й виявила).
  sceneVocabCount: number;
  // Початкове (із сервера) число збережених слів ЦІЄЇ сцени — SavedWordsCount
  // (клієнтський компонент нижче) бере те саме число з SavedWordsProvider
  // (page.tsx вже монтує його з sourceId=sceneId) і оновлює БЕЗ reload
  // при save()/remove(); цей prop — лише fallback на першому кадрі/коли
  // провайдера нема (студент не залогінений — тоді цей блок і так не
  // монтується вище, sceneSummary==null без progress-рядків).
  savedWordsCount: number;
  // "Mots à revoir" — ≤6 найслабших слів ЦІЄЇ сцени (word_training_stats.
  // isWeak(), listReviewWordsForScene, saved-words.server.ts) — уже
  // готовий, відсортований список; порожній масив -> секція НЕ рендериться
  // (задача "If there are none, render nothing at all, no empty state").
  reviewWords: ReviewWord[];
}) {
  const verdict = frenchNbsp(bilanVerdict(summary.percent));
  const statusLabel = summary.allAttempted ? t(lang, "bilan.sceneCompleted") : t(lang, "bilan.sceneInProgress");
  const hint = pointsToNextVerdict(summary.pointsEarned, summary.pointsPossible);
  const trophyImage = bilanTrophyImage(summary.percent);

  const trainHref = `/cabinet/dictionary/train?sourceId=${sceneId}`;

  return (
    <section aria-labelledby="bilan-heading" className="flex flex-col gap-[14px]">
      {/* Той самий бар, що "Скрипт"/"Вокабуляр"/"Практика" (SectionHeaderBar,
          scene-header-bar.tsx) — не collapsible (BILAN не згортається), тож
          рендериться як звичайний div.scene-bar, пікселево той самий
          бейдж/паддинг/радіус/рамка/фон/тінь, що й решта секцій сторінки. */}
      <SectionHeaderBar title="BILAN" icon={Trophy} />

      <div className="overflow-hidden rounded-[20px] border-[1.5px] border-[#d9b765] dark:border-[#f3d98b]">
        {/* Хедер — індиго-градієнт, завжди білий текст (не залежить від
            теми: і світла, і темна тема мають той самий градієнт тут, лише
            решта картки (тайли/фон) перемикається). */}
        {/* Задача-фікс "capsule shown twice on desktop" — корінь: два
            окремі рендери капсули, перемикані Tailwind-утилітами
            (hidden/sm:block/sm:hidden), а .bilan-hint-capsule задає
            display напряму, НЕзашарованим правилом (globals.css, поза
            будь-яким @layer) — Tailwind v4 кладе всі утиліти в @layer
            utilities, і незашаровані правила ЗАВЖДИ перебивають
            зашаровані, незалежно від порядку/специфічності (той самий
            принцип, що скрізь по цьому файлу, напр. рядок ~17404) —
            display:inline-block із .bilan-hint-capsule перебивав і
            hidden (display:none), і sm:block/sm:hidden, тож ОБИДВІ копії
            завжди лишались видимими. Фікс — ОДНА капсула (ніякого
            Tailwind show/hide на ній узагалі), позиціонована CSS grid
            (.bilan-header-grid, globals.css): "text"+"trophy" в одному
            рядку завжди; "trophy" розтягується на ОБИДВА рядки на sm+
            (640px+, той самий grid-template-areas, що й desktop-вигляд
            коміту a043aae — капсула "під вердиктом", кубок по всій
            висоті колонки), і лише на один (телефон, той самий вигляд,
            що коміт d830523 — капсула окремим рядком під усім рядком
            вердикт+кубок). grid-area призначається inline style (не
            новий Tailwind-клас) — для grid-area це й так єдиний спосіб,
            конфлікту з шаруванням тут бути не може. */}
        {/* Задача-фікс "gap verdict->capsule ~8px/10px, text flush with
            trophy bottom, less empty space above the status label" —
            корінь: align-items:center на .bilan-header-grid центрувало
            "text" (і "capsule") у ЗРОЩЕНИХ grid-трек(ах) (трек росте, щоб
            вмістити кубок-спен, той самий механізм track-sizing, що дає
            точний запас = висота кубка, не більше) — центрування
            розкидало цей запас по ОБИДВА боки (над текстом і між
            текстом/капсулою), замість того, щоб увесь запас пішов НАД
            колонку. self-end/self-start (нижче, на "text"/"capsule")
            притискають їх одне до одного (видимий gap = лише row-gap,
            8px телефон/10px sm+, globals.css), весь запас спливає над
            "text" і під "capsule" (поза видимим вмістом) — трофей
            (align-items:center, без власного self-*) лишається
            центрованим відносно ЦІЛОЇ висоти колонки, як і раніше.
            Паддинг хедера зверху зменшено на телефоні (pt-4=16px замість
            24px) — лишковий запас над "text" (вище) додається до
            padding-top, тож зменшення padding напряму зменшує видиму
            порожнечу над "Сцену завершено"; sm+ — 24px (як і було,
            "Desktop padding ~24px top/bottom" з задачі). */}
        <div className="bilan-header-grid relative bg-[linear-gradient(135deg,#2f2c6b,#4b46da)] px-4 pt-4 pb-3.5 sm:px-7 sm:pt-6 sm:pb-6">
          {/* Задача-фікс "hint capsule back into the left column, directly
              under the verdict, whole left block vertically centred against
              the trophy" — self-end тепер БЕЗУМОВНО (було sm:self-end):
              areas (вище, .bilan-header-grid) тепер однакові на всіх
              ширинах (trophy спенається на ОБИДВА рядки й на телефоні
              теж), тож той самий "flush" трюк, що раніше працював лише на
              sm+, тепер потрібен і на телефоні — self-end тут (низ рядка
              1) + self-start на капсулі (верх рядка 2, нижче) лишають
              між ними лише row-gap (8px телефон/10px sm+), а весь
              "зайвий" запас рядка (висота кубка мінус текст+капсула)
              спливає НАД цей блок — кубок (align-items:center,
              .bilan-header-grid) лишається центрованим відносно ЦІЛОЇ
              висоти колонки тексту+капсули, "whole left block vertically
              centred against the trophy" без жодного flex/JS. */}
          <div className="relative z-10 min-w-0 self-end" style={{ gridArea: "text" }}>
            {/* tracking/розмір зменшені лише на телефоні (задача-фікс
                "Сцену завершено" wraps onto two lines) — sm+ без змін
                (0.14em/text-xs, як і раніше). Не перевірено візуально
                (без браузера/Playwright за умовами задачі) — якщо fr/en
                досі не влізуть в один рядок на 360px, повернення до
                переносу (білд це не ламає). */}
            <p className="font-heading text-[11px] font-semibold uppercase tracking-[0.04em] text-[#f3d98b] sm:text-xs sm:tracking-[0.14em]">
              {statusLabel}
            </p>
            {/* .bilan-verdict (globals.css) — задача-фікс "À retravailler
                breaks into two lines on phone": fluid clamp + white-space:
                nowrap, 44px незмінно на sm+ ("Desktop unchanged"). */}
            <h2 id="bilan-heading" className="font-heading bilan-verdict mt-1 font-bold leading-tight text-white">
              {verdict}
            </h2>
          </div>

          {/* Задача-редизайн "trophy image" — замінила золотий круг+іконку
              Trophy на картинку кубка, що відповідає ПОТОЧНОМУ вердикту
              (bilanTrophyImage, той самий масив/прохід, що bilanVerdict,
              scene-summary.ts — не друга копія 90/70/50/0). Декоративна
              (alt=""), фіксовані width/height (clamp(96px,30vw,112px)
              телефон — задача-фікс "trophy about 104px wide, clamp so
              it still works at 360px" / 140 sm+, "fixed width
              and height to avoid layout shift"), завантажує ЛИШЕ один
              файл (той, що відповідає вердикту — не всі чотири
              одночасно, задача "load only the one that is shown").
              Жодного кола/рамки/фону навколо (задача "No circle,
              border or background behind the image") — вертикальне
              центрування тепер керується grid'ом (align-items:center
              на .bilan-header-grid, grid-area "trophy" розтягнутий на
              обидва рядки на sm+ — центрується відносно ЦІЛОЇ висоти
              колонки тексту+капсули, не лише вердикту). Однакова в
              обох темах (задача) — next/image (локальний файл під
              /public, remotePatterns не потрібні), без dark:-варіанту.
              .bilan-trophy-image (globals.css) — м'яка тінь по формі
              кубка, filter:drop-shadow НА САМОМУ img (не box-shadow,
              не filter на предку — задача прямо вимагає), менша на
              телефоні (~половина offset/blur). */}
          <Image
            src={`/trophies/${trophyImage}.webp`}
            alt=""
            width={140}
            height={140}
            style={{ gridArea: "trophy" }}
            className="bilan-trophy-image relative z-10 shrink-0"
          />

          {/* Капсула-підказка — ОДНА (задача-фікс "exactly one capsule
              visible at every width"), grid-area "capsule": під вердиктом,
              у ТІЙ САМІЙ колонці 1fr зліва, що текст — на всіх ширинах
              тепер (areas однакові, .bilan-header-grid, globals.css),
              задача-фікс "hint capsule back into the left text column,
              phone only" скасувала колишній окремий повноширинний рядок
              на телефоні. hint===null -> узагалі не рендериться — порожній
              grid-рядок авто-висотою колапсується до 0, жодного зайвого
              місця (той самий принцип, що раніше). max-width:100%
              (.bilan-hint-capsule, globals.css) — капсула ніколи не
              перекриває кубок, бо колонка "capsule" — лише 1fr (ліва),
              кубок — своя окрема колонка auto.
              white-space:normal (.bilan-hint-capsule) — задача явно
              дозволяє "if a language still doesn't fit at 11.5px, let it
              wrap to two lines": з трьох реалістичних найдовших варіантів
              (uk "Ще 16,5 бала до «Très bien !»" ~29 симв., en "16.5 more
              points to "Très bien !"" ~33, fr "Encore 16,5 points avant
              « Très bien ! »" ~40) французький — помітно найдовший (і
              довші пробіли навколо « » додають ще) і вочевидь НЕ влазить
              в один рядок у лівій колонці на 360px навіть на 11.5px —
              переноситься там. uk/en лишаються на одному рядку (менший
              запас для en відчутно тугіший за uk, але ще в рамках
              clamp-мінімуму); не перевірено візуально (без браузера/
              Playwright за умовами задачі) — текст сам переноситься, якщо
              не влазить, тож навіть якщо ця оцінка для en надто
              оптимістична, вигляд лишається коректним (перенос замість
              горизонтального переповнення). */}
          {hint && (
            <div className="bilan-hint-capsule justify-self-start self-start" style={{ gridArea: "capsule" }}>
              <TrendingUp size={14} aria-hidden="true" />
              {t(lang, "bilan.pointsToNextPrefix")}
              <span className="bilan-hint-points">{formatPointsCountLocalized(hint.points, lang)}</span>
              {t(lang, "bilan.pointsToNextSuffix", { label: hint.labelNoBang })}
            </div>
          )}
        </div>

        {/* Тіло — панельний фон проєкту (світла/темна тема): три статкартки,
            "Mots à revoir" (опційно) і кнопка/підказка тренування слів. */}
        <div className="bg-[#fdf8ea] px-5 py-6 sm:px-7 dark:bg-[rgba(10,16,48,0.82)]">
          <div className="bilan-stats-grid grid grid-cols-3 gap-2 sm:gap-3">
            {/* Задача-фікс "999/999,5 no line break, earned big + possible
                smaller, same line" — замінила попередній <br className=
                "sm:hidden"> (двохрядковий вигляд на телефоні): тепер
                .bilan-stat-number-sub (globals.css, 0.6em/lighter,
                телефон лише — sm+ скидається до "as is", теж без зміни).
                Три картки РІВНОЇ ширини на телефоні (.bilan-stats-grid,
                globals.css) — "Бали" більше не потребує ширшої колонки,
                бо вже не переноситься. */}
            <BilanStatCard label={t(lang, "bilan.pointsLabel")}>
              {formatScoreLocalized(summary.pointsEarned, lang)}
              <span className="bilan-stat-number-sub">{`/${formatScoreLocalized(summary.pointsPossible, lang)}`}</span>
            </BilanStatCard>
            <BilanStatCard label={t(lang, "bilan.sceneWords")}>{String(sceneVocabCount)}</BilanStatCard>
            <BilanStatCard label={t(lang, "bilan.savedWords")}>
              <SavedWordsCount fallback={savedWordsCount} />
            </BilanStatCard>
          </div>

          {reviewWords.length > 0 && (
            <div className="mt-6">
              <h3 className="font-heading text-sm font-bold text-[#1a1640] dark:text-[#f6dc8e]">
                {t(lang, "bilan.reviewTitle")}
              </h3>
              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {reviewWords.map((w) => (
                  <li key={w.id} className="bilan-word-card glass-block-panel flex items-baseline gap-2">
                    <span className="font-heading text-sm font-bold">{w.word}</span>
                    {w.translation && <span className="text-sm text-[#55546b] dark:text-[#b8b6d9]">— {w.translation}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Задача "align the button/hint to the left, like exercise action
              buttons (e.g. 'Виправити 10', self-start у flex-col)" — тут flex-
              ряд без власного horizontal padding (той самий .px-5/.px-7, що й
              grid статкарток вище, успадкований від батьківського div), тож
              justify-start без жодного зсуву ліворуч вирівнює лівий край
              кнопки/підказки з лівим краєм статкарток. */}
          <div className="mt-6 flex justify-start">
            <BilanTrainCta
              lang={lang}
              trainHref={trainHref}
              fallbackCount={savedWordsCount}
              sceneVocabCount={sceneVocabCount}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function BilanStatCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="bilan-stat-card glass-block-panel">
      <p className="font-heading bilan-stat-number font-bold text-[#1a1640] dark:text-white">{children}</p>
      <span className="bilan-stat-pill">{label}</span>
    </div>
  );
}
