-- 0218 · Las puertas de la ley (decisión 0275)
--
-- Lo que tiene que estar puesto antes de vender, dicho al encenderlo y no con el cliente delante. Cada puerta
-- cierra **una cosa**, nunca la app, y ninguna para una mesa.
--
--   A · `facturacion.lo_que_falta_para_vender`  si este local puede hacer un ticket ahora, y si no, qué falta.
--   B · `local.correo_para_clientes`            el que la ley pide enseñar a quien vende por internet.
--   C · `plato.sin_alergenos`                   «No lleva ninguno», dicho por alguien. Sin marcar no es «no lleva».
--   D · La base lo niega también: ni un pedido online sin quien vende, ni un pago sin poder hacer su ticket.

-- ═══ A · Si se puede hacer un ticket ═════════════════════════════════════════════

-- **Las mismas condiciones que pone `facturacion.preparar_el_documento`** (0147) antes de numerar, en su mismo
-- orden y con sus mismas palabras. Una prueba compara las dos en cada caso: si una cambia, cambia la otra.
-- Solo contesta al sistema: no dice nada de la empresa, pero tampoco hace falta que lo lea nadie más.
create function facturacion.lo_que_falta_para_vender(p_local uuid, p_en timestamptz)
returns text
language plpgsql
stable
security definer
set search_path = facturacion, estook, pg_catalog, pg_temp
as $$
declare
  la_empresa   estook.empresa%rowtype;
  la_modalidad text;
  la_serie     facturacion.serie%rowtype;
begin
  if not estook.es_el_sistema() then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  select e.* into la_empresa
    from estook.local l join estook.empresa e on e.id = l.empresa_id
   where l.id = p_local;
  if la_empresa.id is null then
    return 'falta_la_empresa';
  end if;
  la_modalidad := case
    when la_empresa.modalidad = 'sin_envio' and la_empresa.modalidad_desde > p_en then 'verifactu'
    else la_empresa.modalidad
  end;
  if la_modalidad = 'sin_envio' and not facturacion.hay_caja_que_firma(p_local) then
    return 'sin_envio_sin_caja';
  end if;
  if la_modalidad = 'verifactu' and (
    la_empresa.en_verifacti_en is null
    or (la_empresa.autorizacion <> 'correcta' and not la_empresa.de_pruebas)
  ) then
    return 'empresa_sin_terminar';
  end if;
  select s.* into la_serie from facturacion.serie s
   where s.local_id = p_local and s.tipo = 'ticket'
   order by s.puesta_en desc
   limit 1;
  if la_serie.id is null or la_serie.empresa_id <> la_empresa.id then
    return 'falta_la_serie';
  end if;
  return null;
end;
$$;
comment on function facturacion.lo_que_falta_para_vender(uuid, timestamptz) is
  'Qué le falta a este local para poder hacer un ticket ahora, con las condiciones de preparar_el_documento; nulo, si puede (0275). Solo contesta al sistema.';
revoke all on function facturacion.lo_que_falta_para_vender(uuid, timestamptz) from public;
grant execute on function facturacion.lo_que_falta_para_vender(uuid, timestamptz) to estook_api;

-- ═══ B · El correo para los clientes ═════════════════════════════════════════════

alter table estook.local
  add column correo_para_clientes text,
  add constraint local_correo_para_clientes_con_forma
    check (correo_para_clientes is null
           or (char_length(correo_para_clientes) between 5 and 120
               and correo_para_clientes ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'));
comment on column estook.local.correo_para_clientes is
  'El correo que se enseña a quien compra por internet (Ley 34/2002, art. 10.1.a; 0275). No es el de la cuenta: ese no se enseña a nadie.';

-- ═══ C · «No lleva ninguno» ══════════════════════════════════════════════════════

alter table estook.plato
  add column sin_alergenos boolean not null default false,
  add constraint plato_sin_alergenos_y_sin_ninguno
    check (not sin_alergenos or cardinality(alergenos) = 0);
comment on column estook.plato.sin_alergenos is
  'Alguien ha dicho que no lleva ninguno de los catorce alérgenos (0275). Falso y sin ninguno puesto quiere decir que nadie lo ha mirado, y ese plato no se vende por internet.';

-- Quien ya los revisó en el APPCC y vio que no lleva ninguno ya lo ha dicho: no se le pregunta otra vez.
update estook.plato p set sin_alergenos = true
  from (select distinct on (r.plato_id) r.plato_id, r.alergenos
          from estook.appcc_plato_revisado r
         order by r.plato_id, r.revisado_en desc, r.id) ultima
 where ultima.plato_id = p.id and cardinality(ultima.alergenos) = 0 and cardinality(p.alergenos) = 0;

-- ═══ D · La base también lo niega ════════════════════════════════════════════════

-- El mínimo que no depende de cómo se escriba en la API: quién vende, con su NIF.
create function estook.que_haya_quien_venda_online()
returns trigger
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not exists (
    select 1 from estook.local l join estook.empresa e on e.id = l.empresa_id
     where l.id = new.local_id and nullif(btrim(e.nif), '') is not null
       and l.correo_para_clientes is not null
  ) then
    raise exception 'falta_quien_vende' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
comment on function estook.que_haya_quien_venda_online() is
  'Ni un pedido online sin el NIF y el correo de quien vende (Ley 34/2002, art. 10; 0275).';
revoke all on function estook.que_haya_quien_venda_online() from public;
grant execute on function estook.que_haya_quien_venda_online() to estook_api;
create trigger pedido_online_con_quien_vende before insert on estook.pedido_online
  for each row execute function estook.que_haya_quien_venda_online();

-- Ni un pago que después no pueda tener su ticket (RD 1619/2012, art. 2.1; LGT, art. 201 bis).
create function estook.que_el_pago_tenga_ticket()
returns trigger
language plpgsql
security definer
set search_path = estook, facturacion, pg_catalog, pg_temp
as $$
begin
  if facturacion.lo_que_falta_para_vender(new.local_id, new.creado_en) is not null then
    raise exception 'falta_la_facturacion' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
comment on function estook.que_el_pago_tenga_ticket() is
  'Ni un pago online en un local que no puede hacer su ticket (0275).';
revoke all on function estook.que_el_pago_tenga_ticket() from public;
grant execute on function estook.que_el_pago_tenga_ticket() to estook_api;
create trigger pago_online_con_ticket before insert on estook.pago_online
  for each row execute function estook.que_el_pago_tenga_ticket();
