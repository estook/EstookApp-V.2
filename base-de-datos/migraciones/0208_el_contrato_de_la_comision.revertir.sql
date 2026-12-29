-- Vuelta atrás de la 0208. **Se pierde** qué contrato es de cada comisión. Los ficheros, si los hay, se
-- quedan en su cubo.

drop table plataforma.contrato_de_comision;
drop function plataforma.un_contrato_no_se_toca();

do $$
begin
  -- En dos pasos: en una sola condición, Postgres lee storage.objects aunque no exista.
  if to_regclass('storage.objects') is not null then
    if not exists (select 1 from storage.objects where bucket_id = 'contratos-de-vendedores') then
      delete from storage.buckets where id = 'contratos-de-vendedores';
    end if;
  end if;
end;
$$;
