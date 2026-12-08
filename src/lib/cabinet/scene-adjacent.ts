// Попередня/наступна ДОСТУПНА сцена (пропускаючи coming_soon) — спільний
// хелпер для scene-header-card.tsx (стрілки перемикача) і scene-end-nav.tsx
// (картки в кінці сцени), той самий принцип "no per-scene query loop":
// рахує лише з уже завантаженого FilmSceneRow[] (getFilmPageData), без
// власних запитів.
import type { FilmSceneRow } from "./film-page-data";

export type AdjacentScenes = {
  previous: FilmSceneRow | null;
  next: FilmSceneRow | null;
  // true — немає жодної доступної сцени ПІСЛЯ поточної (кінець фільму або
  // всі наступні ще coming_soon) — scene-end-nav.tsx показує картку "До
  // фільму" замість "Наступна" саме за цим прапорцем.
  isLast: boolean;
};

export function findAdjacentScenes(scenes: FilmSceneRow[], currentSceneId: string): AdjacentScenes {
  const currentIndex = scenes.findIndex((s) => s.id === currentSceneId);
  if (currentIndex === -1) {
    return { previous: null, next: null, isLast: true };
  }

  let previous: FilmSceneRow | null = null;
  for (let i = currentIndex - 1; i >= 0; i--) {
    if (scenes[i].status !== "coming_soon") {
      previous = scenes[i];
      break;
    }
  }

  let next: FilmSceneRow | null = null;
  for (let i = currentIndex + 1; i < scenes.length; i++) {
    if (scenes[i].status !== "coming_soon") {
      next = scenes[i];
      break;
    }
  }

  return { previous, next, isLast: next === null };
}
