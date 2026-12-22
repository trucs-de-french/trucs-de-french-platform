-- ============================================================================
-- "Мій словник" — опційне монолінгвальне тлумачення слова (окремо від
-- translation): студент може вставити текст статті з Larousse/Le Robert чи
-- написати власне пояснення. FR-інтерфейс (де показуються саме ці два
-- словники замість Reverso/Google Translate) дозволяє зберегти слово ЛИШЕ
-- з definition, без translation — обидва поля лишаються незалежно
-- опційними, той самий принцип, що вже є для translation/note/context_*
-- (0069_saved_words.sql).
--
-- Існуючі RLS-політики (saved_words_select_own/insert_own/update_own/
-- delete_own) — рядкові (USING/WITH CHECK на user_id), не колонкові, тож
-- одразу покривають і цю нову колонку без змін. Те саме для table-level
-- grant select/insert/update/delete на authenticated/service_role —
-- PostgreSQL грант на рівні таблиці завжди охоплює всі її колонки, нову
-- включно, без додаткового grant.
--
-- Відкат:
--   alter table public.saved_words drop column definition;
-- ============================================================================

alter table public.saved_words
  add column definition text check (definition is null or char_length(definition) <= 2000);

notify pgrst, 'reload schema';
