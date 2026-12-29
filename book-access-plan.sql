-- ═══════════════════════════════════════════════════════════════
--  Migracja #123 — 🔓 podział dostępu do podręczników
--
--  Powód (27.12.2026): nowe zasady, kto widzi który podręcznik:
--    • Klasa 1–8                       — każdy, także bez logowania,
--    • liczebniki, zaimki, czasowniki nieregularne, Français — Free po zalogowaniu,
--    • kursy tematyczne i egzamin      — Premium,
--    • słówka do podręczników wydawnictw — nauczyciel z Premium wszystkie,
--      uczeń i opiekun tylko te, które ktoś im przydzielił,
--    • „Angielski MW” i „Konkursy (advanced)” — prywatne: administrator i przydzieleni.
--  Zasady domyślne są w aplikacji (data.js, bookDefaultAccess — SW v1.342). Ta migracja
--  poprawia to, co jest ustawione ręcznie w bazie.
--
--  Co robi:
--    1. Kto uczy się już z pięciu podręczników, które dotąd widział każdy (link5, link6,
--       repetytoriumSP7, repetytoriumSP8, goldExperienceA2), dostaje je przydzielone na
--       stałe — nikt nie traci podręcznika ani postępów.
--    2. Jedenaście podręczników wydawnictw: widzi nauczyciel (Premium). Dotyczy tylko
--       podręczników ukrytych dziś przed wszystkimi albo bez ustawienia — jeśli
--       w „🔓 Dostęp → ⚙️ Globalnie” ustawisz coś innego, ponowne uruchomienie tego nie zmieni.
--    3. „Angielski MW” (michalina) i „Konkursy (advanced)” (konkursy) → 🔒 Prywatny.
--
--  Bez migracji aplikacja działa, ale: sześć podręczników (np. tiger1, kidscan1) dalej jest
--  ukrytych przed nauczycielami, a dwa prywatne można odczytać z bazy bez logowania.
--  Wymaga: #27 (book-access-overrides.sql), #119 (private-admin-books.sql) i — żeby schować
--  także zdania i nagrania prywatnych podręczników — #121. Idempotentna.
-- ═══════════════════════════════════════════════════════════════

do $$ begin
  if to_regclass('public.book_access_overrides') is null then
    raise exception 'Najpierw uruchom migrację #27 (book-access-overrides.sql).';
  end if;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'admin_books' and column_name = 'is_private') then
    raise exception 'Najpierw uruchom migrację #119 (private-admin-books.sql).';
  end if;
end $$;

-- ── 1. kto już się uczy, zachowuje podręcznik (administrator i tak widzi wszystkie).
--       Tylko przy pierwszym uruchomieniu — gdy podręcznik nie ma jeszcze ustawienia dostępu;
--       później przydziałem rządzi nauczyciel i cofnięty podręcznik nie wraca. ──
insert into public.user_books (user_id, book_id)
select distinct up.user_id, up.book_key
  from public.unit_progress up
  join public.profiles p on p.id = up.user_id
 where up.book_key in ('link5', 'link6', 'repetytoriumSP7', 'repetytoriumSP8', 'goldExperienceA2')
   and coalesce(p.is_admin, false) = false
   and not exists (select 1 from public.book_access_overrides o where o.book_id = up.book_key)
   and not exists (select 1 from public.user_books ub where ub.user_id = up.user_id and ub.book_id = up.book_key);

-- ── 2. podręczniki wydawnictw: nauczyciel z Premium, uczeń i opiekun po przydzieleniu ──
insert into public.book_access_overrides as o
  (book_id, visible_to_guest, visible_to_student, visible_to_teacher, visible_to_parent, tier)
select b, false, false, true, false, 'premium'
  from unnest(array['link5', 'link6', 'link7', 'link8', 'repetytoriumSP7', 'repetytoriumSP8', 'goldExperienceA2',
                    'kidscan1', 'tiger1', 'superheroes2', 'superheroes3']) as b
on conflict (book_id) do update
   set visible_to_teacher = true, tier = 'premium', updated_at = now()
 where not (o.visible_to_guest or o.visible_to_student or o.visible_to_teacher or o.visible_to_parent);

-- ── 3. prywatne podręczniki administratora ──
update public.admin_books set is_private = true
 where book_id in ('michalina', 'konkursy') and not is_private;

-- Wynik: 11 podręczników „👩‍🏫 nauczyciel (Premium)” i 2 × „🔒 prywatny”;
-- „przydzielony” = ile osób ma teraz ten podręcznik przydzielony.
select o.book_id as podrecznik,
       case when o.visible_to_guest or o.visible_to_student or o.visible_to_parent then '⚙️ ustawione ręcznie'
            when o.visible_to_teacher and o.tier = 'premium' then '👩‍🏫 nauczyciel (Premium)'
            when o.visible_to_teacher then '👩‍🏫 nauczyciel (Free)' else '👑 tylko administrator i przydzieleni' end as kto_widzi,
       (select count(*) from public.user_books ub where ub.book_id = o.book_id) as przydzielony
  from public.book_access_overrides o
 where not exists (select 1 from public.admin_books b where b.book_id = o.book_id and b.is_private)
union all
select b.book_id, '🔒 prywatny (' || b.name || ')', (select count(*) from public.user_books ub where ub.book_id = b.book_id)
  from public.admin_books b where b.is_private
 order by 2, 1;
