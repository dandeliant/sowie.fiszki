-- ═══════════════════════════════════════════════════════════════
--  Migracja #121 — 🔒 zdania, wskazówki i nagrania prywatnych podręczników
--
--  Powód (27.12.2026): #119 schowała słówka prywatnych podręczników, ale zdania
--  z luką, wskazówki, nagrania, obrazki, ćwiczenia z gramatyki, dialogi i notatki
--  do nich leżą w osobnych tabelach, które może czytać każdy, także bez logowania.
--  Od SW v1.336 zdania dodaje się wprost z edytora podręcznika, więc muszą być
--  tak samo prywatne jak słówka.
--
--  Co robi:
--    1. sf_private.hidden_books() — podręczniki z bazy, których zalogowany NIE może
--       widzieć (wg _admin_book_hidden z #119). Funkcja jest w osobnym schemacie,
--       niedostępnym przez /rest/v1/rpc — nikt nie pobierze listy nazw.
--    2. Do każdej tabeli dokłada politykę RESTRICTIVE „tylko odczyt”: wiersz ukrytego
--       podręcznika jest niewidoczny. Dotychczasowe polityki zostają bez zmian,
--       a podręczniki z data.js i zwykłe podręczniki admina działają jak dotąd.
--
--  Bez migracji aplikacja działa tak samo, tylko te dane są publiczne.
--  Wymaga: #119 (private-admin-books.sql). Idempotentna.
-- ═══════════════════════════════════════════════════════════════

do $$ begin
  if to_regprocedure('public._admin_book_hidden(text)') is null then
    raise exception 'Najpierw uruchom migrację #119 (private-admin-books.sql).';
  end if;
end $$;

create schema if not exists sf_private;
grant usage on schema sf_private to anon, authenticated;

create or replace function sf_private.hidden_books()
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(b.book_id), '{}'::text[]) from public.admin_books b where public._admin_book_hidden(b.book_id);
$$;
revoke all on function sf_private.hidden_books() from public;
-- polityki liczą się z uprawnieniami czytającego, dlatego także anon
grant execute on function sf_private.hidden_books() to anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['word_sentences', 'word_contexts', 'word_hints', 'word_audio', 'dictionary_words', 'grammar_sets', 'dialogs', 'book_notes'] loop
    -- tylko istniejące tabele z kolumną book_id i włączonym RLS (włączenie RLS bez innych polityk odcięłoby dane wszystkim)
    if exists (select 1 from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attname = 'book_id' and not a.attisdropped
               where c.oid = to_regclass('public.' || t) and c.relrowsecurity) then
      execute format('drop policy if exists %I on public.%I', t || '_hidden_books', t);
      -- (select …) = lista liczona raz na zapytanie, nie przy każdym wierszu
      execute format('create policy %I on public.%I as restrictive for select using (book_id is null or not (book_id = any ((select sf_private.hidden_books())::text[])))', t || '_hidden_books', t);
    end if;
  end loop;
end $$;

-- Wynik: przy każdej tabeli powinno być „✅ chroniona”
select x.t as tabela,
       case when to_regclass('public.' || x.t) is null then '➖ nie ma tej tabeli'
            when exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = x.t and p.policyname = x.t || '_hidden_books') then '✅ chroniona'
            else '⚠️ RLS wyłączone — tabela dalej publiczna, napisz do Claude' end as stan
from unnest(array['word_sentences', 'word_contexts', 'word_hints', 'word_audio', 'dictionary_words', 'grammar_sets', 'dialogs', 'book_notes']) x(t);
