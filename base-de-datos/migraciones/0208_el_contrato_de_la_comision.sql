-- 0208 · El contrato de cada comisión, en PDF (0248, apartado 7; decisión 0249)
--
-- Cada contrato va con la comisión que se pactó con él. Puede haber varios de la misma: uno nuevo no borra
-- el anterior. El fichero, en su cubo privado: solo lo abre un administrador, con un enlace que caduca.

create table plataforma.contrato_de_comision (
  id           uuid         primary key default gen_random_uuid(),
  comision_id  uuid         not null references plataforma.comision_de_vendedor (id) on delete restrict,
  clave        text         not null unique,
  -- Como se llamaba el fichero.
  nombre       text         not null,
  bytes        integer      not null,
  subido_en    timestamptz  not null default now(),
  subido_por   uuid         references estook.persona (id) on delete set null,
  -- La clave lleva su comisión: el contrato de otra no se puede apuntar aquí.
  constraint contrato_de_comision_en_su_sitio
    check (clave like 'contratos-de-vendedores/' || comision_id::text || '/%'),
  constraint contrato_de_comision_nombre check (char_length(btrim(nombre)) between 1 and 160),
  constraint contrato_de_comision_bytes check (bytes > 0 and bytes <= 10 * 1024 * 1024)
);

create index contrato_de_comision_por_comision
  on plataforma.contrato_de_comision (comision_id, subido_en desc);

comment on table plataforma.contrato_de_comision is
  'El contrato firmado de cada comisión, en el cubo privado contratos-de-vendedores. Solo lo ven los administradores (0249).';

-- Solo se añade. (Quien lo subió puede dejar de estar: ese hueco sí se admite.)
create function plataforma.un_contrato_no_se_toca()
returns trigger
language plpgsql
set search_path = plataforma, pg_catalog, pg_temp
as $$
begin
  if tg_op = 'UPDATE' and to_jsonb(new) - 'subido_por' = to_jsonb(old) - 'subido_por' then
    return new;
  end if;
  raise exception 'Un contrato no se cambia ni se borra: se sube otro.';
end;
$$;

create trigger contrato_de_comision_solo_se_anade
  before update or delete on plataforma.contrato_de_comision
  for each row execute function plataforma.un_contrato_no_se_toca();

alter table plataforma.contrato_de_comision enable row level security;

create policy contrato_de_comision_lo_lee_el_admin on plataforma.contrato_de_comision
  for select using (plataforma.nivel_de(estook.persona_actual()) is not null);
create policy contrato_de_comision_lo_sube_el_admin on plataforma.contrato_de_comision
  for insert with check (plataforma.nivel_de(estook.persona_actual()) is not null);

revoke all on plataforma.contrato_de_comision from public;
grant select, insert on plataforma.contrato_de_comision to estook_api;

-- El cubo, privado y solo donde hay almacén de Supabase (en la base de pruebas no hay).
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('contratos-de-vendedores', 'contratos-de-vendedores', false, 10 * 1024 * 1024,
            array['application/pdf'])
    on conflict (id) do nothing;
  end if;
end;
$$;
