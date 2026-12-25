# La auditoría a fondo · Parte 5 · Legal, caídas y código

> **25 de diciembre de 2026.** La parte 5 de [la auditoría a fondo](la-auditoria-a-fondo.md). Lo legal, con la fuente oficial leída ese día; **no es asesoramiento**. Producción, solo leída.

## En dos palabras

- **La copia de seguridad guardaba los datos, pero no servía para volver a abrir.** Arreglado, y ahora se ensaya entera cada semana.
- **Si se caía Estook y no internet, el TPV no seguía solo.** Ahora sí.
- **Nadie nos avisaba de una caída**: solo se vigilaba la web. Falta un paso de Richi en Sentry.
- **Trece fallos arreglados** ([0219](../decisiones/0219-legal-caidas-y-codigo.md)), tres de ellos altos. Con la API; sin migración ni caja.
- **Todavía no se puede vender con facturación**: de las once condiciones del Anexo faltan varias, y son de contratar y firmar, no de programar (apartado 5).

## 1 · Punto a punto

| N.º  | Punto                           | Estado | Qué se ha comprobado                                                                                                                                                                                                                                       |
| ---- | ------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5.1  | VeriFactu y la facturación      | ✅     | Las fechas, en el BOE y la AEAT: los restaurantes, **6 de octubre de 2028**; quien hace el programa, **desde el 29 de julio de 2025**. El ticket de un pago separado, apartado 4, A                                                                        |
| 5.2  | Las tarjetas (PCI DSS)          | ✅     | Ni la base, ni la API, ni una pantalla tienen un campo para el número de una tarjeta. La de la cuota la guarda Stripe; la del comensal, el datáfono o Tapaya                                                                                               |
| 5.3  | Protección de datos             | 🟡     | Arreglados el 4, 5 y 6. Los textos siguen siendo borradores: los firma un abogado                                                                                                                                                                          |
| 5.4  | Registro horario y conservación | ✅     | No se borra, la corrección va aparte y se avisa a la persona. Arreglados el 7 y 8. El registro digital obligatorio **sigue sin publicarse**. El borrado de lo que pasa de su plazo no está hecho: M27                                                      |
| 5.5  | Las normas de IA                | ✅     | Fogón dice siempre que es una IA. Proponer horarios es «alto riesgo» desde el **2 de diciembre de 2027**, no desde agosto de 2026                                                                                                                          |
| 5.6  | La ley de accesibilidad         | 🟡     | Estook, que vende a empresas, no entra en su lista. **La carta y las reservas en internet pueden entrar**, y ahí obliga al restaurante, salvo si es una microempresa (menos de 10 personas y hasta 2 millones)                                             |
| 5.7  | Licencias                       | 🟡     | Las librerías de lo que se vende: MIT, ISC, BSD, Apache y BlueOak; ninguna obliga a abrir el código. Lucide (ISC), Montserrat (SIL Open Font) y las fotos de Foodiesfeed (como CC0). **Falta nombrar a sus autores** en algún sitio (apartado 4, E)        |
| 5.8  | Recuperar una copia             | ✅     | La de verdad, en una base aparte, en GitHub: volcar, 50 segundos; los 133 ficheros, 32; **abrirla, restaurarla y comprobarla, 2**. Primero salió en rojo: 1.168 líneas de permisos distintas                                                               |
| 5.9  | Si algo se cae                  | ✅     | [El plan](../si-algo-se-cae.md), y una prueba de pantalla con Estook caído e internet bien                                                                                                                                                                 |
| 5.10 | Enterarnos antes que el cliente | 🟡     | `/salud/entera`, hecha. **Falta encender el aviso en Sentry**                                                                                                                                                                                              |
| 5.11 | Actualizar y volver atrás       | ✅     | La versión de producción con la base ya cambiada: 142 pruebas, bien. La API nueva con lo que mandan las apps de hoy: 2.166 pruebas; solo tres en rojo, porque contaban dos veces el papel tachado (la prueba, no la API). Volver atrás, escrito en el plan |
| 5.12 | El código                       | ✅     | 120 líneas repetidas en 1.655 ficheros (0,03 %) y cuatro notas de «pendiente». Lo que sobra, apartado 4, D                                                                                                                                                 |
| 5.13 | Los costes                      | ✅     | Dos precios de la IA estaban viejos, corregidos. [La cuenta](../coste-por-local.md) cuadra y se comprueba sola                                                                                                                                             |
| 5.14 | La guía para la IA              | ✅     | Los números de `CLAUDE.md`, al día. ESTADO cabe en su límite. No se crea otra guía                                                                                                                                                                         |

## 2 · Lo que se ha encontrado y arreglado

| N.º | Gravedad | Qué pasaba                                                                                                                              | Dónde                                           |
| --- | -------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 1   | **P1**   | La copia se hacía sin los permisos: recuperada, la API no podía leer nada                                                               | `copia-de-seguridad.yml`                        |
| 2   | **P1**   | Con la base caída e internet bien, el TPV no pasaba a trabajar solo, y lo guardado que subía se daba por fallido                        | `servidor/api/index.ts`, `packages/cliente-api` |
| 3   | **P2**   | `/salud` decía que todo iba bien con la base caída                                                                                      | `servidor/api/index.ts`                         |
| 4   | **P2**   | El navegador mandaba a Sentry la dirección IP, y la política decía que no                                                               | `packages/utiles/src/observabilidad.ts`         |
| 5   | P3       | A la política de privacidad le faltaban Verifacti, Uber Eats, Glovo y Cloudflare                                                        | `apps/web/src/Privacidad.tsx`                   |
| 6   | P3       | Al contrato con los clientes le faltaban proveedores, y no había plan para una brecha                                                   | `docs/legal/`                                   |
| 7   | **P1**   | Un fichaje puesto por un encargado salía en el papel de la Inspección como hecho por el trabajador desde su móvil, sin quién ni por qué | `registro-de-jornada.ts`                        |
| 8   | P3       | Un motivo que empieza por «=» lo ejecutaba Excel al abrir la hoja del registro, la de mermas o la del valor del almacén                 | Las tres hojas, con `celdaDeCsv`                |
| 9   | **P2**   | Al correo, a Google y a Stripe se les esperaba sin límite                                                                               | `infraestructura/con-tiempo-maximo.ts`          |
| 10  | P3       | En Reservas, tocar la flecha de día antes de que llegara el primero rompía la pantalla                                                  | `apps/tpv/src/reservas`                         |
| 11  | P3       | Haiku cuesta cinco veces más con más de 100.000 tokens, y el tope del local no lo contaba                                               | `packages/dominio/src/fogon.ts`                 |
| 12  | P3       | Lo releído por Sonnet se contaba al doble de su precio                                                                                  | Lo mismo                                        |
| 13  | P3       | Una prueba fallaba de madrugada, por la hora de corte. No era un fallo de Estook (en la #336)                                           | `un-servicio-revuelto.prueba.ts`                |

## 3 · Lo legal, con su fuente

- **VeriFactu.** El [Real Decreto-ley 43/2026](https://www.boe.es/buscar/doc.php?id=BOE-A-2026-24701) lleva la obligación de los restaurantes a la fecha de la factura electrónica de las empresas pequeñas ([RD 238/2026](https://www.boe.es/buscar/act.php?id=BOE-A-2026-7295) y [Orden HAC/1028/2026](https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-20587)). La AEAT la pone en el [**6 de octubre de 2028**](https://sede.agenciatributaria.gob.es/Sede/iva/factura-electronica/calendario-implantacion.html). La Diputación Permanente votó el decreto el 22-dic; la prensa dice que salió adelante, y **el acuerdo no estaba aún en el BOE**.
- **El ticket.** Tiene que llevar la «identificación del tipo de bienes entregados o de servicios prestados» ([RD 1619/2012, art. 7.1.e](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696)).
- **Consumo, que es de cada comunidad.** En Galicia, la factura expresa «los distintos conceptos y sus precios» y, si no se puede, la acompaña la nota de pedido ([Decreto 179/2011, art. 10.3](https://www.xunta.gal/dog/Publicados/2011/20110922/AnuncioCA03-140911-6334_es.html); sin confirmar que siga igual).
- **La IA.** [Reglamento (UE) 2026/1744](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=OJ:L_202601744): el alto riesgo del anexo III, al 2 de diciembre de 2027. Marcar lo que genera una IA (art. 50.2), a más tardar el 2 de diciembre de 2026 para lo que ya estaba en el mercado antes del 2 de agosto.
- **La accesibilidad.** [Ley 11/2023](https://www.boe.es/buscar/act.php?id=BOE-A-2023-11022), arts. 2 y 3.3.

**Para un abogado o un asesor**, ya en [la lista](../legal/preguntas-al-asesor.md): si el ticket de partes iguales basta (A34), si a lo que escribe Fogón le toca marcarse (C9), si la carta y las reservas entran en la ley de accesibilidad (E6), y el contrato, la privacidad, las condiciones y la declaración responsable.

## 4 · Lo que decide Richi

> **Contestado el 25-dic** ([0220](../decisiones/0220-el-ticket-a-partes-el-aviso-y-las-licencias.md)): A, B y E, sí, y hechas con la 0220. C, la copia diaria al pagar Supabase, antes del primer cliente, y lo de los jueves, descartado. D, sí, en la entrega siguiente.

| N.º | Qué                                                       | Un ejemplo                                                                                                                                                      | Recomendación                                                                                                                                            |
| --- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A   | **El ticket a partes iguales no dice qué se ha comido**   | Dos personas pagan 30 € cada una. Su ticket pone «Servicio de restauración · Mesa 12 · parte 1 de 2», y nada más. Si se separa por platos, sí salen             | **Sí**: debajo, «Lo consumido en la mesa», con los platos y sus precios, como información. No cambia lo que va a Hacienda. Con maqueta                   |
| B   | **La franja culpa a internet aunque lo caído sea Estook** | Se cae Estook un viernes. El TPV sigue, pero pone «Sin conexión», y el jefe reinicia el router                                                                  | **Sí**: «Estook no responde. Se sigue igual». Cambia un texto aprobado                                                                                   |
| C   | **La copia es semanal**                                   | Si se pierde la base un domingo, se pierde lo hecho desde el lunes                                                                                              | **Supabase de pago cuando entre el primer local de verdad**, no antes. Mientras, la copia también los jueves, que es gratis                              |
| D   | **Lo que sobra o está viejo en el código**                | Dos ficheros que no usa nadie (`usarElHorario.ts` e `Indicador.tsx`), y React Router, con cuatro avisos leves para nosotros que se arreglan en su versión nueva | **Sí, en su propia entrega**, antes de vender. No corre prisa: esos avisos son para páginas con direcciones que escribe otro, y las nuestras no lo hacen |
| E   | **Nombrar a los autores de lo que usamos**                | Las licencias gratuitas de las librerías y de la letra piden, a cambio, llevar su aviso. Hoy no se enseña en ningún sitio                                       | **Sí**: un enlace «Licencias» al pie de lo legal en la web, y nada en las pantallas de trabajo                                                           |

## 5 · Lo que falta para vender con facturación

De [las once condiciones](../maestros/Estook-Anexo-TPV-y-Facturacion.md) (capítulo 9): la declaración responsable publicada (3), el NIF y la representación firmada de cada restaurante real en Verifacti, que ya se paga (5), las impresoras de verdad (7), Supabase de pago (8), el contrato aceptado por el cliente (9), el soporte en horario de servicio (10) y Cloudflare con el repositorio privado (11). Todas están ya en [ESTADO](../../ESTADO.md) y en el camino.

## 6 · Lo que no se ha podido comprobar

- **Poner una copia en un Supabase nuevo**, con su reloj y sus secretos: haría falta otro proyecto. Se ha hecho en una base Postgres aparte, de la misma versión.
- **Un apagón, un router y una caja de verdad.**
- **Que el aviso de Sentry llegue**, hasta encenderlo; y cuántos vigilantes deja su plan gratuito.
- **La web de consumo de Cataluña** y el texto entero de la consulta V2944-13 de Tributos no se dejaron leer.
- **En qué país trata los datos cada proveedor**: sigue en [COMPROBAR] en el contrato, uno por uno.
