-- Esquema de Beatles Games (ya aplicado en el proyecto Supabase "Beatles Games")

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (char_length(username) between 3 and 24),
  avatar_url text,
  favorite_song_id bigint,
  favorite_album text,
  points_total integer not null default 0,
  points_facil integer not null default 0,
  points_medio integer not null default 0,
  points_dificil integer not null default 0,
  points_buff integer not null default 0,
  wins integer not null default 0,
  created_at timestamptz not null default now()
);
create index profiles_points_total_idx on public.profiles (points_total desc);
create index profiles_points_facil_idx on public.profiles (points_facil desc);
create index profiles_points_medio_idx on public.profiles (points_medio desc);
create index profiles_points_dificil_idx on public.profiles (points_dificil desc);
create index profiles_points_buff_idx on public.profiles (points_buff desc);

alter table public.profiles enable row level security;
create policy "Perfiles visibles para todos" on public.profiles
  for select to anon, authenticated using (true);
create policy "Cada usuario edita su perfil" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
-- Solo campos personales editables; los puntos solo los cambia record_win()
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (username, avatar_url, favorite_song_id, favorite_album) on public.profiles to authenticated;

create table public.plays (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  game text not null default 'adivina-la-cancion',
  mode text not null check (mode in ('facil','medio','dificil','buff')),
  song_id bigint not null,
  points integer not null,
  created_at timestamptz not null default now()
);
create index plays_user_created_idx on public.plays (user_id, created_at desc);
alter table public.plays enable row level security;
create policy "Cada usuario ve sus partidas" on public.plays
  for select to authenticated using ((select auth.uid()) = user_id);
revoke insert, update, delete on public.plays from anon, authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare base text; candidate text; n int := 0;
begin
  base := coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), split_part(new.email, '@', 1));
  base := left(regexp_replace(base, '[^A-Za-z0-9_\.\- ]', '', 'g'), 20);
  if char_length(base) < 3 then base := 'beatle' || base; end if;
  candidate := base;
  while exists (select 1 from public.profiles where lower(username) = lower(candidate)) loop
    n := n + 1; candidate := base || n::text;
  end loop;
  insert into public.profiles (id, username) values (new.id, candidate);
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.record_win(p_mode text, p_song_id bigint)
returns integer language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); pts int; last_at timestamptz;
begin
  if uid is null then raise exception 'Debes iniciar sesión'; end if;
  pts := case p_mode when 'facil' then 10 when 'medio' then 25 when 'dificil' then 50 when 'buff' then 100 else null end;
  if pts is null then raise exception 'Modo inválido'; end if;
  select max(created_at) into last_at from public.plays where user_id = uid;
  if last_at is not null and last_at > now() - interval '3 seconds' then raise exception 'Demasiado rápido'; end if;
  insert into public.plays (user_id, mode, song_id, points) values (uid, p_mode, p_song_id, pts);
  update public.profiles set
    points_total = points_total + pts,
    points_facil = points_facil + case when p_mode = 'facil' then pts else 0 end,
    points_medio = points_medio + case when p_mode = 'medio' then pts else 0 end,
    points_dificil = points_dificil + case when p_mode = 'dificil' then pts else 0 end,
    points_buff = points_buff + case when p_mode = 'buff' then pts else 0 end,
    wins = wins + 1
  where id = uid;
  return pts;
end; $$;
revoke execute on function public.record_win(text, bigint) from public, anon;
grant execute on function public.record_win(text, bigint) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png','image/jpeg','image/webp','image/gif']);
create policy "Subir avatar propio" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Actualizar avatar propio" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Borrar avatar propio" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);


-- ============ Contrarreloj (migración "contrarreloj") ============
alter table public.profiles
  add column points_contrarreloj integer not null default 0,
  add column best_contrarreloj integer not null default 0;
create index profiles_points_contrarreloj_idx on public.profiles (points_contrarreloj desc);

create or replace function public.mode_points(p_mode text)
returns integer language sql immutable set search_path = '' as $$
  select case p_mode when 'facil' then 10 when 'medio' then 25 when 'dificil' then 50 when 'buff' then 100 else null end;
$$;

create table public.timeattack_runs (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null check (mode in ('facil','medio','dificil','buff')),
  duration_s integer not null check (duration_s in (60, 120, 180)),
  hits integer not null default 0,
  points integer not null default 0,
  songs bigint[] not null default '{}',
  started_at timestamptz not null default now(),
  last_hit_at timestamptz
);
create index timeattack_runs_points_idx on public.timeattack_runs (points desc) where points > 0;
create index timeattack_runs_user_idx on public.timeattack_runs (user_id, started_at desc);
alter table public.timeattack_runs enable row level security;
create policy "Partidas contrarreloj visibles" on public.timeattack_runs for select to anon, authenticated using (true);
revoke insert, update, delete on public.timeattack_runs from anon, authenticated;
revoke select on public.timeattack_runs from anon, authenticated;
grant select (id, user_id, mode, duration_s, hits, points, started_at) on public.timeattack_runs to anon, authenticated;

-- start_timeattack(mode, duration): crea la partida (máx. 1 cada 5 s)
-- timeattack_hit(run_id, song_id): suma un acierto si no se acabó el tiempo (+10 s de margen),
--   con ≥1 s entre aciertos y sin repetir canción; actualiza los puntos del perfil.
-- (cuerpo completo en el historial de migraciones de Supabase)


-- ============ Trivia (migraciones "trivia" y "trivia_seed") ============
-- profiles: + points_trivia, best_trivia
-- trivia_questions: banco de preguntas (sin acceso directo para anon/authenticated; el contenido no se publica en el repo)
-- trivia_runs: partidas de 10 preguntas (user_id null = partida sin cuenta, no suma puntos)
-- start_trivia(mode, seen bigint[] default '{}') -> { run_id, questions[{id, question, options}] }   (sin respuestas)
--   (migración "trivia_no_repeat") elige primero preguntas nunca vistas: historial de trivia_runs de la cuenta
--   + ids vistos que envía el navegador; si ya vio todas, las que vio hace más tiempo.
-- ============ Completa la letra (migración "letras") ============
-- profiles: + points_letras, best_letras ; extensión fuzzystrmatch (levenshtein)
-- lyrics_runs: una ronda = palabras ocultas (answers) de un fragmento; sin acceso directo para anon/authenticated
--   (las crea la Edge Function "lyrics" con la service role; ver supabase/functions/lyrics/index.ts)
-- answer_lyrics(run_id, answers text[]) -> { results[], solution[], correct, total, points, late, perfect }
--   puntos por palabra: facil 3, medio 5, dificil 6, buff 8; +50% si todo correcto; ×1,5 con reloj (0 si llega tarde)
-- ============ Adivina por la letra (migración "adivina_letra") ============
-- lyrics_runs: + kind ('fill' | 'guess'), attempts, accept_ids (otras versiones de la misma canción)
--   en rondas 'guess', answers = versos de pista que se revelan con cada fallo
-- profiles: + points_lguess, hits_lguess
-- guess_lyrics(run_id, song_id) -> { correct, done, points, attempts, late, next_line, song_id }
--   song_id null = rendirse / tiempo agotado; 3 intentos; puntos facil 10, medio 25, dificil 50, buff 100
--   × 1 / 0,6 / 0,3 según el intento; ×1,5 con reloj
--
-- answer_trivia(run_id, pos, choice) -> { correct, answer, fact, points, run_points, run_correct }

-- ============ Amigos y chat (migración "amigos_chat") ============
-- friendships(requester, addressee, status pending|accepted) · un par único sin importar el orden
-- conversations(user_a < user_b, status pending|accepted|declined, requested_by, read_a, read_b)
-- messages(conversation_id, sender, body 1..500) · en la publicación supabase_realtime
-- RLS: solo lectura para los participantes; escrituras únicamente vía RPC:
--   send_friend_request(user) · respond_friend_request(id, accept) · remove_friend(user)
--   send_message(user, body): entre amigos directo; si no, crea solicitud de chat (máx. 3 mensajes)
--   respond_chat(conv, accept) · mark_chat_read(conv) · get_social() · social_counts() · friend_status(a, b)