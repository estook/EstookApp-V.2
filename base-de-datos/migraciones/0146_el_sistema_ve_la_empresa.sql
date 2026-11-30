-- 0146 · El justificante sin internet necesita ver la empresa (arreglo de M20C · 2, decisión 0157)
--
-- La caja de centro recoge con su llave lo que necesita para dar el **justificante sin internet**: el
-- nombre, el NIF y el domicilio de la empresa (`la_cola_de_la_caja`, `elCentro.elJustificante`). Lo lee
-- la API **como el sistema**, sin persona dentro. Pero la política de `estook.empresa` (0099) solo deja
-- verla a quien lleva la facturación, y el sistema no es nadie: la caja recibía `elJustificante: null` y,
-- sin internet, decía «sin facturación» y no cobraba. Lo encontró una prueba de T6 · 3 el 30-nov.
--
-- Como en los documentos (0106), **el sistema también la ve**. Solo leer: escribir sigue siendo solo con
-- las funciones del alta.

alter policy empresa_la_ve_quien_la_lleva on estook.empresa
  using (estook.es_el_sistema() or estook.lleva_la_facturacion(organizacion_id));
