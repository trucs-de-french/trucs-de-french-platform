-- ============================================================================
-- delf_tests: студентська select-політика — задача "make DELF test
-- publishing really gate the student UI". До цієї міграції delf_tests мала
-- лише teacher-select (0035_delf_test_published.sql, навмисно: "немає
-- select-політики для студентів") — під anon/authenticated-ключем студент
-- отримував 0 рядків для БУДЬ-ЯКОГО тесту, тож UI не міг звірятись із
-- is_published узагалі (delf-test-grid.tsx використовував лише "чи є
-- контент" як проксі).
--
-- Нова політика ДОДАЄТЬСЯ поряд із teacher-політикою (0035), не замінює її —
-- кілька permissive select-політик на одній таблиці об'єднуються через OR,
-- тож teacher()-доступ лишається без змін. Умова enrollment — дослівне
-- дзеркало tasks_select (0001_init.sql): активний enrollment на той самий
-- product_id, плюс is_published = true (студент бачить лише ОПУБЛІКОВАНИЙ
-- тест, на відміну від вчителя, що бачить усі).
--
-- drop policy if exists перед create — безпечно запускати повторно.
-- ============================================================================

drop policy if exists "delf_tests_select_student" on public.delf_tests;

create policy "delf_tests_select_student" on public.delf_tests for select
  using (
    is_published = true
    and exists (
      select 1 from public.enrollments e
      where e.product_id = delf_tests.product_id
        and e.user_id = auth.uid()
        and e.status = 'active'
    )
  );
