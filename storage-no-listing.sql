-- ═══════════════════════════════════════════════════════════════
--  Migracja #122 — 🔒 lista obrazków i nagrań nie dla wszystkich
--
--  Powód (27.12.2026): zasobniki „dict-images” (obrazki słówek) i „word-audio”
--  (nagrania) mają politykę „każdy czyta”, więc każdy, także bez logowania, mógł
--  pobrać LISTĘ plików razem z obrazkami do prywatnych podręczników. Od SW v1.339
--  można wczytać prywatny podręcznik z obrazkami, więc lista musi być zamknięta.
--
--  Co robi: listę plików widzi tylko ten, kto może edytować dany podręcznik (admin,
--  a nauczyciel we własnym) — sprawdza to _can_edit_book_content z #77. Obrazki
--  i nagrania w aplikacji działają jak dotąd: zasobniki zostają publiczne, a plik
--  otwiera się po dokładnym adresie (adresy prywatnych podręczników chroni #121).
--
--  Wymaga: #77 (book-content-write-scope.sql). Idempotentna.
--  Ponowne uruchomienie #28 (add-word-audio.sql) albo #57 (dictionary-images-schema.sql)
--  przywraca publiczną listę — potem uruchom #122.
-- ═══════════════════════════════════════════════════════════════

do $$ begin
  if to_regprocedure('public._can_edit_book_content(text)') is null then
    raise exception 'Najpierw uruchom migrację #77 (book-content-write-scope.sql).';
  end if;
end $$;

drop policy if exists "di_storage_select_all" on storage.objects;
drop policy if exists "di_storage_select_own_book" on storage.objects;
create policy "di_storage_select_own_book" on storage.objects for select to authenticated
  using (bucket_id = 'dict-images' and public._can_edit_book_content(split_part(name, '/', 1)));

drop policy if exists "wa_storage_select_all" on storage.objects;
drop policy if exists "wa_storage_select_own_book" on storage.objects;
create policy "wa_storage_select_own_book" on storage.objects for select to authenticated
  using (bucket_id = 'word-audio' and public._can_edit_book_content(split_part(name, '/', 1)));

-- Wynik: przy obu powinno być „✅ zamknięta”
select x.b as zasobnik,
       case when exists (select 1 from pg_policies p where p.schemaname = 'storage' and p.tablename = 'objects' and p.policyname = x.p || '_select_all') then '❌ dalej publiczna'
            when exists (select 1 from pg_policies p where p.schemaname = 'storage' and p.tablename = 'objects' and p.policyname = x.p || '_select_own_book') then '✅ zamknięta'
            else '⚠️ brak polityki' end as lista_plikow
from (values ('dict-images', 'di_storage'), ('word-audio', 'wa_storage')) x(b, p);
