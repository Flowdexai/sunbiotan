-- =============================================================================
-- Sunbiotan — Fase 5: contenido de la página de resultados (vídeos + fotos)
-- =============================================================================
-- Correr A MANO en el SQL editor de Supabase, DESPUÉS de rls_policies.sql
-- (usa public.is_admin(), definida ahí). No depende de fase3/fase4.
--
-- Idempotente: se puede volver a correr. El seed usa on conflict (file) do
-- nothing, así que no pisa cambios hechos desde el panel.
--
-- Escritura: SOLO desde las rutas /api/admin/resultados/* con service role
-- (ignora RLS). No hay policy de INSERT/UPDATE/DELETE: ni la anon key ni un
-- usuario autenticado pueden escribir. Lectura:
--   · anon y authenticated: solo filas visibles (página pública /resultados*).
--   · admin (public.is_admin()): todas, también las ocultas (dashboard).
--
-- Archivos: bucket público 'results' (ya existe, creado a mano). Las subidas
-- usan URLs firmadas que genera el servidor (createSignedUploadUrl con service
-- role), así que el bucket NO necesita policies de escritura en storage.objects.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Tabla
-- -----------------------------------------------------------------------------
create table if not exists public.results_items (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null,
  file        text not null unique,
  poster      text,
  width       integer not null,
  height      integer not null,
  duration    integer,
  position    integer not null,
  visible     boolean not null default true,
  created_at  timestamptz not null default now()
);

alter table public.results_items drop constraint if exists results_items_kind_chk;
alter table public.results_items add  constraint results_items_kind_chk
  check (kind in ('video', 'photo'));

-- poster y duration solo en vídeo (obligatorios ahí); medidas positivas.
alter table public.results_items drop constraint if exists results_items_video_fields_chk;
alter table public.results_items add  constraint results_items_video_fields_chk
  check (
    (kind = 'video' and poster is not null and duration is not null and duration > 0)
    or (kind = 'photo' and poster is null and duration is null)
  );

alter table public.results_items drop constraint if exists results_items_size_chk;
alter table public.results_items add  constraint results_items_size_chk
  check (width > 0 and height > 0);

create index if not exists results_items_kind_position_idx
  on public.results_items (kind, position, created_at);


-- -----------------------------------------------------------------------------
-- 2. Seed: los 6 vídeos y 6 fotos que estaban en lib/results/config.ts
--    (mismos file/poster/width/height/duration; position = orden del array).
-- -----------------------------------------------------------------------------
insert into public.results_items (kind, file, poster, width, height, duration, position) values
  ('video', 'video-1.mp4', 'video-1-poster.jpg', 720, 1280, 11, 1),
  ('video', 'video-2.mp4', 'video-2-poster.jpg', 720, 1280,  5, 2),
  ('video', 'video-3.mp4', 'video-3-poster.jpg', 720, 1280, 10, 3),
  ('video', 'video-4.mp4', 'video-4-poster.jpg', 720, 1280,  6, 4),
  ('video', 'video-5.mp4', 'video-5-poster.jpg', 720, 1280, 36, 5),
  ('video', 'video-6.mp4', 'video-6-poster.jpg', 720, 1280, 13, 6),
  ('photo', 'foto-1.jpg',  null,                  686,  911, null, 1),
  ('photo', 'foto-2.jpg',  null,                  576,  705, null, 2),
  ('photo', 'foto-3.jpg',  null,                  720, 1280, null, 3),
  ('photo', 'foto-4.jpg',  null,                 1280,  720, null, 4),
  ('photo', 'foto-5.jpg',  null,                  718, 1280, null, 5),
  ('photo', 'foto-6.jpg',  null,                  410,  554, null, 6)
on conflict (file) do nothing;


-- -----------------------------------------------------------------------------
-- 3. Permisos: lectura para anon/authenticated (filtrada por RLS), escritura
--    solo service role. Mismo criterio que fase4: nada que la anon key pueda
--    escribir.
-- -----------------------------------------------------------------------------
revoke all on table public.results_items from public, anon, authenticated;
grant select on table public.results_items to anon, authenticated;
grant all on table public.results_items to service_role;


-- -----------------------------------------------------------------------------
-- 4. RLS
-- -----------------------------------------------------------------------------
alter table public.results_items enable row level security;

drop policy if exists "results_items_select_visible" on public.results_items;
drop policy if exists "results_items_select_admin"   on public.results_items;

create policy "results_items_select_visible"
  on public.results_items for select
  to anon, authenticated
  using (visible = true);

create policy "results_items_select_admin"
  on public.results_items for select
  to authenticated
  using (public.is_admin());

-- SIN policy de insert/update/delete.


-- -----------------------------------------------------------------------------
-- 5. Bucket 'results': límites de tamaño y tipos (las URLs firmadas de subida
--    los respetan). Solo ajusta el bucket existente; no lo crea ni cambia
--    'public'. 50 MB = tope de los vídeos (las fotos se limitan a 10 MB en la API
--    y en el panel). Si el plan del proyecto tiene un límite global menor, manda
--    ese (Storage → Settings).
-- -----------------------------------------------------------------------------
update storage.buckets
   set file_size_limit    = 52428800,
       allowed_mime_types = array['video/mp4', 'image/jpeg', 'image/png', 'image/webp']
 where id = 'results';


-- -----------------------------------------------------------------------------
-- 6. Verificación (opcional, correr suelto)
-- -----------------------------------------------------------------------------
--   select relname, relrowsecurity from pg_class
--   where relnamespace = 'public'::regnamespace and relname = 'results_items';           -- true
--   select policyname, cmd, roles from pg_policies
--   where schemaname = 'public' and tablename = 'results_items' order by policyname;    -- 2 select, nada más
--   select kind, count(*) from public.results_items group by kind;                       -- video 6 · photo 6
--   select kind, position, file, poster, width, height, duration, visible
--   from public.results_items order by kind desc, position;
--   select has_table_privilege('anon', 'public.results_items', 'insert');                -- false
--   select has_table_privilege('anon', 'public.results_items', 'select');                -- true
--   select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'results';
-- =============================================================================
