-- 0167 · La Carta en su sitio · 3 · Los tres caminos (decisión 0190, apartado 8; 0185, 5.3 y 9.4)
--
-- «Añadir bebida» se hace por tres caminos: del almacén, combinado y elaborada. Los cafés se montan
-- **sin escandallos**: el kilo de café, el litro de leche y **la dosis por café**, que es de la casa
-- como la de las copas (0185, 9.4: «7 g por café, cambiables»). Lo nuevo de la base es eso:
--
--   · `local.dosis_de_cafe_g`              los gramos de café de cada café (de serie, 7 g).
--   · `estook.cambiar_las_dosis_de_la_casa` cambia las tres dosis (la copa, la copa de vino y el
--                                          café) a quien monta la carta **o** los Ajustes del TPV.
--
-- Por qué una función nueva: `local` solo lo escribe quien tiene los Ajustes de Estook (lección
-- 224). Hasta hoy la dosis la cambiaba solo el TPV (`cambiar_lo_del_tpv_del_local`, 0089); ahora
-- también se cambia en Carta › Bebidas › Tipos de bebida (la maqueta: «Dosis de las copas · 50 ml»),
-- que es de quien monta la carta. Lo que ya está montado no cambia: la dosis vale para lo que se
-- monte después.

alter table estook.local
  add column dosis_de_cafe_g numeric(4, 1) not null default 7,
  add constraint local_dosis_de_cafe_razonable check (dosis_de_cafe_g between 3 and 30);

comment on column estook.local.dosis_de_cafe_g is
  'Los gramos de café de cada café, la dosis de la casa (0185, 9.4: 7 g). Lo ya montado no cambia.';

create function estook.cambiar_las_dosis_de_la_casa(
  p_local            uuid,
  p_copa_ml          smallint      default null,
  p_copa_de_vino_ml  smallint      default null,
  p_cafe_g           numeric(4, 1) default null
)
returns void
language plpgsql
security definer
set search_path = estook, pg_catalog, pg_temp
as $$
begin
  if not (
    estook.puede_editar('app.carta', p_local)
    or estook.puede_editar('accion.ajustes_del_tpv', p_local)
  ) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  update estook.local
     set dosis_de_la_copa_ml = coalesce(p_copa_ml, dosis_de_la_copa_ml),
         copa_de_vino_ml = coalesce(p_copa_de_vino_ml, copa_de_vino_ml),
         dosis_de_cafe_g = coalesce(p_cafe_g, dosis_de_cafe_g)
   where id = p_local;
end;
$$;

comment on function estook.cambiar_las_dosis_de_la_casa(uuid, smallint, smallint, numeric) is
  'Cambia las dosis de la casa (la copa, la copa de vino y el café) a quien monta la carta o los Ajustes del TPV (0190, parte 3).';

revoke all on function estook.cambiar_las_dosis_de_la_casa(uuid, smallint, smallint, numeric) from public;
grant execute on function estook.cambiar_las_dosis_de_la_casa(uuid, smallint, smallint, numeric) to estook_api;
