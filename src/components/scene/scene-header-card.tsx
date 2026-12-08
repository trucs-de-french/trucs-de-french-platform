"use client";

// Верх сторінки сцени — ОДНА індиго-картка (скролиться з контентом, НЕ
// fixed — задача прямо вимагає).
//
// Десктоп/планшет (md+, 768px): ОДИН рядок — мініатюра (опційно) →
// великий номер → тонкий золотий роздільник → золотий чип+заголовок
// (flex-1) → перемикач. Повністю НЕЗМІННИЙ цією задачею ("Desktop and
// tablet stay exactly as now") — своя обгортка нижче (hidden md:flex),
// той самий padding/розмір/розклад, що був.
//
// Телефон (<768px, задача-редизайн "phone header"): мініатюра (якщо є)
// на всю ширину картки, впритул до верхніх кутів (той самий радіус, що
// картка), ~150px, object-cover за точкою кадрування; перемикач —
// компактна капсула НАД мініатюрою, низ-право (8px inset). Під
// мініатюрою — чип фільму, потім заголовок (до двох рядків), компактний
// padding. БЕЗ мініатюри (чи якщо картинка впала) — жодної заглушки:
// чип+заголовок одразу зверху, перемикач (той самий компактний вигляд)
// своїм рядком під заголовком. Великий номер сцени й кнопка теми —
// прибрані з телефонного хедера (задача) — кнопку теми замінює пункт
// "•••" нижньої панелі кабінету (/cabinet/more, ThemePills) — перевірено:
// SceneHeaderCard і SceneMobileBarSlot (нижня панель) рендеряться в
// ТОЧНО тому самому умовному блоці (cabinetNav &&, page.tsx), тож кнопка
// теми там завжди доступна, коли ця картка видима.
//
// Перемикач — ОДИН компонент (SceneSwitcher нижче), ДВА екземпляри
// (десктопний і телефонний), кожен зі своїм незалежним open-станом:
// лише ОДИН із них видимий у будь-якого конкретного відвідувача (md:
// медіа-запит, не display:none на тому самому елементі) — приховані
// CSS-ом елементи випадають з дерева доступності (не чує скрінрідер,
// не в tab-порядку), тож подвійного оголошення немає. Той самий принцип,
// що desktop sidebar/mobile tab bar кабінету (окремі компоненти,
// спільна лише розмітка пунктів).
//
// Кожен var(--cabinet-*) тут має явний fallback, що дорівнює СЬОГОДНІШНЬОМУ
// значенню того самого токена (.cabinet/.scene-cabinet-surface, globals.css)
// — не нова палітра, лише запобіжник від застарілого кешу/збірки.
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ChevronDown, Check } from "lucide-react";
import { t } from "@/lib/i18n/t";
import type { UiLang } from "@/lib/ui/product-lang";
import type { FilmSceneRow } from "@/lib/cabinet/film-page-data";
import { findAdjacentScenes } from "@/lib/cabinet/scene-adjacent";
import { SceneThumbnailImage } from "@/components/cabinet/scene-thumbnail-image";

// Фон картки — та сама рейка/рамка кабінету (--cabinet-frame-from/-to);
// незмінна в обох темах сайту (задача явно каже "the indigo header card
// itself stays as is"), тож лишається інлайн-стилем, не CSS-класом.
const CARD_BG = "linear-gradient(135deg, var(--cabinet-frame-from, #2f2c6b), var(--cabinet-frame-to, #4b46da))";
// Золотий — те саме в обох темах сайту (номер сцени, чип фільму, і
// Наступна-стрілка в ТЕМНІЙ темі лише — світла перекриває колір стрілки
// окремим класом нижче, scene-switcher-arrow--next).
const GOLD_FILL = "linear-gradient(135deg, var(--cabinet-gold-light, #f6dc8e), var(--cabinet-gold, #d9b765))";
const FOCUS_RING = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const FOCUS_RING_GOLD = `${FOCUS_RING} focus-visible:outline-[var(--cabinet-gold,#d9b765)]`;

// Перемикач/попап — колір/фон через CSS-класи (globals.css,
// .scene-switcher-*), НЕ інлайн-стиль: світла тема перекриває ці самі
// класи своїм .light-парним патерном — інлайн-стиль так гнучко не
// перемикається. Задача прямо описує дефолтний (темний/без класу) вигляд
// капсули ("gold next button, thin gold border, solid dark fill") — це
// РІВНО те, що .scene-switcher-capsule/.scene-switcher-arrow--next уже
// дають без жодної зміни кольору тут; "light theme: current light
// switcher colors" — та сама вимога, лишити ці класи як є.
function SceneSwitcher({
  lang,
  scenes,
  currentSceneId,
  current,
  previous,
  next,
  variant,
}: {
  lang: UiLang;
  scenes: FilmSceneRow[];
  currentSceneId: string;
  current: FilmSceneRow | null;
  previous: FilmSceneRow | null;
  next: FilmSceneRow | null;
  variant: "desktop" | "phone";
}) {
  const [open, setOpen] = useState(false);
  const popoverId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const isPhone = variant === "phone";
  const arrowIconSize = isPhone ? 14 : 18;
  // scene-switcher-arrow-hit (globals.css) — ЛИШЕ телефонний варіант
  // (задача "arrow buttons about 28px with an invisible touch area of
  // about 44px"): видимий круг 28px (h-7 w-7), ::before розширює ще на
  // 8px у кожен бік (28+8*2=44) без зміни вигляду. Десктоп — той самий
  // 40px (h-10 w-10), що й був, без цього класу ("Desktop unchanged" —
  // жодної, навіть невидимої, зміни там).
  const arrowBase = `flex shrink-0 items-center justify-center rounded-full ${isPhone ? "h-7 w-7 scene-switcher-arrow-hit" : "h-10 w-10"}`;
  const arrowPrevious = `${arrowBase} scene-switcher-arrow--prev ${FOCUS_RING_GOLD}`;
  const arrowNext = `${arrowBase} scene-switcher-arrow--next ${FOCUS_RING_GOLD}`;
  const arrowDisabled = `${arrowBase} scene-switcher-arrow--disabled cursor-default`;
  // Задача-фікс "capsule too large" — min-h-10 (Tailwind, 40px) на кнопці-
  // лейблі й p-1 на капсулі були ЄДИНИМ джерелом висоти (ніякого
  // .scene-switcher-label/-capsule правила в globals.css їх не задає —
  // перевірено, лише кольори там). Телефонний варіант рахує висоту
  // напряму тут (h-9 капсула = 36px, той самий h-full на кнопці замість
  // min-h-10) — не новий CSS-клас/медіа-запит, а просте JS-розгалуження
  // за variant, безпечніше за спробу перебити Tailwind-утиліту унlayered-
  // правилом (той самий принцип, що решта цього файлу: там, де можна
  // уникнути каскадного конфлікту взагалі, обираємо це). Десктопні
  // значення (capsule p-1, label min-h-10) лишились буквально тими ж
  // рядками нижче.
  const capsuleClass = `scene-switcher-capsule flex items-center justify-between gap-0.5 rounded-full ${
    isPhone ? "h-9 px-1" : "w-full p-1 md:w-auto"
  }`;
  const labelClass = `scene-switcher-label flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full font-semibold ${FOCUS_RING_GOLD} ${
    isPhone ? "h-full px-2 text-[13px]" : "min-h-10 px-3 text-sm"
  }`;

  return (
    <div ref={containerRef} className={isPhone ? "relative" : "relative w-full md:w-auto md:shrink-0"}>
      <div className={capsuleClass}>
        {previous ? (
          <Link href={previous.href!} aria-label={t(lang, "scene.end.previous")} className={arrowPrevious}>
            <ChevronLeft size={arrowIconSize} aria-hidden="true" />
          </Link>
        ) : (
          <span aria-hidden="true" className={arrowDisabled}>
            <ChevronLeft size={arrowIconSize} />
          </span>
        )}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={popoverId}
          // Десктоп — компактний видимий текст "N з M" (номер уже
          // показаний великим окремим елементом поруч), aria-label несе
          // повну фразу зі словом "Сцена" як доступне ім'я. Телефон —
          // задача прямо просить ВИДИМИЙ текст "Сцена N з M" (номера
          // більше нема ніде поруч на телефоні) — той самий ключ
          // (scene.nav.sceneOf), що раніше був лише aria-label; окремий
          // aria-label тут уже не потрібен (видимий текст сам і є
          // повним доступним іменем).
          aria-label={!isPhone && current ? t(lang, "scene.nav.sceneOf", { n: current.number, m: scenes.length }) : undefined}
          className={labelClass}
        >
          {current ? t(lang, isPhone ? "scene.nav.sceneOf" : "scene.nav.ofCompact", { n: current.number, m: scenes.length }) : ""}
          <ChevronDown size={isPhone ? 12 : 14} aria-hidden="true" className={open ? "rotate-180" : ""} />
        </button>

        {next ? (
          <Link href={next.href!} aria-label={t(lang, "scene.end.next")} className={arrowNext}>
            <ChevronRight size={arrowIconSize} aria-hidden="true" />
          </Link>
        ) : (
          <span aria-hidden="true" className={arrowDisabled}>
            <ChevronRight size={arrowIconSize} />
          </span>
        )}
      </div>

      {open && (
        // Задача "it must not be clipped by the card" — попап позиціонується
        // відносно containerRef вище, а НЕ відносно обгортки мініатюри
        // (та має overflow-hidden заради округлення картинки): контейнер
        // перемикача завжди СИБЛІНГ obгортки мініатюри, ніколи її
        // нащадок, тож overflow-hidden картинки на нього не впливає.
        // Фіксована ширина + right-0 на телефоні (капсула сидить у
        // правому куті зображення чи на всю ширину рядка без мініатюри) —
        // той самий підхід, що десктопний left-анкор нижче, лише
        // прив'язаний до протилежного краю.
        <ul
          id={popoverId}
          role="listbox"
          aria-label={t(lang, "scene.nav.openList")}
          className={
            isPhone
              ? "scene-switcher-popover absolute right-0 top-full z-30 mt-2 max-h-72 w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl p-1 shadow-lg"
              : "scene-switcher-popover absolute left-0 top-full z-30 mt-2 max-h-72 w-72 max-w-[calc(100vw-3rem)] overflow-y-auto rounded-xl p-1 shadow-lg"
          }
        >
          {scenes.map((s) => {
            const isCurrent = s.id === currentSceneId;
            const disabled = s.status === "coming_soon" || !s.href;
            const content = (
              <span className="flex w-full items-center gap-2 px-3 py-2 text-sm">
                <span className="scene-switcher-option-number w-6 shrink-0">{s.number}</span>
                <span className="scene-switcher-option-title min-w-0 flex-1 truncate">{s.title}</span>
                {s.status === "completed" && (
                  <Check
                    size={16}
                    aria-label={t(lang, "scene.nav.completedAria")}
                    className="scene-switcher-option-check shrink-0"
                  />
                )}
                {s.status === "coming_soon" && (
                  <span className="scene-switcher-option-comingsoon shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold">
                    {t(lang, "scene.nav.comingSoonBadge")}
                  </span>
                )}
              </span>
            );
            return (
              <li key={s.id} role="option" aria-selected={isCurrent} aria-disabled={disabled}>
                {disabled ? (
                  <div className="rounded-lg opacity-50">{content}</div>
                ) : (
                  <Link
                    href={s.href!}
                    onClick={() => setOpen(false)}
                    className={`scene-switcher-option block rounded-lg ${FOCUS_RING_GOLD} ${isCurrent ? "scene-switcher-option--current" : ""}`}
                  >
                    {content}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function FilmChipAndTitle({ productId, filmTitle, sceneTitle }: { productId: string; filmTitle: string; sceneTitle: string }) {
  return (
    <div className="min-w-0">
      <Link
        href={`/cabinet/library/${productId}`}
        className="inline-flex max-w-full items-center rounded-full px-3 py-1 text-xs font-semibold text-[var(--cabinet-on-gold,#1a1640)] sm:px-4 sm:py-1.5 sm:text-sm"
        style={{ background: GOLD_FILL }}
      >
        <span className="truncate">{filmTitle}</span>
      </Link>
      {/* line-clamp-2 — задача "long titles wrap to at most two lines and
          never push the switcher out of the card": h1 сам ніколи не
          росте за межі двох рядків, незалежно від довжини назви. */}
      <h1 className="mt-1 line-clamp-2 font-heading text-base font-bold leading-snug text-white sm:text-lg">
        {sceneTitle}
      </h1>
    </div>
  );
}

export function SceneHeaderCard({
  lang,
  productId,
  filmTitle,
  sceneTitle,
  scenes,
  currentSceneId,
}: {
  lang: UiLang;
  productId: string;
  filmTitle: string;
  sceneTitle: string;
  scenes: FilmSceneRow[];
  currentSceneId: string;
}) {
  const current = scenes.find((s) => s.id === currentSceneId) ?? null;
  const { previous, next } = findAdjacentScenes(scenes, currentSceneId);

  // thumbnailUrl уже валідований validateR2ImageUrl у film-page-data.ts
  // (getFilmPageData, та сама функція, що дані для /cabinet/library/
  // [productId]) — current тут узагалі з тих самих даних (scenes проп,
  // page.tsx передає cabinetNav.scenes), повторної валідації/запиту не
  // потрібно. imgFailed — задача "without a thumbnail, or if it fails to
  // load": onError на самому <img> (усередині SceneThumbnailImage)
  // перемикає цей прапорець, showThumbnail стає false. Скидати прапорець
  // в ефекті не потрібно — навігація на іншу сцену (інший href) рендерить
  // ЦЕЙ клієнтський компонент заново (сторінка сцени без власного
  // layout.tsx, немає спільного persisted-дерева між сценами), тож
  // imgFailed щоразу стартує з false.
  const [imgFailed, setImgFailed] = useState(false);
  const showThumbnail = Boolean(current?.thumbnailUrl) && !imgFailed;

  const switcherProps = { lang, scenes, currentSceneId, current, previous, next };

  return (
    <div className="scene-cabinet-surface scene-header-card-border w-full rounded-2xl" style={{ background: CARD_BG }}>
      {/* ТЕЛЕФОН (<768px) — задача-редизайн "phone header". */}
      <div className="md:hidden">
        {showThumbnail && (
          // Задача-фікс "capsule sits against the bottom of the WHOLE
          // card, not the picture" — корінь: раніше .absolute bottom-2
          // right-2 лежав СИБЛІНГОМ усередині зовнішньої .relative
          // обгортки, що охоплювала й мініатюру, і чип+заголовок НИЖЧЕ —
          // "position:relative" тоді резолвиться у НАЙБЛИЖЧОГО positioned
          // предка, а ним і була та зовнішня обгортка (вищa за саму
          // мініатюру), тож bottom:8px рахувався від НИЗУ ВСЬОГО блоку
          // (картинка+контент нижче), не від низу картинки — звідси
          // капсула "провалювалась" під мініатюру й лягала на заголовок.
          // Фікс — ОКРЕМА .relative обгортка РІВНО з висотою картинки
          // (h-[150px], та сама, що в задачі), без overflow-hidden на
          // НІЙ: overflow-hidden лишається ЛИШЕ на внутрішньому шарі
          // картинки (одразу нижче), попап перемикача — сиблінг ЦЬОГО
          // внутрішнього шару, не його нащадок, тож ніколи ним не
          // обтинається, а bottom-2/right-2 тепер рахується рівно від
          // краю САМОЇ картинки.
          <div className="relative h-[150px] w-full">
            {/* Мініатюра на всю ширину картки, впритул до країв,
                верхні кути — РІВНО той самий радіус, що картка (rounded-
                2xl, 16px) — задача "inner top corners follow the card
                radius". object-cover за точкою кадрування —
                SceneThumbnailImage, спільний з film-scene-row.tsx. ЛИШЕ
                цей шар має overflow-hidden (задача "Only the image
                layer gets overflow hidden"). */}
            <div className="h-full w-full overflow-hidden rounded-t-2xl bg-[var(--surface-1,#0a0e38)]">
              <SceneThumbnailImage
                thumbnailUrl={current!.thumbnailUrl!}
                thumbnailFocusX={current!.thumbnailFocusX}
                thumbnailFocusY={current!.thumbnailFocusY}
                onError={() => setImgFailed(true)}
              />
            </div>
            {/* Перемикач — компактна капсула НАД мініатюрою, низ-право,
                8px inset від краю КАРТИНКИ (задача). */}
            <div className="absolute bottom-2 right-2">
              <SceneSwitcher {...switcherProps} variant="phone" />
            </div>
          </div>
        )}

        {/* Чип+заголовок — компактний padding; БЕЗ мініатюри (чи якщо
            впала) жодної заглушки/порожньої ділянки картинки (задача) —
            чип+заголовок одразу зверху цього блоку, перемикач (та сама
            капсула) своїм рядком нижче. */}
        <div className="flex flex-col gap-3 p-4">
          <FilmChipAndTitle productId={productId} filmTitle={filmTitle} sceneTitle={sceneTitle} />
          {!showThumbnail && <SceneSwitcher {...switcherProps} variant="phone" />}
        </div>
      </div>

      {/* ДЕСКТОП/ПЛАНШЕТ (md+, 768px) — РІВНО той самий розклад/розмір/
          padding, що був (задача "Desktop and tablet stay exactly as
          now"): мініатюра (опційно) → великий номер → роздільник →
          чип+заголовок (flex-1) → перемикач, в один рядок. */}
      <div className="hidden flex-wrap items-center gap-3 p-4 sm:px-6 sm:pb-6 sm:pt-[22px] md:flex">
        {showThumbnail && (
          <div className="scene-header-thumbnail relative h-[72px] w-[128px] shrink-0 overflow-hidden rounded-xl bg-[var(--surface-1,#0a0e38)]">
            <SceneThumbnailImage
              thumbnailUrl={current!.thumbnailUrl!}
              thumbnailFocusX={current!.thumbnailFocusX}
              thumbnailFocusY={current!.thumbnailFocusY}
              onError={() => setImgFailed(true)}
            />
          </div>
        )}

        <div aria-hidden="true" className="shrink-0 font-heading text-[48px] font-bold leading-none tabular-nums text-[var(--cabinet-gold,#d9b765)]">
          {current?.number ?? ""}
        </div>

        <div aria-hidden="true" className="self-stretch" style={{ borderLeft: "0.5px solid rgba(217, 183, 101, 0.45)" }} />

        <div className="min-w-0 flex-1">
          <FilmChipAndTitle productId={productId} filmTitle={filmTitle} sceneTitle={sceneTitle} />
        </div>

        <SceneSwitcher {...switcherProps} variant="desktop" />
      </div>
    </div>
  );
}
