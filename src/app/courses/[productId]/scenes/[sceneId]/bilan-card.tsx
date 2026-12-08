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
        <div className="relative flex flex-col gap-2 bg-[linear-gradient(135deg,#2f2c6b,#4b46da)] px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-7">
          {/* Задача-фікс "hint capsule must fit on ONE line on phone" —
              sm:contents "розчиняє" цю обгортку на sm+ (640px+): текстова
              колонка й кубок стають ПРЯМИМИ дітьми зовнішнього flex-рядка
              (sm:flex-row items-center justify-between gap-4 вище) — РІВНО
              той самий розклад, що й був (коміт a043aae), капсула-
              підказка лишається ВСЕРЕДИНІ текстової колонки на sm+
              (нижче, окремий рендер із sm:block). Нижче 640px ця
              обгортка — звичайний flex-рядок (текст+кубок РАЗОМ, як і
              завжди), лише ОДНА дитина зовнішнього flex-col — друга
              дитина (телефонна капсула) рендериться СИБЛІНГОМ після
              нього, тож отримує повну ширину хедера для переносу/
              розміщення, а не вузьку колонку поруч із кубком. */}
          <div className="flex items-center justify-between gap-4 sm:contents">
            <div className="relative z-10 min-w-0">
              <p className="font-heading text-xs font-semibold uppercase tracking-[0.14em] text-[#f3d98b]">
                {statusLabel}
              </p>
              {/* .bilan-verdict (globals.css) — задача-фікс "À retravailler
                  breaks into two lines on phone": fluid clamp + white-space:
                  nowrap, 44px незмінно на sm+ ("Desktop unchanged"). Трохи
                  менший мінімум/нахил clamp цього разу — кубок на телефоні
                  побільшав (112px, задача), лівій колонці лишається менше
                  місця. */}
              <h2 id="bilan-heading" className="font-heading bilan-verdict mt-1 font-bold leading-tight text-white">
                {verdict}
              </h2>
              {/* Капсула-підказка — варіант ДЛЯ sm+ (640px+), РІВНО той
                  самий вигляд/позиція, що коміт a043aae: усередині
                  колонки, під вердиктом, content-width (.bilan-hint-
                  capsule, inline-block), 10px відступ. hidden sm:block —
                  на телефоні цей рендер НЕ показаний узагалі (телефонна
                  версія — окремим сиблінгом нижче, поза колонкою). */}
              {hint && (
                <div className="bilan-hint-capsule hidden sm:mt-[10px] sm:block">
                  <TrendingUp size={14} aria-hidden="true" />
                  {t(lang, "bilan.pointsToNextPrefix")}
                  <span className="bilan-hint-points">{formatPointsCountLocalized(hint.points, lang)}</span>
                  {t(lang, "bilan.pointsToNextSuffix", { label: hint.labelNoBang })}
                </div>
              )}
            </div>

            {/* Задача-редизайн "trophy image" — замінила золотий круг+іконку
                Trophy на картинку кубка, що відповідає ПОТОЧНОМУ вердикту
                (bilanTrophyImage, той самий масив/прохід, що bilanVerdict,
                scene-summary.ts — не друга копія 90/70/50/0). Декоративна
                (alt=""), фіксовані width/height (clamp(92px,30vw,112px)
                телефон — задача-фікс "trophy bigger: about 112px wide,
                clamp so it still works at 360px" / 140 sm+, "fixed width
                and height to avoid layout shift"), завантажує ЛИШЕ один
                файл (той, що відповідає вердикту — не всі чотири
                одночасно, задача "load only the one that is shown").
                Жодного кола/рамки/фону навколо (задача "No circle,
                border or background behind the image") — vertical-
                center успадкований від items-center батьківського flex-
                рядка, той самий, що мав старий круг. Однакова в обох
                темах (задача) — next/image (локальний файл під /public,
                remotePatterns не потрібні), без dark:-варіанту.
                .bilan-trophy-image (globals.css) — м'яка тінь по формі
                кубка, filter:drop-shadow НА САМОМУ img (не box-shadow,
                не filter на предку — задача прямо вимагає), менша на
                телефоні (~половина offset/blur). */}
            <Image
              src={`/trophies/${trophyImage}.webp`}
              alt=""
              width={140}
              height={140}
              className="bilan-trophy-image relative z-10 shrink-0"
            />
          </div>

          {/* Капсула-підказка — варіант ДЛЯ ТЕЛЕФОНУ (<640px): окремий
              сиблінг ПІСЛЯ рядка вердикт+кубок, тож має доступ до повної
              ширини хедера (задача "so it can use the full header width
              instead of the narrow text column"), а не вузької колонки.
              self-start — без цього flex-col батька розтягнув би саму
              цю обгортку на всю ширину (дефолтний align-items:stretch),
              content-width (.bilan-hint-capsule, inline-block) інакше
              не мав би сенсу: сама обгортка лишалась би 100%-широкою,
              навіть якщо текст усередині вузький. hidden sm:hidden —
              показано ЛИШЕ нижче 640px, на sm+ капсула вже показана
              вище, усередині колонки (a043aae). Без nowrap — задача
              явно дозволяє "if some language cannot fit at 360px, let
              it wrap there" (пояснення в звіті): французький варіант
              "Encore 16,5 points avant « Très bien ! »" (~40 символів)
              за грубим підрахунком майже впритул до доступної ширини на
              360px (~290px потрібно проти ~292px вільних) — надто
              тонка межа, щоб безумовно форсувати nowrap і ризикувати
              горизонтальним переповненням замість керованого переносу. */}
          {hint && (
            <div className="bilan-hint-capsule self-start sm:hidden">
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
            {/* Задача-фікс "12,5/26,5 overflows its card": довгі значення
                ("1000,5/1250,5") розбиті на ДВА рядки на телефоні —
                br.sm:hidden рендерить розрив ЛИШЕ нижче sm (640px,
                Tailwind-утиліта ховає сам <br> на sm+, повертаючи
                однорядковий вигляд, що й був). .bilan-stats-grid (ширша
                перша колонка) і .bilan-stat-number (fluid clamp,
                globals.css) — додатковий запас на тому самому мобільному
                брейкпоінті. */}
            <BilanStatCard label={t(lang, "bilan.pointsLabel")}>
              {formatScoreLocalized(summary.pointsEarned, lang)}
              <br className="sm:hidden" />
              {`/${formatScoreLocalized(summary.pointsPossible, lang)}`}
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
            <BilanTrainCta lang={lang} trainHref={trainHref} fallbackCount={savedWordsCount} />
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
