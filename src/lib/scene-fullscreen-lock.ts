// Спільний "лок" на весь документ для БУДЬ-ЯКОГО псевдо-fullscreen режиму
// на сторінці сцени фільму — і відео (useFullscreenWrapper, його власний
// fixed inset-0 фолбек, коли справжній Fullscreen API недоступний/
// відмовив, напр. iPhone Safari), і окреме караоке (karaoke.tsx, власний
// "fullscreen" стан, НЕ через useFullscreenWrapper). Жоден із цих режимів
// не входить через document.requestFullscreen(), тож жодна стандартна
// fullscreenchange-подія не летить — scene-mobile-bar-slot.tsx (нижня
// панель кабінету на сторінці сцени) інакше не дізнався б, що має
// ховатись.
//
// Лічильник (не булева змінна) — кілька гравців/вправ можуть монтуватись/
// розмонтовуватись незалежно одне від одного; подія летить лише на межах
// 0<->1, щоб слухач не перераховував стан на кожен проміжний acquire/
// release.
export const SCENE_FULLSCREEN_LOCK_EVENT = "tdf:scene-fullscreen-lock-change";

let lockCount = 0;

function broadcast(active: boolean) {
  try {
    document.dispatchEvent(new CustomEvent(SCENE_FULLSCREEN_LOCK_EVENT, { detail: { active } }));
  } catch {
    // Викликається лише з ефектів клієнтських компонентів — SSR сюди не
    // доходить, тут лише про типобезпеку (document може бути відсутній
    // у нестандартному середовищі виконання тестів).
  }
}

export function acquireSceneFullscreenLock() {
  lockCount += 1;
  if (lockCount === 1) broadcast(true);
}

export function releaseSceneFullscreenLock() {
  if (lockCount === 0) return;
  lockCount -= 1;
  if (lockCount === 0) broadcast(false);
}
