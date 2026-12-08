// Внутрішній рендер мініатюри сцени (картинка + точка кадрування + золотий
// "язичок" номера у верхньому лівому куті) — спільний для film-scene-row.tsx
// (рядок сцени на сторінці фільму) і scene-header-card.tsx (заголовок
// сторінки сцени): та сама картинка/форма язичка/колір, лише розмір і рамка
// контейнера різняться між викликачами (задаються класом ззовні, не тут —
// цей компонент рендерить лише ВНУТРІШНІЙ вміст, не саму обгортку, бо
// викликачам потрібні різні wrapper-класи: film-scene-row.tsx — фон
// --cabinet-track без рамки, scene-header-card.tsx — тонка золота рамка).
export function SceneThumbnailImage({
  thumbnailUrl,
  thumbnailFocusX,
  thumbnailFocusY,
  number,
  cornerTabClassName,
  onError,
}: {
  thumbnailUrl: string;
  thumbnailFocusX: number | null;
  thumbnailFocusY: number | null;
  number: number;
  // Розмір/шрифт язичка (висота, min-width, розмір тексту, за
  // брейкпоінтами) — РІЗНИЙ у двох викликачів (різні розміри самих
  // мініатюр), тож залишається їм; форма (позиція, радіуси кутів,
  // padding, золотий фон, темний текст, ваговий/цифровий стиль шрифту) —
  // СПІЛЬНА, звідси й задається тут, не дублюється в обох викликачах.
  cornerTabClassName: string;
  // scene-header-card.tsx — задача "if the image fails to load, keep the
  // current gold number square": викликач слухає onError і сам перемикає
  // стан рендеру на фолбек; film-scene-row.tsx його не передає (той самий
  // випадок раніше просто показував зламану картинку, не в скопі цієї
  // задачі — лишається без змін).
  onError?: () => void;
}) {
  return (
    <>
      {/* Точка кадрування (thumbnail_focus_x/y, адмінка, SceneThumbnailField)
          — задача "apply the saved position... on desktop and phone. With
          no position, keep it centered": той самий object-cover на обох
          брейкпоінтах (лише розмір контейнера різниться в обгортці
          викликача), тож один style тут обслуговує обидва. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- зовнішній R2-URL, next/image вимагав би remotePatterns у next.config */}
      <img
        src={thumbnailUrl}
        alt=""
        className="h-full w-full object-cover"
        style={{
          objectPosition:
            thumbnailFocusX !== null && thumbnailFocusY !== null
              ? `${thumbnailFocusX}% ${thumbnailFocusY}%`
              : "center",
        }}
        onError={onError}
      />
      {/* Золотий кутовий язичок, верхній лівий кут, впритул до країв —
          задача "much more prominent": замінює колишній маленький круглий
          бейдж у нижньому правому куті. Зовнішній (верхній лівий) радіус —
          12px, той самий, що rounded-xl обгортки-контейнера в ОБОХ
          викликачів (film-scene-row.tsx/scene-header-card.tsx) — язичок
          сідає точно під округлення самого контейнера, без зазору/
          виступу. Нижній правий — той самий 12px (задача явно просить
          "about 12px"); верхній правий і нижній лівий — квадратні
          (0, дефолт Tailwind, явно не задаються). min-width (не width) +
          padding — двозначні номери розтягують язичок замість обрізання,
          inline-flex природно росте під вміст поверх заданого мінімуму. */}
      <span
        className={`absolute left-0 top-0 inline-flex items-center justify-center rounded-tl-[12px] rounded-br-[12px] px-1.5 font-bold tabular-nums text-[var(--cabinet-on-gold)] ${cornerTabClassName}`}
        style={{ background: "linear-gradient(135deg, #f6dc8e, #e0aa3e)" }}
      >
        {number}
      </span>
    </>
  );
}
