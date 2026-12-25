-- Lo que puede cada rol en las tres partes de la base, una línea por permiso (0219). Lo usa la copia de
-- seguridad para saber que lo recuperado es igual que lo de verdad. Sin quién lo dio ni de quién es:
-- eso cambia al restaurar en otra base.
with partes as (
  select oid, nspname from pg_namespace where nspname in ('estook', 'plataforma', 'facturacion')
), lo_de_cada_cosa as (
  select 'parte' as que, n.nspname::text as cual, n.nspacl as acl, n.nspowner as de,
         acldefault('n', n.nspowner) as fabrica
    from pg_namespace n join partes p on p.oid = n.oid
  union all
  select case c.relkind when 'S' then 'serie' when 'v' then 'vista' else 'tabla' end,
         p.nspname || '.' || c.relname, c.relacl, c.relowner,
         acldefault(case c.relkind when 'S' then 's'::"char" else 'r'::"char" end, c.relowner)
    from pg_class c join partes p on p.oid = c.relnamespace
   where c.relkind in ('r', 'p', 'v', 'm', 'S')
  union all
  select 'funcion', f.oid::regprocedure::text, f.proacl, f.proowner, acldefault('f', f.proowner)
    from pg_proc f join partes p on p.oid = f.pronamespace
)
select linea from (
select x.que || ' ' || x.cual || ' · ' || coalesce(nullif(a.grantee, 0)::regrole::text, 'cualquiera')
       || ' · ' || a.privilege_type as linea
  from lo_de_cada_cosa x
 cross join lateral aclexplode(coalesce(x.acl, x.fabrica)) a
 where a.grantee <> x.de
union all
select 'filas ' || p.nspname || '.' || c.relname || ' · ' || c.relrowsecurity || ' · ' || c.relforcerowsecurity
  from pg_class c join partes p on p.oid = c.relnamespace where c.relkind in ('r', 'p')
) todo
 order by linea collate "C";
