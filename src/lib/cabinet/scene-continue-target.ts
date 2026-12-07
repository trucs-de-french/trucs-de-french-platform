// "Продовжити"/"Почати" ціль усередині ОДНОГО продукту — витягнуто з
// film-page-data.ts (комітом 94326a3, задача-виправлення "header button
// target") у спільний чистий хелпер, щоб library-data.ts/home-data.ts
// могли використати ТУ САМУ логіку (задача-виправлення "B: 'Продовжити'
// never points at a completed scene"): якщо остання спробувана сцена ще
// НЕ завершена — лишаємось на ній; інакше йдемо вперед (за номером,
// загортаючи на початок списку) до наступної ДОСТУПНОЇ (не coming_soon,
// href≠null) незавершеної сцени; якщо такої нема — усі доступні сцени
// завершені, "Повторити" на першій доступній.
export type ContinueTargetStatus = "completed" | "in_progress" | "not_started" | "coming_soon";

export type ContinueTargetScene = {
  id: string;
  // 1-based позиція за order_index — та сама, що номер у "Продовжити
  // сцену N"/бейдж на мініатюрі.
  number: number;
  status: ContinueTargetStatus;
  // Кількість гарадованих завдань ЦІЄЇ сцени зі спробою — лише щоб
  // вирішити "continue" (≥1 спроба) проти "startNext" (0 спроб), коли
  // ціль — НЕ остання спробувана сцена (п. нижче).
  tasksDone: number;
  // null — сцена НЕ може бути ціллю взагалі (задача-виправлення "B":
  // "coming-soon scenes are never targets" — викликач сам вирішує, коли
  // href відсутній; зазвичай це status==="coming_soon", але хелпер тут
  // лише перевіряє null/не-null, не сам status, щоб викликач міг додати й
  // інші причини "недоступно" без зміни цього файлу).
  href: string | null;
};

export type ContinueTarget = {
  // "start" — у ВСЬОМУ продукті ще жодної спроби; "continue" — лишаємось
  // на останній спробуваній сцені (вона ще не завершена) АБО переходимо
  // на наступну незавершену, що вже МАЄ спробу; "startNext" — переходимо
  // на наступну незавершену, що СВОЄЇ спроби ще не має; "repeat" — усі
  // доступні сцени завершені.
  kind: "continue" | "start" | "startNext" | "repeat";
  sceneId: string;
  sceneNumber: number;
  href: string;
};

// lastAttemptAtByTaskId — ЛИШЕ завдання, що вже мають спробу (той самий
// предикат, що hasTaskAttempt, home-data.ts, перевірений ДО виклику цього
// хелпера — тут немає власної залежності від нього, щоб уникнути
// циклічного імпорту home-data.ts <-> цей файл).
export function resolveContinueTarget(
  scenes: ContinueTargetScene[],
  gradableTaskIdsByScene: Map<string, string[]>,
  lastAttemptAtByTaskId: Map<string, string>
): ContinueTarget | null {
  const availableRows = scenes.filter((r) => r.href);
  if (availableRows.length === 0) return null;

  const attemptedAny = scenes.some((scene) =>
    (gradableTaskIdsByScene.get(scene.id) ?? []).some((id) => lastAttemptAtByTaskId.has(id))
  );

  if (!attemptedAny) {
    const first = availableRows[0];
    return { kind: "start", href: first.href!, sceneId: first.id, sceneNumber: first.number };
  }

  let latestAt: string | null = null;
  let latestSceneId: string | null = null;
  for (const scene of scenes) {
    for (const taskId of gradableTaskIdsByScene.get(scene.id) ?? []) {
      const at = lastAttemptAtByTaskId.get(taskId);
      if (at && (!latestAt || at > latestAt)) {
        latestAt = at;
        latestSceneId = scene.id;
      }
    }
  }
  const lastRow = latestSceneId ? scenes.find((r) => r.id === latestSceneId) : undefined;

  if (lastRow && lastRow.status !== "completed" && lastRow.href) {
    return { kind: "continue", href: lastRow.href, sceneId: lastRow.id, sceneNumber: lastRow.number };
  }

  const lastNumber = lastRow?.number ?? 0;
  const notCompletedAvailable = availableRows.filter((r) => r.status !== "completed");
  const next = notCompletedAvailable.find((r) => r.number > lastNumber) ?? notCompletedAvailable[0] ?? null;
  if (next) {
    return {
      kind: next.tasksDone > 0 ? "continue" : "startNext",
      href: next.href!,
      sceneId: next.id,
      sceneNumber: next.number,
    };
  }

  const first = availableRows[0];
  return { kind: "repeat", href: first.href!, sceneId: first.id, sceneNumber: first.number };
}
