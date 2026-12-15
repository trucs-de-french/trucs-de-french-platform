import { coverObjectPosition } from "@/lib/cover-focus";

// Внутрішній рендер мініатюри сцени (лише картинка + точка кадрування) —
// спільний для film-scene-row.tsx (рядок сцени на сторінці фільму) і
// scene-header-card.tsx (заголовок сторінки сцени). Номер сцени більше НЕ
// малюється тут (задача-виправлення "clean thumbnails, number shown
// separately") — обидва викликачі самі рендерять великий номер окремим
// елементом ПОРУЧ із мініатюрою, не на ній.
export function SceneThumbnailImage({
  thumbnailUrl,
  thumbnailFocusX,
  thumbnailFocusY,
  onError,
}: {
  thumbnailUrl: string;
  thumbnailFocusX: number | null;
  thumbnailFocusY: number | null;
  // scene-header-card.tsx — задача "if the image fails to load, keep
  // showing just the number": викликач слухає onError і сам перемикає
  // стан рендеру на фолбек; film-scene-row.tsx його не передає (той самий
  // випадок раніше просто показував зламану картинку, не в скопі цієї
  // задачі — лишається без змін).
  onError?: () => void;
}) {
  return (
    // Точка кадрування (thumbnail_focus_x/y, адмінка, SceneThumbnailField)
    // — задача "apply the saved position... on desktop and phone. With no
    // position, keep it centered": той самий object-cover на обох
    // брейкпоінтах (лише розмір контейнера різниться в обгортці
    // викликача), тож один style тут обслуговує обидва. coverObjectPosition
    // (не ручний рядок) — той самий спільний хелпер, що й усі інші cropped-
    // використання thumbnail_url/cover_url (задача "use the shared helper
    // everywhere"); null/null лишається 50%/50% (helper-дефолт), візуально
    // те саме, що колишній "center".
    // eslint-disable-next-line @next/next/no-img-element -- зовнішній R2-URL, next/image вимагав би remotePatterns у next.config
    <img
      src={thumbnailUrl}
      alt=""
      className="h-full w-full object-cover"
      style={{ objectPosition: coverObjectPosition(thumbnailFocusX, thumbnailFocusY) }}
      onError={onError}
    />
  );
}
