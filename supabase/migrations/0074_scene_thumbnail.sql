-- ============================================================================
-- scenes.thumbnail_url — опціональна мініатюра сцени для майбутньої
-- студентської сторінки фільму (/cabinet/library/[productId], наступний
-- крок, НЕ ця міграція): список сцен покаже завантажену мініатюру чи,
-- якщо порожньо, номер сцени (фолбек у майбутньому UI, не тут).
--
-- nullable, без check-constraint на довжину/формат — на відміну від
-- short_title (0072_scene_short_title.sql) це URL, не вільний текст;
-- єдина валідація — validateR2ImageUrl (src/lib/validate-r2-url.ts),
-- ЗАСТОСОВУЄТЬСЯ в коді сервер-екшена ПЕРЕД записом (та знову при
-- рендері), той самий принцип, що products.background_desktop_url/
-- background_mobile_url (0058_product_backgrounds.sql) — дублювати цю
-- перевірку ще й check-constraint-ом у БД тут свідомо не варто (origin
-- залежить від env R2_IMAGES_PUBLIC_URL, не статична властивість рядка).
--
-- RLS/гранти НЕ змінюються — scenes_select/scenes_write (0001_init.sql,
-- 0027_archive_products.sql) предикати на РЯДОК (enrollment/is_teacher),
-- без переліку колонок, тож нова nullable-колонка автоматично читається/
-- пишеться тими самими правилами, що title/video_url/short_title (той
-- самий висновок, що вже був записаний у 0072).
--
-- duplicate_scene (0012, востаннє 0073_duplicate_scene_short_title.sql) —
-- CREATE OR REPLACE нижче копіює рядок 1:1 з 0073, додаючи thumbnail_url
-- ЛИШЕ в insert/select списки головного insert у scenes; сигнатура/
-- return type/language/security — без змін, решта тіла (task_groups,
-- scene_content_blocks, scene_links, tasks, scene_blocks) — слово в слово.
--
-- Відкат: alter table public.scenes drop column if exists thumbnail_url;
-- (duplicate_scene лишається на версії цієї міграції — окремий rollback
-- для функції не потрібен, зайва колонка в insert/select просто не
-- знайшла б джерела й упала б; якщо відкочуєте колонку, відкотіть разом
-- і функцію на тіло 0073).
-- ============================================================================
alter table public.scenes add column if not exists thumbnail_url text;

comment on column public.scenes.thumbnail_url is
  'Опціональна мініатюра сцени (R2, validateR2ImageUrl) для списку сцен на сторінці фільму; null = показувати номер сцени.';

create or replace function public.duplicate_scene(p_scene_id uuid)
returns uuid
language plpgsql
security invoker
as $$
declare
  v_new_scene_id uuid;
  v_product_id uuid;
  v_order_index integer;
  v_task record;
  v_new_task_id uuid;
  v_group record;
  v_new_group_id uuid;
  v_content_block record;
  v_new_content_block_id uuid;
begin
  select product_id into v_product_id from public.scenes where id = p_scene_id;
  if v_product_id is null then
    raise exception 'Сцену не знайдено';
  end if;

  select coalesce(max(order_index), 0) + 1 into v_order_index
  from public.scenes
  where product_id = v_product_id;

  -- thumbnail_url додано в обидва списки (insert/select) — єдина зміна
  -- проти 0073, решта рядка незмінна.
  insert into public.scenes (product_id, order_index, title, video_url, video_provider, subtitles, dialogue, short_title, thumbnail_url)
  select product_id, v_order_index, title || ' (копія)', video_url, video_provider, subtitles, dialogue, short_title, thumbnail_url
  from public.scenes
  where id = p_scene_id
  returning id into v_new_scene_id;

  create temporary table if not exists tmp_group_id_map (old_id uuid primary key, new_id uuid not null);
  truncate tmp_group_id_map;
  create temporary table if not exists tmp_content_block_id_map (old_id uuid primary key, new_id uuid not null);
  truncate tmp_content_block_id_map;

  for v_content_block in
    select * from public.scene_content_blocks where scene_id = p_scene_id
  loop
    insert into public.scene_content_blocks (
      scene_id, content_type, content_text, media_url, media_provider, subtitles, title, dialogue
    )
    values (
      v_new_scene_id, v_content_block.content_type, v_content_block.content_text,
      v_content_block.media_url, v_content_block.media_provider, v_content_block.subtitles,
      v_content_block.title, v_content_block.dialogue
    )
    returning id into v_new_content_block_id;

    insert into tmp_content_block_id_map values (v_content_block.id, v_new_content_block_id);
  end loop;

  for v_group in
    select * from public.task_groups where scene_id = p_scene_id or scene_content_block_id in (
      select old_id from tmp_content_block_id_map
    )
  loop
    insert into public.task_groups (
      product_id, scene_id, scene_content_block_id, content_type, content_text, media_url,
      media_provider, subtitles, points_mode, flat_points, title, order_index
    )
    values (
      v_group.product_id,
      case when v_group.scene_id is not null then v_new_scene_id else null end,
      (select new_id from tmp_content_block_id_map where old_id = v_group.scene_content_block_id),
      v_group.content_type, v_group.content_text,
      v_group.media_url, v_group.media_provider, v_group.subtitles, v_group.points_mode, v_group.flat_points,
      v_group.title, v_group.order_index
    )
    returning id into v_new_group_id;

    insert into tmp_group_id_map values (v_group.id, v_new_group_id);
  end loop;

  insert into public.scene_links (scene_id, platform, url, label, order_index, content_block_id)
  select
    v_new_scene_id, platform, url, label, order_index,
    (select new_id from tmp_content_block_id_map where old_id = scene_links.content_block_id)
  from public.scene_links
  where scene_id = p_scene_id;

  -- Задачі верхнього рівня сцени.
  for v_task in
    select * from public.tasks where scene_id = p_scene_id order by order_index
  loop
    insert into public.tasks (
      product_id, scene_id, task_group_id, type, title, order_index, config, image_url, audio_url,
      points_visible
    )
    values (
      v_task.product_id, v_new_scene_id,
      (select new_id from tmp_group_id_map where old_id = v_task.task_group_id),
      v_task.type, v_task.title, v_task.order_index, v_task.config, v_task.image_url, v_task.audio_url,
      v_task.points_visible
    )
    returning id into v_new_task_id;

    if v_task.type = 'game' then
      insert into public.games (task_id, provider, embed_url, game_type)
      select v_new_task_id, provider, embed_url, game_type
      from public.games
      where task_id = v_task.id;
    end if;
  end loop;

  -- Задачі-члени task_groups.
  for v_group in
    select old_id, new_id from tmp_group_id_map
  loop
    for v_task in
      select * from public.tasks where task_group_id = v_group.old_id order by order_index
    loop
      insert into public.tasks (
        product_id, task_group_id, type, title, order_index, config, image_url, audio_url, points_visible
      )
      values (
        v_task.product_id, v_group.new_id,
        v_task.type, v_task.title, v_task.order_index, v_task.config, v_task.image_url, v_task.audio_url,
        v_task.points_visible
      )
      returning id into v_new_task_id;

      if v_task.type = 'game' then
        insert into public.games (task_id, provider, embed_url, game_type)
        select v_new_task_id, provider, embed_url, game_type
        from public.games
        where task_id = v_task.id;
      end if;
    end loop;
  end loop;

  insert into public.scene_blocks (scene_id, block_type, position, ref_id)
  select
    v_new_scene_id, block_type, position,
    (select new_id from tmp_content_block_id_map where old_id = scene_blocks.ref_id)
  from public.scene_blocks
  where scene_id = p_scene_id;

  return v_new_scene_id;
end;
$$;

notify pgrst, 'reload schema';
