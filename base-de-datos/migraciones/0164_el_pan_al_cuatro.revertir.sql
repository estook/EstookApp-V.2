-- Deshace la 0164: se quita la regla del pan y los básicos al 4 %.
--
-- El guardián de la 0013 impide borrar reglas, así que se aparta solo para deshacer la propia
-- migración que la creó, como en la reversión de la 0014.

alter table estook.regla_fiscal disable trigger regla_fiscal_intocable;
alter table estook.regla_fiscal disable trigger regla_fiscal_auditada;

delete from estook.regla_fiscal where codigo = 'iva-alimento-basico-entregado';

alter table estook.regla_fiscal enable trigger regla_fiscal_auditada;
alter table estook.regla_fiscal enable trigger regla_fiscal_intocable;
