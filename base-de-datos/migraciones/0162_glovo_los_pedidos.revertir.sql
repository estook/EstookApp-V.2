-- Deshace la 0162 · Glovo, los pedidos (decisión 0184).

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    begin
      perform cron.unschedule('estook-glovo');
    exception when others then
      null;
    end;
  end if;
end;
$$;

drop table estook.pedido_de_glovo;
drop table plataforma.aviso_de_glovo;
drop table estook.tienda_de_glovo;
