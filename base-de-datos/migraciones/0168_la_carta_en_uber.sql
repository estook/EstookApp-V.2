-- 0168 · M29 · 2 · La carta en Uber Eats (decisión 0190, apartados 4 y 8; la 0192)
--
-- La carta de Uber Eats se monta en Estook › Carta › Carta online › Uber Eats y se sube a mano
-- («Subir a Uber Eats»). Lo nuevo de la base:
--
--   · `carta_en_plataforma`   la carta de un local en una plataforma: la regla del precio (+ % y su
--                             redondeo), el horario (el de Google o uno propio, que se pone en Estook
--                             TPV › Integraciones), la primera vez (traída de Uber o desde cero) y
--                             la última subida, con lo que se subió.
--   · `plato_en_plataforma`   cada plato en la plataforma: si va, lo que se subió de él la última vez
--                             (así se sabe qué cambia), lo agotado en Estook y lo que se le mandó.
--   · `local.google_tramos`   el horario de Google por tramos (`regularOpeningHours.periods`), que
--                             ya se pedía y no se guardaba: de él sale «Usar el horario de Google».
--
-- Las tablas de la plataforma las escribe la API como el sistema, con el permiso ya mirado en cada
-- comando (como las de Uber, 0161): la regla y lo que va son de quien monta la carta (`app.carta`);
-- el horario, de los Ajustes del TPV. El precio fijo de un plato sigue en `precio_de_plato` (0068).

-- ═══ La carta en una plataforma ══════════════════════════════════════════════════

create table estook.carta_en_plataforma (
  local_id            uuid                   not null references estook.local (id) on delete cascade,
  canal               estook.canal_de_venta  not null,
  -- La regla para todos: el de sala más este tanto por ciento, redondeado a estos céntimos.
  subida_porcentaje   numeric(5, 2)          not null default 0,
  redondeo_centimos   smallint               not null default 10,
  -- El horario: el de Google (de serie) o el propio, siete días del lunes al domingo.
  horario_de_google   boolean                not null default true,
  horario             jsonb,
  -- La primera vez: traída de la plataforma (juntando por el nombre) o desde cero.
  empezada_en         timestamptz,
  empezada_de         text,
  -- La última subida, quién y lo que se subió (el horario), para saber qué cambia.
  subida_en           timestamptz,
  subida_por          uuid                   references estook.persona (id) on delete set null,
  lo_subido           jsonb,
  version             integer                not null default 1,
  primary key (local_id, canal),
  constraint carta_en_plataforma_es_de_fuera check (canal in ('uber_eats', 'glovo', 'just_eat')),
  constraint carta_en_plataforma_subida_razonable check (subida_porcentaje between 0 and 100),
  constraint carta_en_plataforma_redondeo_conocido check (redondeo_centimos in (10, 50, 100)),
  constraint carta_en_plataforma_horario_de_siete_dias check (
    horario is null or (jsonb_typeof(horario) = 'array' and jsonb_array_length(horario) = 7)
  ),
  constraint carta_en_plataforma_empezada_de_conocido check (
    (empezada_en is null) = (empezada_de is null)
    and (empezada_de is null or empezada_de in ('plataforma', 'cero'))
  )
);

comment on table estook.carta_en_plataforma is
  'La carta de un local en Uber Eats (y después Glovo): la regla del precio, el horario, la primera vez y la última subida (0190, M29 · 2).';
comment on column estook.carta_en_plataforma.horario is
  'El horario propio: siete días (lunes a domingo), cada uno con hasta dos turnos {abre, cierra} en «HH:MM». Vale si horario_de_google es falso.';

create trigger carta_en_plataforma_sube_version before update on estook.carta_en_plataforma
  for each row execute function estook.subir_version();

alter table estook.carta_en_plataforma enable row level security;

create policy carta_en_plataforma_lectura on estook.carta_en_plataforma
  for select using (local_id in (select local_id from estook.locales_visibles()) or estook.es_el_sistema());
-- La escribe la API como el sistema, con el permiso ya mirado en cada comando.
create policy carta_en_plataforma_el_sistema on estook.carta_en_plataforma
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.carta_en_plataforma from public;
grant select, insert, update, delete on estook.carta_en_plataforma to estook_api;

-- ═══ Cada plato en una plataforma ═══════════════════════════════════════════════

create table estook.plato_en_plataforma (
  plato_id            uuid                   not null references estook.plato (id) on delete cascade,
  canal               estook.canal_de_venta  not null,
  local_id            uuid                   not null references estook.local (id) on delete cascade,
  -- El interruptor de la lista: sin fila, va (todo lo que se vende a domicilio).
  va                  boolean                not null default true,
  -- Lo que se subió de él la última vez (nombre, precio, IVA y huella); nulo: nunca se subió.
  subido              jsonb,
  -- Lo agotado en Estook, copiado al marcarlo (el reloj trabaja como el sistema y no lee
  -- `plato_agotado`), y lo que se le mandó a la plataforma; nulo: se vende. Si no son iguales,
  -- el reloj se lo vuelve a decir.
  agotado_hasta       timestamptz,
  agotado_mandado     timestamptz,
  primary key (plato_id, canal),
  constraint plato_en_plataforma_es_de_fuera check (canal in ('uber_eats', 'glovo', 'just_eat'))
);

comment on table estook.plato_en_plataforma is
  'Cada plato en Uber Eats (y después Glovo): si va, lo que se subió y lo agotado que se le mandó (0190, M29 · 2).';

create index plato_en_plataforma_por_local on estook.plato_en_plataforma (local_id, canal);

alter table estook.plato_en_plataforma enable row level security;

create policy plato_en_plataforma_lectura on estook.plato_en_plataforma
  for select using (local_id in (select local_id from estook.locales_visibles()) or estook.es_el_sistema());
create policy plato_en_plataforma_el_sistema on estook.plato_en_plataforma
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.plato_en_plataforma from public;
grant select, insert, update, delete on estook.plato_en_plataforma to estook_api;

-- ═══ El horario de Google por tramos ════════════════════════════════════════════

alter table estook.local
  add column google_tramos jsonb,
  add constraint local_google_tramos_es_lista check (
    google_tramos is null or jsonb_typeof(google_tramos) = 'array'
  );

comment on column estook.local.google_tramos is
  'El horario de Google por tramos (regularOpeningHours.periods: {abre, cierra} con día, 0 el domingo, hora y minuto). Lo pone la ficha de Google.';
