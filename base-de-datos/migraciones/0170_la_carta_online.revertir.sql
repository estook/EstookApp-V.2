-- Deshace la 0170: lo que eligió cada local para su carta online se va (el QR vuelve a abrir la carta
-- subida, como antes), y las traducciones vuelven a solo leerse. Las traducciones hechas se quedan.

drop table if exists estook.carta_online;

delete from estook.llamada_a_fogon where que = 'traducir_carta';
drop policy llamada_a_fogon_alta on estook.llamada_a_fogon;
create policy llamada_a_fogon_alta on estook.llamada_a_fogon
  for insert with check (
    (persona_id = estook.persona_actual() or (persona_id is null and que = 'revisar_datos'))
    and estook.puede_ver('app.fogon', local_id)
  );
alter table estook.llamada_a_fogon drop constraint llamada_a_fogon_que;
alter table estook.llamada_a_fogon add constraint llamada_a_fogon_que check (que in (
  'preguntar', 'rellenar_escandallo', 'escribir_pasos',
  'leer_albaran', 'leer_cierre', 'leer_merma_foto', 'leer_merma_voz',
  'revisar_datos', 'ajustar_pedido', 'hacer_cuadrante', 'responder_resena',
  'leer_carta', 'analizar_zona', 'leer_contrato', 'leer_nominas'
));

revoke insert, update on estook.traduccion from estook_api;
drop policy if exists traduccion_el_sistema on estook.traduccion;
alter table estook.traduccion drop column if exists del_texto;
