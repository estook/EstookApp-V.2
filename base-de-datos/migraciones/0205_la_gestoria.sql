-- 0205 · A qué gestoría se le mandan los datos (Servicio y Negocio, entrega 3; decisión 0243)
--
-- Una fila por local: su correo y las cuentas de su programa de contabilidad. Los datos del trimestre **no se
-- guardan**: se preparan cada vez que alguien los pide, con lo que hay en ese momento.

create table estook.gestoria_del_local (
  local_id        uuid         primary key references estook.local (id) on delete cascade,
  -- El correo de la gestoría, que es una empresa. Se borra dejándolo vacío.
  correo          text,
  -- El número de la empresa en A3, de cinco cifras. Los demás programas no lo piden.
  empresa         text,
  clientes        text         not null default '43000000',
  proveedores     text         not null default '40000000',
  ventas          text         not null default '70000000',
  compras         text         not null default '60000000',
  iva_de_ventas   text         not null default '47700000',
  iva_de_compras  text         not null default '47200000',
  -- Lo último que se mandó, para decirlo: «Enviado el 3 de enero, 4.º trimestre».
  enviado_en      timestamptz,
  enviado_por     uuid         references estook.persona (id) on delete set null,
  enviado_de      text,
  version         integer      not null default 1,

  constraint gestoria_correo_cabe check (correo is null or char_length(correo) between 3 and 254),
  constraint gestoria_empresa_de_cinco check (empresa is null or empresa ~ '^[0-9]{5}$'),
  constraint gestoria_cuentas_con_cifras check (
    clientes ~ '^[0-9]{6,10}$' and proveedores ~ '^[0-9]{6,10}$' and ventas ~ '^[0-9]{6,10}$'
    and compras ~ '^[0-9]{6,10}$' and iva_de_ventas ~ '^[0-9]{6,10}$'
    and iva_de_compras ~ '^[0-9]{6,10}$'
  ),
  constraint gestoria_enviado_entero check ((enviado_en is null) = (enviado_de is null)),
  constraint gestoria_enviado_un_trimestre check (enviado_de is null or enviado_de ~ '^20[0-9]{2}-T[1-4]$')
);

comment on table estook.gestoria_del_local is
  'El correo de la gestoría del local y las cuentas de su programa (0243). Los datos del trimestre no se guardan: se preparan al pedirlos.';

create trigger gestoria_sube_version before update on estook.gestoria_del_local
  for each row execute function estook.subir_version();

alter table estook.gestoria_del_local enable row level security;

create policy gestoria_lectura on estook.gestoria_del_local
  for select using (estook.puede_ver('accion.exportar_contabilidad', local_id));

create policy gestoria_escritura on estook.gestoria_del_local
  for all using (estook.puede_editar('accion.exportar_contabilidad', local_id))
  with check (estook.puede_editar('accion.exportar_contabilidad', local_id));

revoke all on estook.gestoria_del_local from public;
grant select, insert, update, delete on estook.gestoria_del_local to estook_api;

-- ── Lo que lee la gestoría ───────────────────────────────────────────────────
--
-- No tiene ni el Almacén ni el Equipo, y el IVA de una compra sale de las líneas de sus albaranes: sin esto,
-- su trimestre salía sin el IVA soportado y sin las horas, y nada lo decía.

create policy albaran_lo_lee_la_gestoria on estook.albaran
  for select using (
    local_id in (select estook.locales_donde_ve('accion.exportar_contabilidad'))
  );

create policy linea_de_albaran_la_lee_la_gestoria on estook.linea_de_albaran
  for select using (
    exists (
      select 1 from estook.albaran a
       where a.id = linea_de_albaran.albaran_id
         and a.local_id = any (array(select estook.locales_donde_ve('accion.exportar_contabilidad')))
    )
  );

-- Las horas, no: un fichaje lleva también dónde se fichó. De aquí solo salen el nombre y las horas del mes.
create function estook.lo_fichado_para_la_gestoria(p_local uuid, p_desde date, p_hasta date)
returns table (persona_id uuid, persona text, mes integer, segundos numeric, sin_cerrar integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not estook.puede_ver('accion.exportar_contabilidad', p_local) then
    return;
  end if;
  return query
    select f.persona_id, concat_ws(' ', p.nombre, p.apellidos),
           extract(month from f.fecha_operativa)::integer,
           coalesce(sum(estook.segundos_trabajados(f, f.salio_en))
                      filter (where f.salio_en is not null), 0),
           (count(*) filter (where f.salio_en is null))::integer
      from estook.fichaje f
      join estook.persona p on p.id = f.persona_id
     where f.local_id = p_local and f.fecha_operativa between p_desde and p_hasta
     group by f.persona_id, p.nombre, p.apellidos, extract(month from f.fecha_operativa);
end
$$;

comment on function estook.lo_fichado_para_la_gestoria(uuid, date, date) is
  'Las horas de cada persona en cada mes, para la nómina (0243). Solo a quien exporta la contabilidad de ese local: el nombre y las horas, nunca dónde se fichó.';

revoke all on function estook.lo_fichado_para_la_gestoria(uuid, date, date) from public;
grant execute on function estook.lo_fichado_para_la_gestoria(uuid, date, date) to estook_api;
