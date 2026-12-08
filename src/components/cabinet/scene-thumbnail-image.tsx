// Внутрішній рендер мініатюри сцени (картинка + точка кадрування + золотий
// бейдж номера в правому нижньому куті) — спільний для film-scene-row.tsx
// (рядок сцени на сторінці фільму) і scene-header-card.tsx (заголовок
// сторінки сцени): та сама картинка/бейдж, лише розмір і рамка контейнера
// різняться між викликачами (задаються класом ззовні, не тут — цей
// компонент рендерить лише ВНУТРІШНІЙ вміст, не саму обгортку, бо
// викликачам потрібні різні wrapper-класи: film-scene-row.tsx — фон
// --cabinet-track без рамки, scene-header-card.tsx — тонка золота рамка).
export function SceneThumbnailImage({
  thumbnailUrl,
  thumbnailFocusX,
  thumbnailFocusY,
  number,
  onError,
}: {
  thumbnailUrl: string;
  thumbnailFocusX: number | null;
  thumbnailFocusY: number | null;
  number: number;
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
      <span
        className="absolute bottom-1 right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-[var(--cabinet-on-gold)]"
        style={{ background: "linear-gradient(135deg, #f6dc8e, #e0aa3e)" }}
      >
        {number}
      </span>
    </>
  );
}
