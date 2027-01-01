---
titulo: Roles, vistas, auditorías y administración
tipo: Documento maestro de comportamiento por rol
fecha: Noviembre de 2026 · versión 1.5
nota: Qué ve exactamente cada rol pantalla por pantalla, qué le llega a cada uno del centro de alertas, cómo navega el area manager entre sus locales, las auditorías completas y el panel interno. Documentos hermanos: Manifiesto, Arquitectura, Plan de desarrollo, Auditoría de flujos y el Anexo de TPV y facturación.
---

# Qué es este documento

Aquí está el detalle que, sin escribir, se acaba improvisando:

- **Qué ve exactamente cada rol**, pantalla por pantalla, y qué alertas le llegan.
- **Cómo navega un area manager** entre el conjunto de sus locales y uno concreto.
- **Las auditorías de local, enteras:** plantillas, visita, informe y seguimiento.
- **Nuestro panel de administración**, sección por sección.

**La versión 1.5** (29 de noviembre de 2026) la pone al día con [la Auditoría 3](../auditorias/auditoria-2026-11-27-la-auditoria-3.md): lo que estaba «por construir» y ya está (los avisos del Calendario, las notas, las vacaciones, la ficha y la exportación de los fichajes), **fichar antes de entrar en el comandero** como es de verdad, **lo que el area manager no hace** dentro de un local, y **una sola regla de quién manda más que quién**, que la base usa para todo (0143). Una prueba compara ya la tabla 1.12 con la base (`roles-contra-la-base`). Lo que cambió en cada versión, en el [registro de cambios](CAMBIOS.md).

---

# 1 · Qué ve cada rol

## 1.1 El principio

> **Un rol no es un menú más corto. Es un producto distinto hecho con las mismas piezas.**

Un cocinero no usa «Estook con cosas ocultas»: usa una aplicación pensada para él, donde lo que hay es lo suyo y **no hay huecos ni candados**. Por eso las apps que un rol no tiene no aparecen, la rueda se reparte entre las que quedan y los sectores se agrandan.

Y la regla técnica que lo sostiene: **el servidor no envía lo que el rol no puede ver.** Un cocinero no recibe un campo de coste, así que no hay nada que esconder en la interfaz.

## 1.2 Lo que tienen todos los roles

Tres cosas, y las tres respetan el principio de arriba.

**La zona de atención.** Una lista que se ordena sola por prioridad, **distinta por rol** y no un recorte de la del gerente: es lo que esa persona puede resolver. Desde el rediseño ([0148](../decisiones/0148-el-rediseno.md), entrega 3) vive en el botón **«Hoy»** de la cabecera del Panel, con su número, y no encima de los widgets: «nada a lo ancho para decir poco».

**El Panel de cada puesto** (0148, entrega 3). **Los fijos de su puesto arriba**, que no se mueven, y **los que añade cada uno abajo, todos del mismo tamaño**. Cinco Paneles: el **gerente** (las cifras del día, ventas y compras, lo que más sale, secciones, equipo, cobros, el almacén y ventas según canal), el **jefe de cocina** (food cost, merma, compras y la cámara, lo que se escapa, caducidades, bajo mínimo, repartos y la cocina en el servicio), el **jefe de sala** (ventas, ticket medio, mesas, espera, cuándo se vende, lo que más sale, la sala ahora, cobros, objetivos y ventas según canal), la **cocina** (tu día, menú del día, caducidades, agotados, el tablón y atajos) y la **sala** (tu día, **tu objetivo** si el local le ha puesto uno y se lo enseña, menú del día, agotados, para recomendar y el tablón). El gerente y los jefes añaden; la cocina y la sala ven lo suyo y nada más, **sin un euro del local a la vista**: lo único que ve quien atiende es lo que lleva vendido, para su objetivo ([0241](../decisiones/0241-jornadas-cierres-personal-y-los-objetivos.md)). El puesto sale de lo que cada uno puede ver, así que un rol a medida tiene el suyo.

**El reparto de alertas.** Una alerta llega a quien puede actuar sobre ella, **no a todo el mundo**. Una alerta que llega a alguien que no puede hacer nada con ella es ruido, y el ruido enseña a ignorar.

**Estook Pulse se quitó el 11-nov-2026** ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md)), y con él la columna «¿Ve Pulse?» de esta tabla. Las cifras del negocio las ve quien tiene responsabilidad sobre el resultado: a un camarero no le sirven de nada, y ocupar su pantalla con ellas es empeorarle la herramienta.

| Rol            | Zona de atención                                      | Alertas que le llegan                                     |
| -------------- | ----------------------------------------------------- | --------------------------------------------------------- |
| Camarero       | Su turno, agotados, lo que le han cambiado            | Cambios en su turno, agotados de sala                     |
| Cocinero       | Fichas nuevas, caducidades, sus tareas, APPCC del día | Caducidad, ficha nueva, APPCC pendiente suyo              |
| Jefe de sala   | Turnos sin cubrir de sala, agotados, ventas del turno | Turno sin cubrir, agotado, incidencia de sala             |
| Jefe de cocina | Bajo mínimo, caducidades, platos bajo objetivo, APPCC | Stock crítico, margen de plato, APPCC, pedido por recibir |
| Gerente        | Todo lo del local                                     | Todas las del local                                       |
| Area manager   | Los locales que se salen, primero                     | Las de sus locales, agrupadas por local                   |
| Gestoría       | Periodos por cerrar, descuadres                       | Descuadre, periodo sin cerrar                             |
| Dirección      | Lo que se sale, en todos los locales                  | Las de todos, agrupadas                                   |

## 1.3 Camarero o personal de sala

**Entra y ve:** su turno de hoy, el menú del día, los agotados, los alérgenos y sus horas de la semana.

**Su rueda:** Calendario, Carta (solo lectura), **Escandallos (las fichas, sin un euro)** y Servicio limitado a registrar mermas. Cuatro sectores, sin Cuaderno desde el 11-nov-2026 ([0087](../decisiones/0087-fichas-y-escandallos.md): «la ficha es para camareros y cocineros sobre todo»). **Si el local cobra con Estook**, la sala la lleva en **Estook TPV**, en la caja o en su móvil vinculado como comandero: las mesas, tomar nota y, si el local lo permite, cobrar (1.12). Desde Estook no se entra al TPV ([0107](../decisiones/0107-estook-tpv-el-tpv-entero.md)).

```
Buenos dias, Sara

┌─────────────────────────────┐
│ MI TURNO · hoy              │
│ 12:00 – 16:00 · Sala        │
│ Con: Luis, Marta            │
└─────────────────────────────┘
┌─────────────────────────────┐
│ MENU DEL DIA                │
│ Primeros · Segundos · Postre│
└─────────────────────────────┘
┌─────────────────────────────┐
│ AGOTADOS HOY (2)            │
│ Pulpo · Tarta de queso      │
└─────────────────────────────┘
┌──────────────┬──────────────┐
│ MIS HORAS    │ ALERGENOS    │
│ 28 h / 38 h  │ Consultar    │
└──────────────┴──────────────┘
```

**Qué puede hacer:** fichar, consultar la carta y los alérgenos, **ver la ficha de cada plato** —lo que lleva en gramos y cómo se hace, en el móvil o en PDF ([0090](../decisiones/0090-el-repaso-del-16-oct.md))—, marcar un plato agotado, apuntar una merma, escribir en el chat, dejar una incidencia y descargarse su horario. Ficha **con la ubicación**, que se pide y no bloquea; apunta la merma **sin ver lo que vale**; y en su ficha ve sus horas y sus fichajes.

**El horario publicado lo ve entero**, el de todo el local, o solo el suyo si lo elige: quién trabaja cada día y a qué hora, **nunca lo que cuesta**. El borrador, no ([0068](../decisiones/0068-las-respuestas-de-h.md), hecho en H2 · [0069](../decisiones/0069-el-horario.md)). Lo mira en Calendario › Turnos y en «Mi turno» del Panel.

**Qué no ve, en ningún sitio:** costes, márgenes, precios de compra, ventas del local, datos de otras personas, el horario en borrador ni lo que cobran los demás. Lo suyo, sí: es suyo. **Con Estook TPV** ve el precio de venta de lo que sirve, el total de sus mesas y sus propios cobros del turno: sin eso no se puede cobrar. El total del local, no.

## 1.4 Cocinero

**Entra y ve:** su turno, lo que caduca y sus tareas. La hoja de producción del día, cuando se encienda con las elaboraciones (0090).

**Su rueda:** Escandallos, Almacén (registrar), Servicio (APPCC y mermas) y Calendario.

**Lo que hace especial su experiencia:** **las fichas técnicas** de la casa en el móvil, con gramajes y los pasos con sus fotos, **sin un solo importe**, y **escaladas a las raciones que vaya a hacer** (0092). Sin modo cocina (en servicio, Estook TPV; 0090) y sin «ya la sé» (0092).

**Qué no ve:** **ningún importe.** Ni coste de línea, ni coste total, ni margen, ni precio recomendado. **Esa columna no existe para él**, tampoco en la respuesta del servidor. La pantalla de cocina del TPV es igual: platos, tiempos y notas, sin un precio.

**Compras no la ve**: ni la pestaña, ni los pedidos, ni los proveedores, ni las entregas del Calendario. Solo **el pedido al que le invita** el jefe de cocina o el gerente: le llega a la campana, al móvil y al chat, lo rellena sin precios y avisa. **No lo envía ni lo cancela**, y ya enviado no lo cambia (Richi, 21-dic; [0199](../decisiones/0199-la-lista-del-19-dic.md), apartado 23).

**Y como el camarero:** ficha, apunta mermas sin ver lo que valen y ve **sus** horas. Las de sus compañeros, no.

## 1.5 Jefe de sala

Todo lo del camarero, y además: el cuadrante de sala en borrador y publicado, los fichajes y las horas **de la sala** —camareros y jefes de sala—, sin lo que cobra nadie, las ventas del turno con su ticket medio, los agotados, y proponer cambios en la carta **sin publicarlos**.

No ve costes de materia prima ni escandallos con importes.

## 1.6 Jefe de cocina

**Su Panel:** gasto de cocina contra objetivo, platos bajo objetivo, valor en cámara, caducidades de la semana, pedidos por recibir y APPCC pendiente. Y **lo de cocina**: food cost, mermas y desviación, sin la parte de personal de sala ni la de facturación.

**Y manda los pedidos** (M7). **Empezar un pedido es del jefe**, que puede invitar a un cocinero a rellenar lo que falta si no está; **recibirlo, registrar una compra, leer un albarán o un tique y devolver al proveedor, solo del jefe de cocina, el gerente y los de arriba**, porque el papel trae los precios (Richi, 21-dic; [0199](../decisiones/0199-la-lista-del-19-dic.md), apartado 21). El cocinero firma en la puerta y deja el papel. **Mandarlo al proveedor, o cancelar uno ya mandado, compromete dinero del local** y pide `accion.enviar_pedidos`, que tienen el jefe de cocina, el gerente, el responsable de área, dirección y compras central. Al cocinero no se le esconde el botón: se le dice quién lo manda, y a quien puede le sale como borrador por mandar ([decisión 0032](../decisiones/0032-las-compras-se-mandan-se-reciben-y-se-concilian.md)). Las facturas, lo pactado y la comparativa de precios son de quien ve precios de compra.

**Manda en:** Almacén entero, Escandallos entera, la parte de cocina de la Carta, el APPCC, el cuadrante de cocina y las fichas de su equipo. Ve los fichajes y las horas **de la cocina** —cocineros y jefes de cocina—, sin lo que cobra nadie.

**Ve las ventas** (23-sep-2026, migración 0041): las del día, el ticket medio y los cierres de caja, porque «puede necesitar saber qué sale o qué no». Con el precio de compra que ya tenía, le sale también el food cost. **Solo verlas**: la caja la cierra quien lleva el local o la sala, y **la reabre la misma persona, escribiendo por qué** (M16a, [0105](../decisiones/0105-m16a-la-jornada.md)): no hace falta un permiso más. Lo que sale plato a plato llega con el TPV (Fase 4); hasta entonces las ventas son las del cierre del día.

**No ve:** el margen global del negocio, el coste de personal de sala, la facturación ni la parte de plan y facturación de Ajustes.

## 1.7 Gerente

Todo lo de su local. Es quien tiene el Panel completo, quien pone los objetivos, quien invita y quita accesos —**a quien está por debajo**: a otro gerente lo gestiona quien está por encima de los dos, y nadie da un rol que sea el suyo o esté por encima (decisión 0034)—, quien conecta el TPV y **las integraciones**, y quien recibe los avisos de negocio. Ve las horas de todo el local y **pone lo que cobra cada uno**, salvo a quien está por encima de él y a sí mismo. Marca dónde está el local para los fichajes y elige cómo entran las ventas.

**No ve:** los directos entre dos empleados en el chat, ni otros locales de la organización si no se le han dado.

## 1.8 Gestoría

Entra en una vista aparte, **sin las apps del restaurante** ([0243](../decisiones/0243-la-gestoria.md)). Dos cosas:

- **El trimestre**, para descargarlo: el IVA por tipos, las ventas por forma de cobro, las compras por proveedor y las horas del equipo; en Excel, PDF y los formatos de A3, Sage, Contasol y Holded, con lo que hay que revisar dicho.
- **Los tickets y las facturas** del local, con su estado ante Hacienda, si cobra con Estook.

**Solo lectura**, y solo de los locales que se le asignen. **Mandárselo por correo es de la dirección**, que lo hace desde Negocio › Dinero › Gestoría.

**No ve** fichas técnicas, ni recetas, ni el chat, ni datos personales del equipo más allá de las horas.

## 1.9 Roles de organización

- **Chef corporativo:** Escandallos y Carta de todos los locales, más el catálogo maestro de recetas. Nada de personal ni de facturación.
- **Compras central:** Almacén y proveedores de todos los locales, contratos marco y la comparativa de precios entre locales. Nada de recetas ni de personal.
- **RRHH:** Equipo y Calendario de todos los locales, con costes de personal. Sin acceso a materia prima ni a márgenes.
- **Administrador de cuenta:** plan, facturación, licencias, altas de local y de personas. Sin acceso a la operación diaria, salvo que se le dé expresamente.

**Lo de toda la organización es de quien tiene un puesto de toda ella** (la Auditoría 3, migración 0137): el nombre del negocio, exigir el doble factor a todos, el correo de recuperación y **dar un puesto de toda la organización o de un área** (RRHH, gestoría, chef corporativo, compras central, area manager). Una gerente o un area manager, aunque lleven Ajustes en su local, no lo cambian ni lo ven en Ajustes.

- **Dirección o propietario:** todo, en todos los locales.

## 1.10 Las horas y lo que cobra cada uno

Dos cosas distintas, con dos reglas distintas ([decisión 0025](../decisiones/0025-fichar-pide-donde-y-no-bloquea.md)). **Las decide la base de datos**, no la pantalla.

| Quien mira                    | Horas y fichajes de                | Lo que cobra                                                                 |
| ----------------------------- | ---------------------------------- | ---------------------------------------------------------------------------- |
| Camarero, cocinero            | sí mismo                           | lo suyo                                                                      |
| Jefe de sala                  | la sala: camareros y jefes de sala | lo suyo                                                                      |
| Jefe de cocina                | la cocina: cocineros y jefes       | lo suyo                                                                      |
| Gerente                       | todo el local                      | el de todo el local; **lo pone, menos a quien está por encima y a sí mismo** |
| Area manager, dirección, RRHH | sus locales                        | el de sus locales, con la misma regla: nunca hacia arriba                    |

**Cada uno ve lo que cobra él.** El de los demás se ve y se pone con el permiso de coste de personal, que se puede dar o quitar a mano; a quien no lo tiene **ese dato no le llega**. Y corregir un fichaje es de quien tiene Equipo, con nombre y motivo, siempre.

## 1.11 Los avisos del Calendario

Los publica quien puede editar el Calendario —gerente, jefes—, y **elige qué roles los ven**: toda la plantilla, solo la cocina, solo la sala. Lo filtra la base de datos, como las horas. Lo que publican los módulos —entregas, caducidades, turnos— lo ve quien ve ese módulo: una entrega, quien lleva compras; un turno, su dueño y quien lleva a esa persona ([decisión 0031](../decisiones/0031-el-calendario-recoge-lo-de-todos.md)).

**Desde la reorganización del 11-nov-2026** ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 1.1; Plan, M14), **construido en la Ampliación 4** ([0153](../decisiones/0153-la-ampliacion.md), sección 18): quien pone un recordatorio en Calendario › Equipo es **el gerente, los jefes o RRHH** (quien edita el Calendario), y elige si es **general, solo de sala o solo de cocina**; ese grupo recibe el aviso a la hora que se elija, y cada día si son varios. **Cada empleado tiene sus notas personales**, con recordatorio si quiere: **no las ve nadie más, tampoco el gerente**. Y **las vacaciones**: los jefes se las ponen a su equipo, o el empleado las pide y su jefe las valida o propone otros días; cada uno ve su saldo y nadie el de otro, salvo quien lleva a esa persona.

**El Tablón** es otra cosa: el corcho de la cocina, en el Panel ([decisión 0049](../decisiones/0049-almacen-inventario-congelado-tablon-y-carta.md)). **Escribe cualquiera del local**, a su nombre —quien más lo usa es la sala, con las reservas—, para todos o para la cocina o la sala: la cocina no ve lo de sala ni la sala lo de cocina, y quien lleva las dos lo ve todo. Cada uno marca **leído** lo suyo; **quien la escribió ve quién la ha leído**, y **quien lleva al equipo** (quien ve Equipo) ve además **quién falta** de a quien lleva. La quita su autor o quien lleva al equipo. Con hora, sale también en el Calendario y, una vez leída, en «Hoy», con la misma regla de quién la ve.

---

## 1.12 Sala, cocina, cobro y facturas

_Solo en locales que cobran con Estook TPV. Es la propuesta por defecto: el gerente la ajusta por rol dentro de lo que permite M1, y **la decide la base de datos**, no la pantalla._

| Acción                                                                                                                            | Camarero                                                                             | Jefe de sala                       | Gerente                       | Otros                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Tomar nota y mandar a cocina                                                                                                      | Sí                                                                                   | Sí                                 | Sí                            | Area manager, dirección, **cocinero y jefe de cocina** (todos, cada uno con su PIN: 0119)                                      |
| **Marcar un plato agotado**                                                                                                       | Sí                                                                                   | Sí                                 | Sí                            | **Cocinero y jefe de cocina: son los primeros en saberlo**                                                                     |
| Quitar un plato **antes** de mandarlo                                                                                             | Sí                                                                                   | Sí                                 | Sí                            |                                                                                                                                |
| Quitar un plato **ya en cocina**                                                                                                  | Lo pide; lo aprueba un jefe con su PIN                                               | Sí, con motivo                     | Sí, con motivo                | Quien lo quita dice cuánto estaba hecho, y va a merma (0199)                                                                   |
| **Marchar** el siguiente pase                                                                                                     | Sí                                                                                   | Sí                                 | Sí                            | **Nunca la cocina**: no ve la mesa (0106)                                                                                      |
| **Quedarse una mesa** o **pasarla** a otro camarero                                                                               | **Cualquiera** (0107: el control de toda la sala)                                    | Cualquiera                         | Cualquiera                    |                                                                                                                                |
| **Pedir, mandar y marchar en la mesa de otro**                                                                                    | Sí: la venta sigue siendo de su camarero y el plato queda a nombre de quien lo pidió | Sí                                 | Sí                            |                                                                                                                                |
| **Tachar un plato** que sale de cocina                                                                                            | No                                                                                   | No                                 | Sí                            | Cocinero y jefe de cocina                                                                                                      |
| **Recuperar** una mesa que se fue a «Fuera»                                                                                       | No                                                                                   | No                                 | Sí                            | Cocinero y jefe de cocina                                                                                                      |
| **Las reservas** (M32, 0153): reservar, sentar, cambiar y cancelar (`accion.tomar_nota`)                                          | Sí                                                                                   | Sí                                 | Sí                            | Las enciende y las ajusta quien lleva los Ajustes del TPV                                                                      |
| **Los clientes y «En espera»** (0153, 5 · 3): su ficha, VIP, alergias con su sí y nota (`accion.tomar_nota`)                      | Sí, sin el gasto                                                                     | Sí                                 | Sí                            | El gasto medio, quien ve las ventas (`dato.ventas`); borrar a un cliente, quien lleva los Ajustes del TPV                      |
| Configurar **las pantallas** de cocina                                                                                            | No                                                                                   | No                                 | Sí                            | Jefe de cocina                                                                                                                 |
| Invitar o descontar                                                                                                               | No: lo pide, y lo aprueba un jefe con su PIN                                         | **Hasta su límite**, con motivo    | Sí, con motivo                |                                                                                                                                |
| Cobrar, en la caja y en el comandero; el efectivo, en la caja (`accion.cobrar`, 0144, 0145)                                       | Sí, si el local lo permite (encendido por defecto)                                   | Sí                                 | Sí                            | Area manager, dirección, **cocinero y jefe de cocina** (0119)                                                                  |
| **Llevar pedidos a domicilio**, cobrarlos en la puerta y recibir su dinero en la caja (`accion.cobrar`, 0255)                     | Sí, si el local lo permite; anular lo no entregado, no                               | Sí, salvo anular                   | Sí                            | Los de cobrar. Quien reparte solo ve lo suyo y lo que está para salir, con su comandero o con un móvil que solo reparte (0256) |
| Factura de un ticket y sus copias (`accion.factura_de_un_ticket`, 0137)                                                           | Sí, sin ver nada fiscal                                                              | Sí                                 | Sí                            | Area manager, dirección, administrador de cuenta                                                                               |
| En Estook, Negocio › Dinero: lo que queda, Ventas, Cobros y Tickets y facturas (0145, 0242); los camareros facturan en Estook TPV | No                                                                                   | Solo si se le da Negocio           | Sí                            | Area manager, dirección                                                                                                        |
| Factura a mano, la señal y marcar lo cobrado (`accion.factura_a_mano`, 0137)                                                      | No, salvo que la dirección se la dé                                                  | Sí                                 | Sí                            | Area manager, dirección, administrador de cuenta                                                                               |
| Devolver, con motivo (`accion.devolver`, 0140)                                                                                    | No                                                                                   | No                                 | Sí, con motivo                | Area manager, dirección, administrador de cuenta                                                                               |
| Corregir los datos del cliente, y lo que rechaza Hacienda (`accion.corregir_datos`, 0140)                                         | No                                                                                   | No                                 | Sí                            | Dirección                                                                                                                      |
| Anular lo que nunca debió existir, con motivo (`accion.anular`, 0140)                                                             | No                                                                                   | No                                 | Sí, con motivo                | Dirección                                                                                                                      |
| Abrir y cerrar caja, «Cómo va» y **recibir la caja entregada** (`accion.llevar_la_caja`, 0144, 0152)                              | No, salvo que el local encienda «También camareros»; si no, lo aprueba un encargado  | Sí                                 | Sí                            | Area manager, dirección. Lo contado, a nombre de quien abre o cierra                                                           |
| **Llevar su bolsa** y liquidarla (si el local la usa)                                                                             | La suya                                                                              | La suya, y recibe las de los demás | Sí                            |                                                                                                                                |
| **Abrir el cajón sin venta**                                                                                                      | No                                                                                   | Sí, con motivo                     | Sí, con motivo                |                                                                                                                                |
| **Ver el informe X** de la caja                                                                                                   | Lo suyo del turno                                                                    | Sí                                 | Sí                            |                                                                                                                                |
| **Aceptar o rechazar un pedido de reparto**                                                                                       | Sí, si el local lo permite                                                           | Sí                                 | Sí                            | Jefe de cocina                                                                                                                 |
| **Pausar la tienda** en una plataforma de reparto                                                                                 | No                                                                                   | Sí                                 | Sí                            | Jefe de cocina: es quien sabe si la cocina da abasto                                                                           |
| **Conectar un datáfono o un canal de reparto**                                                                                    | No                                                                                   | No                                 | Sí                            | Dirección, administrador de cuenta                                                                                             |
| Ver y llevar la facturación: la empresa, las series y cómo factura (`accion.alta_de_facturacion`, Ajustes › Facturación)          | No                                                                                   | No                                 | Solo si la dirección se la da | **Dirección, siempre**; ella se la da a quien quiera (administrador de cuenta, area manager, gerente o gestoría)               |
| **Vincular un aparato** (sacar su código), cambiar su función o **desvincularlo** (`accion.vincular_aparatos`)                    | No                                                                                   | No                                 | Sí                            | Area manager, dirección, administrador de cuenta                                                                               |
| **Ajustes del TPV**: la sala, los productos, impresoras, caja, PIN y bloqueo (`accion.ajustes_del_tpv`)                           | No                                                                                   | No                                 | Sí                            | Area manager, dirección; el jefe de cocina, lo de cocina y barra cuando llegue (T4, Anexo 11.13)                               |
| Ver tickets y facturas (`accion.ver_documentos`, 0137)                                                                            | Hoy y ayer, y lo demás por su número                                                 | Todos los del local                | Todos los del local           | Area manager, dirección, administrador de cuenta; gestoría, solo mirar                                                         |

**La autorización ante Hacienda** para que los registros se envíen en nombre del negocio **solo la da el titular de la empresa fiscal o su representante legal** ([0060](../decisiones/0060-la-empresa-fiscal.md)). Estook guarda quién la dio y cuándo, y no deja darla a nadie más aunque tenga el rol de gerente.

**La facturación es de la dirección** ([0128](../decisiones/0128-quien-lleva-la-facturacion.md)): lo fiscal es la cara del negocio ante Hacienda, y de fábrica solo la ve y la cambia la dirección, que es quien crea la cuenta. Ella se la da a quien quiera, local a local, desde Ajustes › Facturación › «Quién la lleva», de entre quien manda en ese local (administrador de cuenta, area manager, gerente o gestoría). A los demás no les llega ni a quién se le ha dado. Al titular no se le quita mientras lo sea.

**Tres piezas que valen para toda la tabla** ([0057](../decisiones/0057-quien-es-quien-en-el-tpv.md)), y que se cumplen en el servidor y en la base, no en la pantalla:

| Pieza           | Qué es                                                                                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Aprobación**  | Donde pone «lo pide; lo aprueba un jefe con su PIN»: el jefe teclea su PIN en el mismo terminal. Vale para una cosa, una vez, y caduca en dos minutos. Queda quién lo pidió, quién lo aprobó, qué, por qué y desde qué terminal |
| **Límite**      | Hasta cuánto puede un rol sin aprobación. De fábrica, el jefe de sala descuenta o invita hasta un 10 % de la cuenta; más, lo aprueba el gerente. El local lo cambia                                                             |
| **Solo lo mío** | El camarero ve **sus** tickets, **su** informe X y **su** bolsa. Lo decide la base                                                                                                                                              |

**El terminal y quién lo usa** (Anexo 11.3 y 11.4, [0107](../decisiones/0107-estook-tpv-el-tpv-entero.md), construido en T1, [0108](../decisiones/0108-t1-la-puerta.md)). Cada aparato se vincula una vez, con un código de un solo uso, y se le dice qué es: **caja, comandero (compartido o personal), pantalla de cocina, pantalla de barra, reparto o fichar**. **Entra quien teclea su PIN de 6 cifras, sin correo**, y todo lo que hace queda a su nombre hasta que el aparato se bloquea o entra otro. **Se bloquea solo**: la caja y el comandero compartido al acabar cada cobro y a los 2 minutos; el comandero personal, que solo abre su dueño, a los 10; las pantallas de cocina y de barra, nunca. **En el comandero solo entra quien ha fichado, siempre** ([0115](../decisiones/0115-cada-aparato-a-lo-suyo.md)): se ficha en la caja, donde se entra sin haber fichado. **Una persona sin correo** entra así y solo así: en los aparatos de su local.

**Dónde abre cada uno.** **Estook TPV solo se abre en un aparato vinculado** (0107), y abre en su función: el primero que entra cada día, en el inicio; tras un bloqueo, en las mesas. **Desde Estook no se entra al TPV con la sesión**: «Estook TPV», en Ajustes › Ventas y canales, para gerente y dirección, lleva a su puerta (vincular ese aparato) o a descargar la caja para Windows (Richi, 28-oct); el móvil de un camarero se vincula como su comandero personal. En Estook, el gerente abre el **Panel** de siempre, y lo que se vende se consulta en Servicio.

**Cocina:** el cocinero ve la pantalla de cocina sin importes: **el ticket entero de cada mesa**, sin partidas, y tacha lo que sale; **marchar es siempre de la sala** ([0106](../decisiones/0106-estook-tpv-la-sala-y-la-cocina.md)). El jefe de cocina, además, ordena prioridades.

**La caja:** el arqueo es **ciego de fábrica** y solo el gerente lo apaga en su local. Cada apertura del cajón sin venta sale en el informe X y en el Z **con quién y cuándo**, y eso no lo apaga nadie (Anexo, 10.6). **Con bolsa**, cada camarero liquida la suya en un cajón al acabar, contando sin ver lo esperado, y su descuadre queda a su nombre (Anexo, 5.5).

**Fogón**, con cualquier rol, puede explicar un ticket o una factura, pero **nunca emite, anula ni corrige** ninguno, ni lo ofrece como acción de un toque.

## 1.13 Lo que añade la reorganización del 11-nov

_Decidido por Richi el 11-nov-2026 ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md)), cada cosa en su módulo del Plan. **Construido**: la ficha (M13), la exportación de los fichajes y cada plan, lo suyo. **Por construir**: el APPCC (M16b)._

- **El APPCC (M16b).** El **gerente** lo configura: controles, equipos, frecuencias, límites, responsables y procedimientos. El **jefe de cocina y el jefe de sala** ejecutan y registran lo de su área. **Los trabajadores** hacen solo los controles que se les asignan: nunca se les obliga a rellenar todo el APPCC, y **sin nada asignado no lo ven**. Cada registro queda a nombre de quien lo hace. **Construido entero** ([0237](../decisiones/0237-el-appcc-el-dia-a-dia.md), [0238](../decisiones/0238-el-appcc-la-cocina.md) y [0239](../decisiones/0239-el-appcc-para-sanidad.md)): los papeles, «Para Sanidad», buscar un lote y retirarlo son de quien lleva el APPCC, y cada paso de una retirada pide además su permiso (la carta o el Almacén); el plan lo aprueba quien lo configura; la formación de una persona la ven ella y quien lleva el APPCC; los alérgenos los revisa quien lleva el APPCC y los lee quien apunta; la tablet la pone y la quita quien lo configura, y en ella cada uno apunta con sus permisos.
- **El contrato y la ficha del trabajador (M13).** El contrato, las nóminas y lo privado los ven **la propia persona y quien manda más que ella** (nunca entre iguales; RRHH, a todos menos al propietario; la Auditoría 3, migraciones 0137 y 0139), y Fogón solo para leerlo cuando el gerente lo sube. Lo que sale de él —jornada, convenio, vacaciones— lo confirma el gerente. El detalle, en «La ficha, las nóminas y las vacaciones», al final.
- **La exportación de los fichajes (M15)**, desde la ficha: quien lleva a esa persona, y cada uno los suyos.
- **Cada plan, lo suyo (S1; Plan, M26 y E5).** Lo que no lleva un plan lo niegan **el servidor y la base**, no solo la pantalla: Esencial no llega a nada de Pro ni de Estook TPV. Y **los datos de una empresa no los ve otra jamás**; una prueba lo intenta en cada pull request.

---

# 2 · El area manager

Cómo se pasa de ver seis locales a estar dentro de uno.

**Dicho por Richi el 11-nov-2026** ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 2.3; Plan, M24): al contratar varios restaurantes, quien los lleva recibe el rol de area manager. Al entrar ve **la lista de todos sus restaurantes** que usan Estook y, debajo, **un resumen de todos**: un top, los ingresos totales y separados. Puede **entrar en un local y verlo todo como su gerente**. **Solo los que tiene asignados**: lo decide la base, y una prueba lo intenta con uno ajeno.

**Cerrar un restaurante, y volver a abrirlo, solo quien lleva la cuenta de la empresa** ([0234](../decisiones/0234-cerrar-un-local.md)): lo niegan la API y la base. Ya cerrado, lo suyo lo ve y lo descarga quien lleva la empresa, y nadie apunta nada.

## 2.1 Al entrar

**Un area manager no entra en un local: entra en su [Centro de control](../decisiones/0230-el-centro-de-control.md).** Y lo primero que ve es lo que se sale, no una tabla ordenada alfabéticamente.

```
┌───────────────────────────────────────────────────────────────┐
│ ESTOOK       Zona Norte ▾                            🔔 3     │
├───────────────────────────────────────────────────────────────┤
│ ZONA NORTE · 4 locales           hoy · semana · mes           │
│                                                               │
│ Ventas hoy  9.412 € ▲6%     Margen medio  31,0 % ▼1,2         │
│                                                               │
│ ⚠ NECESITAN QUE VAYAS                                         │
│ ┌─────────────────────────────────────────────────────────┐   │
│ │ PUERTO  materia prima 36,4 % · 5 puntos sobre la media   │   │
│ │         3 dias seguidos          [ Ver ]  [ Entrar ]     │   │
│ ├─────────────────────────────────────────────────────────┤   │
│ │ PLAYA   APPCC de ayer sin registrar  [ Ver ] [ Entrar ]  │   │
│ └─────────────────────────────────────────────────────────┘   │
│                                                               │
│ TUS LOCALES                                                   │
│ ┌──────────┬──────────┬──────────┬──────────┬──────────┐      │
│ │ LOCAL    │ VENTAS   │ M.PRIMA  │ PERSONAL │ MARGEN   │      │
│ │ Centro   │ 3.104 €  │ 29,8 % ● │ 27,1 % ● │ 34,2 % ● │      │
│ │ Puerto   │ 2.870 €  │ 36,4 % ● │ 31,0 % ● │ 24,1 % ● │      │
│ │ Playa    │ 2.210 €  │ 30,1 % ● │ 28,4 % ● │ 33,0 % ● │      │
│ │ Estacion │ 1.228 €  │ 31,2 % ● │ 26,9 % ● │ 32,8 % ● │      │
│ └──────────┴──────────┴──────────┴──────────┴──────────┘      │
│                                                               │
│ RANKING · COMPRAS · ESTANDARES · VISITAS · CALENDARIO         │
└───────────────────────────────────────────────────────────────┘
```

**Arriba del todo solo lo que se sale**, con su explicación y dos botones: **Ver** abre el detalle sin salir del consolidado; **Entrar** cambia de contexto.

Y **cada línea de «necesitan que vayas» es una alerta de verdad**: con su causa, su impacto, su acción recomendada y su botón. No es un semáforo con un número al lado.

## 2.2 Entrar en un local y volver

Al pulsar **Entrar** en Puerto, el area manager ve **exactamente lo que vería su gerente**: el Panel completo del local, las siete apps, sus datos y sus avisos. No una versión reducida ni una de solo lectura. **Lo que no hace**, porque la tabla 1.12 lo deja al gerente del local o a la dirección: **corregir los datos de un documento fiscal ni anular uno** (lo fiscal es la cara del negocio ante Hacienda), ni ver la ficha privada de quien manda más que él (la dirección).

Lo único que cambia es que **queda claro dónde está**:

```
┌───────────────────────────────────────────────────────────────┐
│ ← Zona Norte │  BAR PUERTO ▾                        🔔 ⚙ 👤   │
└───────────────────────────────────────────────────────────────┘
```

- El **logo y el color** de la cabecera pasan a ser los del local, para que nadie apunte una merma en el sitio equivocado.
- A la izquierda, una flecha permanente **«← Zona Norte»** que devuelve al consolidado desde cualquier pantalla, en un toque.
- El selector de local sigue arriba: se puede saltar de Puerto a Playa **sin volver a pasar por el consolidado**.
- Y al volver, **el consolidado aparece donde se dejó**, no recargado desde cero.

**Qué puede hacer dentro de un local:** todo lo de un gerente, salvo tres cosas reservadas a la organización: tocar el plan y la facturación, crear o archivar locales, y modificar el catálogo maestro. Al intentarlo, **se le dice quién sí puede**.

**Auditoría:** cada acción registra que la hizo un area manager desde el contexto de ese local, y **el gerente puede verlo en su propia auditoría**. Nada de accesos invisibles.

## 2.3 En móvil

Lo mismo en columna: **una tarjeta por local ordenada por lo que necesita atención**, no alfabéticamente.

```
┌─────────────────────────────┐
│ ⚠ PUERTO                    │
│ M. prima 36,4 %  ▲5 pts     │
│ 3 avisos · APPCC al dia     │
│ [ Entrar → ]                │
├─────────────────────────────┤
│ CENTRO                      │
│ Todo en objetivo            │
│ [ Entrar → ]                │
└─────────────────────────────┘
```

Y una barra fija abajo: **Locales · Visitas · Calendario · Más**.

## 2.4 El calendario del area manager

Su calendario **no es el de un local: es el de todos**. Con filtro por local y por tipo, ve de un vistazo sus visitas programadas, las entregas grandes, los eventos, los cierres y las vacaciones aprobadas de los responsables. Y desde ahí programa su ruta de la semana.

---

# 3 · Visitas y auditorías de local

Hoy esto se hace con una libreta o un Excel en el móvil, y se pierde. **Es de lo que más piden las cadenas.**

## 3.1 Las plantillas

Las monta dirección o el area manager, **una vez**, y se reutilizan. Una plantilla tiene bloques, y cada bloque tiene puntos:

```
PLANTILLA · Visita mensual de local
├── IMAGEN Y LIMPIEZA                      peso 20 %
│    · Fachada y entrada          0-5 · foto obligatoria
│    · Aseos                      0-5 · foto obligatoria
│    · Sala y mobiliario          0-5
│    · Uniformidad del equipo     0-5
├── COCINA Y PRODUCTO                      peso 35 %
│    · Orden en camaras           0-5 · foto obligatoria
│    · Etiquetado y caducidades   si/no · critico
│    · Gramajes segun ficha       0-5
│    · APPCC al dia               si/no · critico · automatico
├── EQUIPO                                 peso 20 %
│    · Cuadrante publicado        si/no · automatico
│    · Fichajes sin incidencias   si/no · automatico
│    · Formacion al dia           0-5   · automatico
└── GESTION                                peso 25 %
     · Inventario del mes hecho   si/no · automatico
     · Desviacion bajo el 3 %     si/no · automatico
     · Mermas justificadas        0-5
```

**Tres tipos de punto:**

- **Manual:** lo puntúa la persona que visita, de 0 a 5 o sí/no, con nota y foto.
- **Automático:** Estook lo rellena solo con lo que ya sabe. Si el APPCC de la semana está completo, ese punto sale verde sin que nadie lo toque. **Esto es lo que ninguna hoja de Excel puede hacer, y es la razón de que la auditoría viva aquí.**
- **Crítico:** un fallo en un punto crítico **marca la visita como no superada**, aunque la nota media sea alta.

Las plantillas viven en el catálogo maestro, así que **todos los locales del grupo se auditan con la misma vara**.

## 3.2 La auditoría que se rellena sola

Los puntos automáticos no son cuatro: son **todo lo que Estook ya sabe**. Antes de que el area manager llegue al local, la visita ya trae detectado:

| Lo que detecta solo      | De dónde lo saca                                |
| ------------------------ | ----------------------------------------------- |
| APPCC incompleto         | Servicio · registros del periodo                |
| Inventario atrasado      | Almacén · fecha del último inventario           |
| Desviación elevada       | Almacén · brecha entre food cost teórico y real |
| Fichajes anómalos        | Equipo · planificado contra fichado             |
| Formación pendiente      | Escandallos · fichas sin aprender por su equipo |
| Documentación incompleta | APPCC · revisiones de equipos vencidas          |
| Problemas de stock       | Almacén · bajo mínimo y stock negativo          |
| Tareas sin cerrar        | Calendario · tareas vencidas                    |

> El area manager llega al local **a mirar lo que un ordenador no puede ver** —la limpieza, el trato, cómo sale el plato— porque el resto ya está puntuado.

## 3.3 La visita, en el móvil y sin cobertura

El area manager llega al local, abre **Visitas → Nueva visita**, elige la plantilla y recorre los bloques.

- Una pantalla por bloque, con los puntos en lista grande.
- **Puntuar es un toque.** La nota y la foto, opcionales salvo donde sean obligatorias.
- Los puntos automáticos ya vienen resueltos, con su dato al lado: «APPCC 6 de 7 días ✓».
- **Funciona sin cobertura** y sube al recuperar señal. Las cámaras de muchos locales no tienen wifi.
- Al terminar: nota global ponderada, puntos críticos fallados, y **firma del area manager y del responsable del local** en la pantalla.

## 3.4 El informe y, sobre todo, el seguimiento

> **Una auditoría que no genera acciones no sirve para nada.**

```
VISITA · Bar Puerto · 14 de agosto
Nota global 3,8 / 5          ⚠ 1 punto critico fallado
──────────────────────────────────────────────────
  Imagen y limpieza  4,2      Cocina y producto  3,1
  Equipo             4,5      Gestion            3,6

ACCIONES (se crean como tareas con responsable y fecha)
  · Reetiquetar camara de pescado      Luis   18 ago  ⧗
  · Repasar gramaje del pulpo          Luis   20 ago  ⧗
  · Pintar el marco de la entrada      Ana    31 ago  ⧗
```

- **Cada acción es una tarea de verdad**, con responsable y fecha, que aparece en el Calendario y en el Panel de quien la tenga.
- **La visita siguiente empieza revisando las acciones de la anterior.** Ese es el bucle que hace que sirva.
- Se genera el PDF de la visita con las fotos, para el local y para dirección.
- Y en el consolidado: **evolución de la nota de cada local y comparativa entre locales**, que es lo que dirección quiere ver.

## 3.5 Quién ve qué de una auditoría

|                              | Dirección | Area manager   | Gerente del local | Su equipo |
| ---------------------------- | --------- | -------------- | ----------------- | --------- |
| Ver la visita de su local    | ✓         | ✓              | ✓                 | —         |
| Ver visitas de otros locales | ✓         | solo los suyos | —                 | —         |
| Comparativa entre locales    | ✓         | solo los suyos | —                 | —         |
| Crear plantillas             | ✓         | —              | —                 | —         |
| Hacer una visita             | ✓         | ✓              | autoevaluación    | —         |
| Las acciones que le tocan    | ✓         | ✓              | ✓                 | ✓         |

**En un local independiente también sirve:** el gerente se pasa su propia plantilla una vez al mes y tiene el mismo informe, las mismas acciones y la misma evolución. Sin area manager, pero con el mismo bucle.

> **La autoevaluación es una idea que merece la pena:** el propio gerente puede pasarse la plantilla antes de que llegue la visita. Deja de ser un examen sorpresa y pasa a ser una herramienta, **y los locales mejoran solos**.

---

# 4 · Nuestro panel de administración

En `estook.com/admin/` (`admin.estook.com` se reconsidera en M27). **Solo para nosotros**, con doble factor obligatorio y sesión de ocho horas. Es lo que nos permite no vender a ciegas.

> **Desde el 16 de septiembre de 2026** ([decisión 0041](../decisiones/0041-el-panel-de-administracion.md)), el detalle de clientes, vendedores y códigos, ventas y auditoría está en **[`docs/panel-de-administracion.md`](../panel-de-administracion.md)**, que manda sobre esta sección donde las dos hablan de lo mismo. Lo que cambia aquí: **ser admin es de la plataforma, no un rol de una organización**; el cliente es la organización que ya existe; y el admin **sí escribe en lo comercial** —contrato, plan, notas— y **nunca en los datos del restaurante** (4.8).

## 4.1 Inicio

```
ESTOOK ADMIN                              hoy · 7 dias · mes
──────────────────────────────────────────────────────────────────
CLIENTES     Activos 84   Prueba 19   Solo lectura 6   Baja 3
INGRESOS     4.116 €/mes recurrente        ▲ 312 € este mes
COSTE IA     118 €    Google 74 €    Infra 46 €    → 5,2 %
ACTIVACION   De 19 pruebas, 11 han pasado de 10 fichas (58 %)
──────────────────────────────────────────────────────────────────
⚠ ATENCION
 · Bar Marina lleva 6 dias sin entrar (era Pro, alta hace 3 semanas)
 · Casa Nieves gasto 1,84 € de IA ayer · 4,2 veces su media
 · Conector Glop: 3 locales con error de credenciales
 · Uber Eats: 2 pedidos rechazados por tiempo en Bar Centro
 · 2 pagos fallidos pendientes de reintento
```

## 4.2 Clientes

Lista con buscador y filtros por plan, estado, TPV, antigüedad y salud. La ficha de un cliente lleva:

- **Identidad:** organización, locales, CIF, contacto y desde cuándo.
- **Plan y facturación:** plan, importe, método de pago, próximas y últimas facturas, historial de cambios.
- **Uso real:** entradas por semana y por persona, qué apps usa y **cuáles no ha abierto nunca**, documentos generados, preguntas a Fogón.
- **Salud de los datos:** el mismo indicador que ve el cliente. **Es la mejor señal temprana de una baja:** cuando la salud cae y las entradas bajan, ese cliente se va en seis semanas.
- **Estado del conector:** qué TPV, por qué vía, si llegó a completarse el asistente o se quedó a medias, última sincronización, artículos sin emparejar y errores recientes. **Un cliente que no termina de conectar el TPV en la primera semana es el que más se va**, así que sale marcado.
- **Estado de las integraciones:** qué canales de reparto tiene conectados, tasa de aceptación a tiempo, pedidos perdidos por plazo y errores de webhook.
- **Coste que nos genera:** IA, Google e infraestructura del mes, y su margen real.
- **Soporte:** conversaciones, incidencias y notas internas.

## 4.3 Acceso a los datos de un cliente

La parte delicada, y la única forma honesta de hacerla:

1. Un administrador **pide acceso indicando el motivo y el tiempo** (por ejemplo, 60 minutos).
2. **El cliente recibe un aviso y lo autoriza.** Sin autorización no se entra, salvo en una urgencia de seguridad, que queda marcada como tal y se notifica igualmente.
3. Se entra **en solo lectura** y con una **banda roja permanente** en la pantalla que dice de quién es la sesión.
4. Todo queda en la **auditoría del cliente, visible para él**, y el acceso caduca solo.

> **Nunca se entra sin dejar rastro. Nunca se escribe en los datos de un cliente.**

## 4.4 Producto

Métricas que dicen si esto funciona: **activación** (cuántos llegan a 10 fichas y a la primera venta importada), **retención** por semanas desde el alta, **embudo del onboarding** con el paso exacto donde la gente abandona, uso por app, **avisos de Fogón aplicados frente a cerrados sin actuar**, y NPS con su comentario.

Y dos más que dicen si la inteligencia sirve: **cuántas propuestas de Fogón se aprueban frente a las que caducan**, y **cuántas alertas se resuelven frente a las que se posponen**. Una propuesta que nadie aprueba y una alerta que todo el mundo pospone son la misma señal: no valía.

## 4.5 Integraciones y conectores

Estado de Stripe, Google, correo, push y del proveedor de IA. Y una tabla propia de conectores **por TPV**: cuántos locales con cada uno, tasa de error, última sincronización, y **qué formatos de fichero han cambiado**. Cuando un TPV cambia su formato, esta pantalla lo enseña **antes de que llame el cliente**.

Y otra por **canal de reparto**: locales conectados, pedidos por día, tasa de aceptación dentro de plazo, webhooks rechazados por firma y errores de la API del proveedor.

## 4.6 Costes y alarmas

Coste por cliente y por día, con **alarma de anomalía** cuando alguien supera 1,3 veces su media de siete días. Tope diario de IA y de Google de toda la empresa **con corte automático**. Y el **margen real por plan**, que es la cifra que dice si un precio está bien puesto.

## 4.7 Soporte y comercial

Bandeja de incidencias **con contexto** (local, rol, pantalla y última acción, que llegan solos). Peticiones de demostración de cadenas. Lista de espera de «a medida». Y **la lista de TPV y de integraciones pedidos y no soportados, ordenada por cuántos los han pedido**: es la que decide qué conector se construye después.

## 4.8 Lo que el panel interno no hace

- **No permite escribir en los datos del restaurante** (almacén, compras, personas, horarios, ventas, tickets y facturas).
- **Nunca toca la facturación de un cliente:** ni edita, ni anula, ni reenvía, ni da de baja su NIF en el proveedor de VeriFactu. Ve el estado de los envíos para dar soporte, y nada más.
- Lo comercial —contrato, plan y notas— es nuestro y sí se edita, con auditoría (0041).
- No permite ver el chat del equipo de nadie.
- No permite descargar datos personales de empleados.
- **No tiene un botón de «entrar como» sin autorización.**
- Y no guarda nada que no esté en la auditoría del cliente.

## La ficha, las nóminas y las vacaciones (la Ampliación, 0153)

_Lo decide la base de datos, no la pantalla (migraciones 0127 a 0129). **«Su gente» es quien manda menos que él** (la Auditoría 3, migración 0137): nunca hacia arriba ni entre iguales, como lo que cobra cada uno (1.10). Una gerente no ve la ficha de la dirección ni la de otra gerente; el area manager no ve la de la dirección. **RRHH lleva la de todos menos la del propietario** (Richi, 27-nov; migración 0139)._

| Qué                                                              | La propia persona                                    | Jefe de sala o de cocina                        | Gerente, dirección y RRHH                 |
| ---------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------- | ----------------------------------------- |
| Las condiciones de la ficha (jornada, contrato, vacaciones)      | Las ve                                               | Las de su gente                                 | Las de su gente, y las rellena            |
| Lo privado: DNI, teléfono, domicilio, sueldo, contrato y nóminas | Lo ve y lo descarga                                  | No                                              | Lo de su gente (`dato.datos_del_equipo`)  |
| Pedir vacaciones                                                 | Sí                                                   | Sí (las contesta quien manda más)               | Sí (las contesta quien manda más)         |
| Aprobar, proponer otras fechas o rechazar; ponérselas a alguien  | No las suyas                                         | Las de su gente (`accion.gestionar_vacaciones`) | Las de su gente                           |
| Cambiar o anular unas aprobadas, con su acuerdo; o por una baja  | Contesta a lo que le proponen                        | Las de su gente                                 | Las de su gente                           |
| Subir una nómina                                                 | Solo quien lleva las del equipo, y solo el documento | No                                              | Las de su gente (`dato.datos_del_equipo`) |
| Las horas del mes, y su papel                                    | Las suyas                                            | Las de su gente                                 | Las de su gente                           |
