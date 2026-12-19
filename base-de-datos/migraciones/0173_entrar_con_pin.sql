-- 0173 · Entrar en Estook con el PIN (decisión 0200)
--
-- Richi, el 19-dic: la plantilla entra también en Estook con su PIN, además de con la
-- contraseña o con Google. El correo, siempre. Y «piensa en la seguridad»: seis intentos
-- como mucho y, después, un PIN nuevo por correo.
--
-- Un PIN tiene seis cifras y se teclea delante de los compañeros, así que solo no basta:
--
--   1 · **Un aparato nuevo, primero, el código del correo.** Sin abrir ese correo no se
--       puede probar ni un PIN. Se da una llave a ese aparato, y con ella basta el PIN.
--   2 · **Seis fallos y el PIN deja de abrir Estook** hasta sacar uno nuevo. Se cuentan
--       aparte de los del local: fallar aquí no deja a nadie sin Estook TPV en servicio.
--   3 · **Cerrar las sesiones de alguien olvida también sus aparatos** (contraseña
--       cambiada, acceso retirado).
--
-- Y de paso: con la contraseña, «demasiados intentos» solo salía a correos que existen,
-- que es decir cuáles existen. Ahora se cuentan también los de los que no.

-- ── 1 · Los fallos de cada persona al entrar con su PIN ──────────────────────

create table estook.entrada_con_pin (
  persona_id         uuid         primary key references estook.persona (id) on delete cascade,
  intentos_fallidos  smallint     not null default 0,
  -- Con fecha, el PIN no abre Estook hasta que se saque uno nuevo.
  bloqueada_en       timestamptz,
  constraint entrada_con_pin_intentos check (intentos_fallidos >= 0)
);

comment on table estook.entrada_con_pin is
  'Los fallos seguidos al entrar en Estook con el PIN (0200). Aparte de los del local: aquí se bloquea hasta sacar un PIN nuevo, y Estook TPV y fichar siguen.';

-- **Un PIN nuevo desbloquea**, lo saque quien lo saque (Equipo, Mi acceso, el correo). En
-- la base, y no en cada comando: el que se escriba mañana también lo hará.
create function estook.pin_nuevo_desbloquea()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  delete from estook.entrada_con_pin where persona_id = new.persona_id;
  return new;
end;
$$;

comment on function estook.pin_nuevo_desbloquea() is
  'Al sacar un PIN nuevo, los fallos de entrar en Estook con el de antes ya no cuentan (0200).';

revoke all on function estook.pin_nuevo_desbloquea() from public;
grant execute on function estook.pin_nuevo_desbloquea() to estook_api;

create trigger pin_nuevo_desbloquea
  after insert or update of huella on estook.pin
  for each row execute function estook.pin_nuevo_desbloquea();

-- ── 2 · El código que llega al correo, la primera vez en cada aparato ────────

create table estook.codigo_para_entrar (
  id                uuid         primary key default gen_random_uuid(),
  -- Nulo si ese correo no es de nadie que entre con PIN: la petición cuenta igual, y la
  -- pantalla hace lo mismo.
  persona_id        uuid         references estook.persona (id) on delete cascade,
  -- SHA-256 de lo que guarda la pantalla mientras espera el código.
  peticion          text         not null unique,
  -- La derivada del código. Nulo si no se mandó ninguno.
  derivada          text,
  intentos          smallint     not null default 0,
  -- SHA-256 de la dirección desde la que se pidió: para contar, no para saber quién era.
  desde             text         not null,
  pedido_en         timestamptz  not null default now(),
  caduca_en         timestamptz  not null,
  usado_en          timestamptz,
  constraint codigo_peticion_con_forma check (peticion ~ '^[0-9a-f]{64}$'),
  constraint codigo_desde_con_forma check (desde ~ '^[0-9a-f]{64}$'),
  constraint codigo_mandado_es_de_alguien check ((derivada is null) = (persona_id is null))
);

comment on table estook.codigo_para_entrar is
  'Los códigos por correo para entrar con el PIN en un aparato nuevo (0200): de un uso, diez minutos y cinco intentos.';

create index codigo_para_entrar_por_direccion on estook.codigo_para_entrar (desde, pedido_en);
create index codigo_para_entrar_por_persona on estook.codigo_para_entrar (persona_id, pedido_en);
create index codigo_para_entrar_por_fecha on estook.codigo_para_entrar (pedido_en);

-- ── 3 · Los aparatos donde ya se escribió ese código ─────────────────────────

create table estook.aparato_de_confianza (
  id              uuid         primary key default gen_random_uuid(),
  persona_id      uuid         not null references estook.persona (id) on delete cascade,
  -- El de «Mis aparatos»: al cerrar su sesión desde otro sitio, se olvida.
  dispositivo_id  uuid         references estook.dispositivo (id) on delete set null,
  -- SHA-256 de la llave que guarda el navegador.
  huella          text         not null unique,
  creado_en       timestamptz  not null default now(),
  usado_en        timestamptz,
  caduca_en       timestamptz  not null,
  constraint aparato_de_confianza_con_forma check (huella ~ '^[0-9a-f]{64}$')
);

comment on table estook.aparato_de_confianza is
  'Los aparatos donde una persona ya escribió el código de su correo (0200): ahí entra con su PIN. Caduca a los 90 días sin usarlo.';

create index aparato_de_confianza_por_persona on estook.aparato_de_confianza (persona_id);
create index aparato_de_confianza_por_dispositivo on estook.aparato_de_confianza (dispositivo_id)
  where dispositivo_id is not null;

-- ── 4 · Los fallos de contraseña de un correo que no existe ──────────────────

create table estook.intento_sin_cuenta (
  -- SHA-256 del correo: hace falta contarlo, no saber cuál es.
  correo             text         primary key,
  intentos_fallidos  smallint     not null default 0,
  bloqueado_hasta    timestamptz,
  ultimo_en          timestamptz  not null default now(),
  constraint intento_sin_cuenta_con_forma check (correo ~ '^[0-9a-f]{64}$')
);

comment on table estook.intento_sin_cuenta is
  'Los intentos de contraseña con un correo sin cuenta (0200), contados como los de quien la tiene: si no, «demasiados intentos» diría qué correos existen. Se borran al día.';

create index intento_sin_cuenta_por_fecha on estook.intento_sin_cuenta (ultimo_en);

-- ── 5 · Nadie los lee desde una pantalla ─────────────────────────────────────
--
-- Todo lo hace quien todavía no ha entrado, así que pasa como el sistema, en la API, que
-- comprueba lo suyo. Igual que `enlace_por_correo` (0084).

alter table estook.entrada_con_pin      enable row level security;
alter table estook.codigo_para_entrar   enable row level security;
alter table estook.aparato_de_confianza enable row level security;
alter table estook.intento_sin_cuenta   enable row level security;

create policy entrada_con_pin_el_sistema on estook.entrada_con_pin
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());
create policy codigo_para_entrar_el_sistema on estook.codigo_para_entrar
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());
create policy aparato_de_confianza_el_sistema on estook.aparato_de_confianza
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());
create policy intento_sin_cuenta_el_sistema on estook.intento_sin_cuenta
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());

revoke all on estook.entrada_con_pin, estook.codigo_para_entrar,
              estook.aparato_de_confianza, estook.intento_sin_cuenta from public;
grant select, insert, update, delete
   on estook.entrada_con_pin, estook.codigo_para_entrar,
      estook.aparato_de_confianza, estook.intento_sin_cuenta to estook_api;

-- ── 6 · Que se sepa si el correo deja de salir ──────────────────────────────
--
-- Del 14 al 19-dic Estook no mandó ni un correo y nadie lo supo: el fallo estaba en el
-- registro. Ahora se apunta cuándo falló por última vez, y el reloj avisa al móvil de
-- quien administra Estook, una vez al día mientras siga.

create table plataforma.correo_que_no_sale (
  unica         boolean      primary key default true,
  ultimo_fallo  timestamptz  not null,
  avisado_en    timestamptz,
  constraint correo_que_no_sale_una_sola check (unica)
);

comment on table plataforma.correo_que_no_sale is
  'Cuándo rechazó el servicio de correo el último, por cómo está configurado, y cuándo se avisó a quien administra Estook (0200).';

alter table plataforma.correo_que_no_sale enable row level security;
create policy correo_que_no_sale_el_sistema on plataforma.correo_que_no_sale
  for all using (estook.es_el_sistema()) with check (estook.es_el_sistema());
revoke all on plataforma.correo_que_no_sale from public;
grant select, insert, update on plataforma.correo_que_no_sale to estook_api;

-- ── 7 · Cerrar las sesiones de alguien olvida también sus aparatos ───────────
--
-- Copiada de la 0018, que es la última. La usan la contraseña nueva, la que pone quien
-- lleva el local, el cambio de correo y retirar el acceso: si una llave siguiera valiendo,
-- cerrar la sesión no echaría a nadie que supiera el PIN.
create or replace function estook.cerrar_sesiones_de(p_persona uuid, p_quien uuid)
returns integer
language sql
volatile
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
  delete from estook.aparato_de_confianza where persona_id = p_persona;

  with cerradas as (
    update estook.sesion
       set cerrada_en = now(), cerrada_por = p_quien
     where persona_id = p_persona and cerrada_en is null
    returning 1
  )
  select count(*)::integer from cerradas
$$;
