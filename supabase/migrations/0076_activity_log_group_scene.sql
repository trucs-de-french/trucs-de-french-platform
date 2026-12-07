-- ============================================================================
-- record_activity_log (востаннє визначена 0065_cabinet_profile_and_activity.sql)
-- — задача-виправлення "B/weeklyGoal" з audit-звіту: scene_id резолвився
-- напряму з tasks.scene_id, що ЗАВЖДИ null для завдання-члена task_group
-- (0031_task_groups.sql обнуляє власний tasks.scene_id, щойно завдання стає
-- членом групи) — рядок activity_log для такого завдання писав scene_id =
-- NULL, тож home-data.ts (weeklyGoal.done, sceneIdsThisWeek з activity_log.
-- scene_id) ніколи не бачив цю сцену "відвіданою цього тижня", навіть коли
-- студент реально й повністю здав її гарадовані завдання в групі.
--
-- CREATE OR REPLACE нижче — ТА САМА сигнатура/return type/language/
-- security (security definer, set search_path=public), ТІ САМІ GRANT/
-- REVOKE — єдина зміна: сам SELECT тепер резолвить scene_id так само, як
-- resolveTaskSceneId (src/lib/cabinet/scene-task-attribution.ts, TS-бік
-- цього самого факту): t.scene_id напряму, інакше scene_id СЦЕНОВОЇ групи
-- (task_groups.scene_id через task_group_id), інакше scene_id content-
-- блоку, до якого прикріплена група (task_groups.scene_content_block_id ->
-- scene_content_blocks.scene_id). COALESCE із двома LEFT JOIN — завдання
-- без жодної групи (task_group_id null) чи DELF-групи (ні scene_id, ні
-- scene_content_block_id) просто дають null на обох JOIN, той самий
-- результат, що й раніше (scene_id = t.scene_id = null).
--
-- product_id — НЕ зачеплено: завжди t.product_id, власна колонка tasks,
-- ніколи не обнуляється для членів групи (на відміну від scene_id), тож
-- резолюції через групу тут не потрібно.
--
-- Без видимості content-блоку (scene_blocks-перевірка, buildVisibleContentBlockIds
-- у TS-хелпері) — навмисно: ця функція пише лише для РЕАЛЬНО щойно зданого
-- завдання (викликається з record_task_attempt/record_block_task_attempt
-- ПІСЛЯ успішної спроби), а невидимий (не підключений у scene_blocks)
-- content-блок студент не міг би відкрити й здати взагалі — сценарій
-- "спроба є, а блок невидимий" на практиці не виникає, зайва перевірка
-- лише ускладнила б функцію без реальної користі.
--
-- Без бекфілу: старі рядки activity_log із scene_id=NULL для вже зданих
-- групових завдань лишаються як є (явна вимога задачі — "no backfill").
-- ============================================================================
create or replace function public.record_activity_log(
  p_user_id uuid,
  p_task_id uuid,
  p_score numeric,
  p_best_before numeric,
  p_best_after numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and p_user_id is distinct from auth.uid() then return; end if;
  insert into public.activity_log (user_id, task_id, scene_id, product_id, score, best_before, best_after)
  select
    p_user_id,
    t.id,
    coalesce(t.scene_id, tg.scene_id, scb.scene_id),
    t.product_id,
    p_score,
    p_best_before,
    p_best_after
  from public.tasks t
  left join public.task_groups tg on tg.id = t.task_group_id
  left join public.scene_content_blocks scb on scb.id = tg.scene_content_block_id
  where t.id = p_task_id;
exception when others then
  -- Запис журналу ніколи не має зламати збереження прогресу.
  null;
end;
$$;

revoke all on function public.record_activity_log(uuid, uuid, numeric, numeric, numeric) from public;
grant execute on function public.record_activity_log(uuid, uuid, numeric, numeric, numeric) to authenticated, service_role;

notify pgrst, 'reload schema';
