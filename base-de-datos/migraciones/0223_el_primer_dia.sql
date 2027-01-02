-- 0223 · El primer día de quien trabaja (decisión 0285)
--
-- Tres pasos según su puesto, en su Panel. Tener PIN y haber fichado se saben por lo que hay; lo que solo se mira
-- (el horario, las fichas de los platos) se apunta aquí, en lo que ya recuerda la cuenta de cada uno (0066).

alter table estook.preferencias_de_persona
  add column primer_dia text[] not null default '{}';

comment on column estook.preferencias_de_persona.primer_dia is
  'Lo que ya ha mirado de «Tu primer día» (0285): `horario`, `fichas`, o `quitado` si no quiere verlo.';

alter table estook.preferencias_de_persona
  add constraint preferencias_primer_dia_conocido
  check (primer_dia <@ array['horario', 'fichas', 'quitado']);
