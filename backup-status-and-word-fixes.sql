-- ═══════════════════════════════════════════════════════════════
--  Migracja #124 — 💾 stan kopii zapasowej, ✉️ wiadomości do klasy
--                  i poprawione polskie słówka
--
--  Powód (28.12.2026):
--    1. Skrypt kopii zapasowej zapisuje w bazie datę ostatniej PEŁNEJ kopii, a panel
--       administratora ostrzega, gdy kopia jest starsza niż 8 dni (tabela app_status).
--    2. ✉️ Wiadomość można wysłać do kilku zaznaczonych uczniów naraz — dotychczasowy limit
--       30 wiadomości na 10 minut nie wystarczał na jedną klasę. Teraz 150 na 10 minut.
--       Wiadomość do swojego dziecka może też wysłać opiekun („Przypomnij” w Nieaktywnych).
--    3. W data.js poprawiono polskie słowa (literówki, wieloznaczne tłumaczenia). Zdania,
--       wskazówki, nagrania i obrazki są w bazie zapisane pod polskim słowem — tu przechodzą
--       pod poprawioną wersję. Postęp uczniów jest bezpieczny (zapisany pod numerem słówka).
--
--  Bez migracji aplikacja działa: nie ma ostrzeżenia o kopii, wiadomość do klasy dojdzie do
--  pierwszych 30 osób (reszta po kilku minutach), a przy poprawionych słówkach może brakować
--  zdania albo nagrania z bazy. Wymaga: #20, #87. Idempotentna.
-- ═══════════════════════════════════════════════════════════════

-- ── 1. Stan aplikacji (na razie tylko 'backup') ──
create table if not exists public.app_status (
  key        text primary key,
  value      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.app_status enable row level security;
drop policy if exists "app_status: admin read" on public.app_status;
create policy "app_status: admin read" on public.app_status
  for select using (public._is_admin());
-- Zapisuje tylko skrypt kopii na komputerze administratora (service_role omija RLS).
revoke all on public.app_status from anon, authenticated;
grant select on public.app_status to authenticated;

-- ── 2. Wiadomość do ucznia: nauczyciel tego ucznia, administrator albo jego opiekun ──
create or replace function public.teacher_message_send(p_to uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me   uuid := auth.uid();
  v_body text;
  v_name text;
  v_id   uuid;
begin
  if v_me is null then raise exception 'Musisz być zalogowany.'; end if;
  if p_to is null or p_to = v_me then raise exception 'Wybierz ucznia, do którego chcesz napisać.'; end if;
  if not (public._is_teacher_of(p_to) or public._is_parent_of(p_to)) then
    raise exception 'Wiadomość możesz wysłać tylko swojemu uczniowi albo dziecku.';
  end if;
  -- bez znaków sterujących (poza nową linią), bez spacji na brzegach
  v_body := btrim(regexp_replace(coalesce(p_body, ''), '[\x01-\x09\x0B\x0C\x0E-\x1F\x7F]', '', 'g'));
  if char_length(v_body) < 1 then raise exception 'Wpisz treść wiadomości.'; end if;
  if char_length(v_body) > 500 then raise exception 'Wiadomość może mieć najwyżej 500 znaków.'; end if;
  if (select count(*) from public.teacher_messages
       where sender_id = v_me and created_at > now() - interval '10 minutes') >= 150 then
    raise exception 'Wysłano już dużo wiadomości — odczekaj kilka minut.';
  end if;
  if (select count(*) from public.teacher_messages
       where sender_id = v_me and recipient_id = p_to and created_at > now() - interval '1 minute') >= 5 then
    raise exception 'Do tego ucznia wysłano już kilka wiadomości — odczekaj minutę.';
  end if;
  select left(coalesce(nullif(btrim(to_jsonb(p)->>'nickname'), ''), p.username, 'Nauczyciel'), 40)
    into v_name from public.profiles p where p.id = v_me;
  -- sprzątanie: wiadomości starsze niż 30 dni (indeks po created_at)
  delete from public.teacher_messages where created_at < now() - interval '30 days';
  insert into public.teacher_messages (sender_id, recipient_id, sender_name, body)
  values (v_me, p_to, coalesce(v_name, 'Nauczyciel'), v_body)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.teacher_message_send(uuid, text) from public, anon;
grant execute on function public.teacher_message_send(uuid, text) to authenticated;

-- ── 3. Poprawione polskie słówka: dane zapisane pod starym słowem → pod nowe ──
create temporary table if not exists _pl_fix (book_id text, unit_key text, old_pl text, new_pl text, keep_old boolean);
truncate _pl_fix;
-- keep_old = to samo stare słowo jest nadal w innym rozdziale podręcznika (wtedy kopia zamiast przeniesienia)
insert into _pl_fix values
  ('klasa2', 'unit8', 'światła uliczne', 'światła (na skrzyżowaniu)', false),
  ('klasa7', 'unit2', 'uwaga', 'uwaga (w dzienniczku)', false),
  ('klasa8', 'unit1', 'hipoteka', 'kredyt hipoteczny', false),
  ('klasa8', 'unit1', 'wynajem', 'czynsz (za wynajem)', false),
  ('klasa8', 'unit1', 'czynsz', 'miesięczny czynsz', false),
  ('klasa5', 'unit6', 'jadowity, trujący', 'trujący', false),
  ('top1000En', 'unit10', 'drogi, jeleń', 'drogi, kochany', false),
  ('top1000En', 'unit10', 'wełna, bawełna', 'bawełna', false),
  ('top1000En', 'unit3', 'leżał (czas przeszły lay)', 'leżał (czas przeszły od lie); kłaść', false),
  ('top1000En', 'unit2', 'mieć', 'ma (on, ona, ono)', true),
  ('top1000En', 'unit2', 'móc', 'mógł, potrafił (czas przeszły od can); mógłby', true),
  ('top1000En', 'unit2', 'mężczyzna, człowiek', 'mężczyźni, ludzie', false),
  ('top1000En', 'unit2', 'ich', 'ich, im, nich', true),
  ('top1000En', 'unit5', 'zamiast kogoś', 'zamiast (tego)', false),
  ('top1000En', 'unit4', 'zawsze, kiedykolwiek', 'kiedykolwiek', false),
  ('top1000En', 'unit6', 'podnosić', 'wybierać, zrywać', false),
  ('top1000En', 'unit6', 'sprawa, material, mieć znaczenie', 'sprawa, materia, mieć znaczenie', false),
  ('top1000En', 'unit6', 'teraźniejszy, obecny, present', 'teraźniejszy, obecny; prezent', false),
  ('top1000En', 'unit7', 'udowadniać, dowód', 'udowadniać', false),
  ('top1000En', 'unit10', 'nagły', 'natychmiastowy', true),
  ('top1000En', 'unit10', 'wejście, wchodzić', 'wchodzić, wprowadzać (dane)', false),
  ('top1000En', 'unit2', 'jedzenia, pokarm', 'jedzenie, pokarm', false),
  ('top1000En', 'unit2', 'odpowiedz, odpowiadać', 'odpowiedź, odpowiadać', false),
  ('top1000En', 'unit2', 'stosować sie do, iść za, śledzić', 'stosować się do, iść za, śledzić', false),
  ('top1000En', 'unit2', 'o, okolo', 'o, około', false),
  ('top1000En', 'unit2', 'obraz, wyobrażac', 'obraz, wyobrażać sobie', false),
  ('top1000En', 'unit2', 'studiować, uczyć sie', 'studiować, uczyć się', false),
  ('top1000En', 'unit2', 'dzwonić, nazywac, rozmowa tel', 'dzwonić, nazywać, rozmowa telefoniczna', false),
  ('top1000En', 'unit2', 'pozwolic, wynajmować', 'pozwolić, wynajmować', false),
  ('top1000En', 'unit4', 'zawierac', 'zawierać', false),
  ('top1000En', 'unit6', 'brać pod uwage, rozważać', 'brać pod uwagę, rozważać', false),
  ('top1000En', 'unit7', 'nadzieja, mieć nadzieje', 'nadzieja, mieć nadzieję', false),
  ('top1000En', 'unit4', 'opuścić. wychodzić, zostawiać', 'opuścić, wychodzić, zostawiać', false),
  ('top1000En', 'unit9', 'operować działać, obsługiwać', 'operować, działać, obsługiwać', false),
  ('top1000En', 'unit10', 'opłata, pobierać, oskarżenia', 'opłata, pobierać, oskarżenie', false),
  ('top1000En', 'unit3', 'kierunku, do, ku', 'w kierunku, ku', false),
  ('top1000En', 'unit1', 'był (przed spółgłoską)', 'był, była, było', false),
  ('together6', 'unit3', 'Dziękuję, że przyeszłeś/przyszłaś.', 'Dziękuję, że przyszedłeś / przyszłaś.', false),
  ('together6', 'unit1', 'semestr/semestry', 'semestr', false),
  ('together6', 'unit5', 'lekarstwa', 'środki medyczne', false),
  ('together6', 'unit4', 'cały / cała zmokłem / zmokłam', 'Cały zmokłem! / Cała zmokłam!', false),
  ('together6', 'unit4', 'byłem / byłam przerażony / przerażona', 'Byłem przerażony! / Byłam przerażona!', false),
  ('together6', 'unit8', 'Mam dość tego deszczu.', 'Mam dość tej pogody.', false),
  ('together7', 'unit6', 'dobry słuchacz', 'świetny słuchacz', false),
  ('stepsplus4', 'unit3', 'jakiś / żadny', 'jakiś / żaden', false),
  ('stepsplus4', 'unit6', 'codziennie', 'codzienny', false),
  ('stepsplus4', 'unit7', 'na czas / po południu', 'po południu', false),
  ('stepsplus4', 'unit7', 'wynieść śmiecie', 'wynieść śmieci', false),
  ('stepsplus4', 'unit7', 'garderoba', 'szafa (na ubrania)', false),
  ('stepsplus4', 'unit8', 'iść źle', 'pójść nie tak', false),
  ('stepsplus4', 'unit4', 'skakać (krótko)', 'podskakiwać, skakać na jednej nodze', false),
  ('stepsplus5', 'unit2', 'ogromny', 'duży', true),
  ('stepsplus5', 'unit7', 'historia, opowiadanie', 'historia (dzieje, przedmiot)', false),
  ('stepsplus5', 'unit2', 'portiernia', 'recepcja', false),
  ('tiger1', 'unit2', 'słyszeć', 'słuchać', false),
  ('tiger1', 'unit2', 'smakować', 'czuć smak, próbować', false),
  ('joinbugsteam1', 'unit3', 'Smakuję ustami.', 'Czuję smak ustami.', false),
  ('bugsteam2', 'unit3', 'Jest w, na pudełku', 'Jest na pudełku.', false),
  ('bugsteam2', 'unit4', 'przeziębiony', 'zmarznięty', false),
  ('superheroes2', 'unit1', 'Przepraszam. Gdzie jest klasa; sala lekcyjna? Jest po lewej stronie.', 'Przepraszam. Gdzie jest klasa? Jest po lewej stronie.', false),
  ('superheroes2', 'unit1', 'Czy potrafisz mówić; rozmawiać?', 'Czy potrafisz mówić?', false),
  ('superheroes2', 'unit1', 'Potrafię mówić; rozmawiać.', 'Potrafię mówić.', false),
  ('superheroes2', 'unit1', 'Nie potrafię mówić; rozmawiać.', 'Nie potrafię mówić.', false),
  ('superheroes2', 'unit2', 'Jestem rozzłoszczony; wściekły, gniewny.', 'Jestem zły.', false),
  ('superheroes2', 'unit2', 'Nie jestem rozzłoszczony; wściekły, gniewny.', 'Nie jestem zły.', false),
  ('superheroes2', 'unit2', 'Czy jesteś rozzłoszczony; wściekły, gniewny?', 'Czy jesteś zły?', false),
  ('stayBrainy4', 'unit7', 'Jest w pół do jedenastej.', 'Jest wpół do jedenastej.', false),
  ('stayBrainy4', 'unit6', 'Chipsy są niezdrowe.', 'Frytki są niezdrowe.', false),
  ('brainy6', 'unit5', 'mikser', 'blender', false),
  ('brainy6', 'unit5', 'pieczony łosoś', 'stek z łososia', false),
  ('brainy6', 'unit8', 'zeszły tydzień', 'w zeszłym tygodniu', false),
  ('brainy7', 'unit2', 'Wczoraj straciłem zegarek.', 'Wczoraj zgubiłem zegarek.', false),
  ('brainy7', 'unit2', 'dżinsowa', 'dżinsowy, dżins', false),
  ('brainy7', 'unit4', 'bad - worse - the worst', 'zły – gorszy – najgorszy', false),
  ('brainy7', 'unit4', 'good - better - the best', 'dobry – lepszy – najlepszy', false),
  ('brainy7', 'unit4', 'far - further - the furthest', 'daleki – dalszy – najdalszy', false),
  ('brainy7', 'unit8', 'Jakieś przystawki?', 'Jakieś dodatki?', false),
  ('goldExperienceA2', 'unit9', 'boleć głowa', 'mieć ból głowy', false),
  ('goldExperienceA2', 'unit9', 'boleć brzuch', 'mieć ból brzucha', false),
  ('goldExperienceA2', 'unit9', 'boleć ząb', 'mieć ból zęba', false),
  ('link5', 'unit5', 'oddział ratunkowy', 'ośrodek ratowania zwierząt', false),
  ('link5', 'unit5', 'plansza z motylami', 'plansza, tabela, wykres', false),
  ('link5', 'unit3', 'cukiernia', 'sklep ze słodyczami', false),
  ('link8', 'unit1', 'w dodatku do', 'oprócz', false),
  ('link8', 'unit1', 'polubić', 'mieć ochotę na; podkochiwać się w', false),
  ('link8', 'unit1', 'koniecznie', 'konieczny', false),
  ('link8', 'unit6', 'budownictwo', 'ceglany mur, cegły', false),
  ('link8', 'unit2', 'prześwietlenie', 'skan, badanie obrazowe', false),
  ('link8', 'unit3', 'przenośny', 'przenośny (o znaczeniu)', false),
  ('egzamin8_vocab', 'unit1', 'jakuzzi', 'jacuzzi', false),
  ('egzamin8_vocab', 'unit1', 'zwichnąć', 'skręcić (np. kostkę)', false),
  ('egzamin8_vocab', 'unit1', 'serwis z transmisjami na żywo', 'serwis streamingowy', false),
  ('egzamin8_vocab', 'unit1', 'ćwiczyć', 'ćwiczenie, praktyka', true),
  ('newpassword', 'unit2', 'rugbysta, rugbystka', 'rugbista, rugbistka', false),
  ('newpassword', 'unit3', 'czysty', 'schludny, posprzątany', true),
  ('newpassword', 'unit3', 'brudny', 'nieposprzątany', false),
  ('newpassword', 'unit7', 'niekontrolowany ogień', 'pożar (lasu, łąki)', false),
  ('newpassword', 'unit4', 'pisanie ręczne', 'pismo odręczne, charakter pisma', false),
  ('newpasswordb1plus', 'unit5', 'twardy', 'twardy (np. o mięsie)', false),
  ('newpasswordb1plus', 'unit8', 'przelew', 'przelew (rzeczownik)', false),
  ('newpasswordb1plus', 'unit8', 'przelewać', 'przelewać (czasownik)', false),
  ('idioms', 'unit1', 'upiec dwie pieczenie na ogniu', 'upiec dwie pieczenie na jednym ogniu', false),
  ('englishA1', 'unit4', 'zasilanie', 'zasilanie bateryjne', false),
  ('englishA1', 'unit3', 'być mi przykro', 'przepraszać; być przykro (komuś)', false),
  ('englishA2', 'unit6', 'pieczeń z kurczaka', 'zapiekanka z kurczakiem (w cieście)', false),
  ('impulse2', 'unit7', 'broda', 'podbródek', true),
  ('impulse2', 'unit2', 'borówka amerykańska', 'borówki amerykańskie', false);

do $$
declare
  t text;
  r record;
begin
  for r in select * from _pl_fix loop
    -- zdania i wskazówki: klucz (book_id, word_pl)
    foreach t in array array['word_sentences', 'word_hints'] loop
      if to_regclass('public.' || t) is null then continue; end if;
      if r.keep_old then
        execute format(case t
          when 'word_sentences' then 'insert into public.%1$I (book_id, word_pl, sentence_pl, sentence_target) select distinct on (book_id) book_id, $3, sentence_pl, sentence_target from public.%1$I s where book_id = $1 and word_pl = $2 and not exists (select 1 from public.%1$I n where n.book_id = $1 and n.word_pl = $3)'
          else 'insert into public.%1$I (book_id, word_pl, hint) select book_id, $3, hint from public.%1$I s where book_id = $1 and word_pl = $2 and not exists (select 1 from public.%1$I n where n.book_id = $1 and n.word_pl = $3)' end, t)
          using r.book_id, r.old_pl, r.new_pl;
      else
        execute format('update public.%1$I set word_pl = $3 where book_id = $1 and word_pl = $2 and not exists (select 1 from public.%1$I n where n.book_id = $1 and n.word_pl = $3)', t)
          using r.book_id, r.old_pl, r.new_pl;
      end if;
    end loop;
    -- zdania z luką: wiele wierszy na słowo
    if to_regclass('public.word_contexts') is not null and not r.keep_old
       and not exists (select 1 from public.word_contexts where book_id = r.book_id and word_pl = r.new_pl) then
      update public.word_contexts set word_pl = r.new_pl where book_id = r.book_id and word_pl = r.old_pl;
    end if;
    -- nagrania i obrazki: klucz z rozdziałem
    foreach t in array array['word_audio', 'dictionary_words'] loop
      if to_regclass('public.' || t) is null then continue; end if;
      execute format('update public.%1$I set word_pl = $4 where book_id = $1 and unit_key = $2 and word_pl = $3 and not exists (select 1 from public.%1$I n where n.book_id = $1 and n.unit_key = $2 and n.word_pl = $4)', t)
        using r.book_id, r.unit_key, r.old_pl, r.new_pl;
    end loop;
    -- poprawki administratora do słówka z data.js: dalej mają trafiać w to samo słówko
    if to_regclass('public.admin_words') is not null then
      update public.admin_words set original_pl = r.new_pl
       where book_id = r.book_id and unit_key = r.unit_key and original_pl = r.old_pl;
    end if;
  end loop;
end $$;
drop table if exists _pl_fix;

select 'OK — #124: stan kopii zapasowej, wiadomości do klasy, poprawione słówka' as status;
