# 0181 · M29 · 1 · 1 · Para llevar del local

**Fecha:** 11 de diciembre de 2026
**Estado:** **hecha** en la rama `m29-uber-eats`, en su PR: migración 0160, la API y Estook TPV. Sus
pasos: [Para llevar del local](../pasos/pasos-de-para-llevar-del-local.md). **Revisada a fondo el 11-dic,
antes de fusionar** (Richi lo pidió): dos arreglos, en el apartado 5.
**Sale de:** Richi, 11-dic, al ver la maqueta rehecha de la
[0180](0180-m29-uber-eats-antes-de-la-auditoria-y-para-llevar.md): «1- visto me gusta 2- si me parece
bien. listo. hazlo.» Es decir: **la maqueta, aprobada**, y **sí a recordar a los clientes por su
teléfono** (0180, 7.2).
**Maqueta:** [`docs/maquetas/m29-para-llevar-y-uber-eats.html`](../maquetas/m29-para-llevar-y-uber-eats.html).

## 1 · M29 · 1, en dos PR

- **M29 · 1 · 1 · Para llevar del local** (esta): el tablero, la hoja del cliente, la venta rápida sin
  «Para llevar», los clientes que se recuerdan y Ajustes › Integraciones con el tiempo de
  preparación.
- **M29 · 1 · 2 · Uber Eats, los pedidos** (la siguiente): conectar, recibir con su aviso, aceptar y
  rechazar, listo en Uber, pausar y «vamos con retraso», y quién factura.

**Por qué.** Lo del local no necesita nada de Uber y sirve desde el primer día. Lo de Uber necesita
las tiendas de prueba que da su soporte, el secreto en Supabase, la dirección de los avisos ya
desplegada y saber **quién factura un pedido de Uber** (0180, apartado 3). Dos PR más pequeñas se
revisan y se prueban mejor. **El orden no cambia**: la auditoría de Estook TPV va justo después de
M29 · 1 entera, con las dos dentro.

## 2 · Lo que hay

**El tablero** (`#/llevar`), en todos los aparatos de sala. Tres columnas con su scroll; por debajo de
1024 px, tres pestañas con su número.

| Columna      | Qué hay                                                                                                                                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Nuevos**   | Hasta que llegue Uber: «Los pedidos de Uber Eats, aquí» (muy pronto) y, en la caja, el botón a Ajustes › Integraciones. Debajo, **Programados**: lo del local para más tarde, con la hora a la que pasa a cocina |
| **En curso** | Por la hora a la que sale: el reloj con lo que queda, **ámbar** cuando quedan los minutos de Ajustes y **rojo** si se pasa; los platos con sus notas, el piso y la nota del repartidor, «con 50 €» y **Listo**   |
| **Acabados** | **«Esperan a que los recojan»**, con **Cobrar** (o **Entregado** si ya se pagó), y **«Ya salieron»**: los ocho últimos de la jornada y «Ver los N de hoy», que lleva a Tickets                                   |

Arriba, **Uber Eats, Glovo y Just Eat en «Próximamente»** (en la caja llevan a Ajustes ›
Integraciones) y el botón naranja **«Para llevar del local»**. Tocar una tarjeta abre su cuenta, como
una mesa.

**La hoja del cliente** (`#/llevar/nuevo`), dos columnas como la maqueta: ¿cómo se lo lleva? (lo
recoge o a domicilio), teléfono y nombre, la calle, el piso y la nota si va a domicilio; ¿para
cuándo? (lo antes posible, «sobre las 21:49», o a una hora: los cuartos siguientes u otra hora); ¿cómo
paga? (efectivo, tarjeta y **Bizum si el local lo usa**) y, en efectivo, con cuánto (justo, 20, 50 o
100 €). **«Seguir con el pedido»** deja la venta rápida a su nombre: arriba, quién es, dónde y cómo
paga, con **«Cambiar»** (en el móvil, siempre a la vista encima de la carta); abajo, **un solo botón,
«Mandar a cocina»**, que la abre para llevar y vuelve al tablero.

**El cliente que se recuerda** (Richi, sí a la 7.2): con nueve cifras del teléfono, si ya pidió, sale
**«Ane ya ha pedido 2 veces»**, con su calle, y **«Usar»** pone su nombre y su dirección. Se guarda
**solo en su local**: la tabla nueva `entrega_de_la_cuenta` (cómo se lo lleva, el teléfono, la calle,
la forma de pago prevista y con cuánto) y tres campos nuevos en el cliente del local (la dirección,
el piso y la nota), que rellena la base sola al abrir la cuenta. **Se borra como lo de las reservas**:
a los ocho meses la entrega se queda sin teléfono, dirección ni nota, y el cliente que lleva ocho
meses sin reservar ni pedir se borra. Sale también en la app, en Servicio › Reservas › Clientes, y
**borrarlo ahí** (su derecho, RGPD art. 17) deja sus pedidos para llevar sin teléfono, calle ni nota.

**Listo y cobrar.** «Listo» saca el pedido de la cocina (lo da por salido en la cocina y la barra) y lo
pasa a Acabados. Si la cocina tacha todo antes, **pasa solo**. «Cobrar» es el cobro de siempre (0144),
con la forma que se apuntó; cobrado entero y sin nada pendiente, **la cuenta se cierra sola** y sale en
«Ya salieron».

**La venta rápida, sin «Para llevar»** (0180, 4.3): quedan «Nombre o número» y «Pasar a una mesa».
Lo mandado y sin cobrar sale arriba, en **«2 sin cobrar»**: su nombre o número, desde cuándo y lo que
debe; tocarlo lo abre como una mesa. En el móvil, el botón va encima de la barra del total.

**La sala, solo con sus zonas.** Se quitan la zona «Barra» del plano y «+ En barra o para llevar»: lo
de la barra sin taburete se hace en la rápida y lo de llevar, en su tablero (0180, apartado 6).

**Ajustes del TPV › Integraciones**, en «El servicio», con el enchufe verde. Las tres plataformas en
«Próximamente» y, **para todos los pedidos**, **el tiempo de preparación** (15 min de fábrica, de 5 en
5, de 5 a 120) y **en ámbar cuando quedan** (5 min, de 1 a 30, siempre menos que la preparación). Se
guarda solo. **La pantalla de cocina empieza lo programado con ese tiempo**, y no con veinte minutos
fijos (0180, 4.7). En la lista de Ajustes se lee «15 min».

**La API**: `abrir_mesa` acepta la entrega; nuevas `lo_de_llevar`, `el_cliente_de_llevar` y
`las_integraciones` (consultas) y `listo_para_llevar` y `guardar_las_integraciones` (comandos), solo
en Estook TPV. Las dos de Integraciones, solo en la caja y con el permiso de los ajustes del TPV.
**Desplegada antes de migrar, lo de siempre no falla** (la lección 225): la cocina lee los minutos
con su valor de fábrica, abrir una mesa sin entrega no toca la tabla nueva y la limpieza de los
datos viejos mira antes si existe. Lo nuevo sí necesita la 0160: por eso se migra antes de desplegar.

## 3 · Lo que no cambia

- **Lo de la mesa, igual**: el cobro, las cuentas, la cocina, los tickets.
- **Las cuentas sin mesa abiertas el día del cambio** salen en «Sin cobrar» (las de la barra) o en el
  tablero (las de llevar, sin cliente): nada se pierde. Un pedido de antes, sin entrega, se trata como
  «lo recoge».
- **Sin internet**, lo del local se manda igual (por la cola, como la rápida) y el tablero enseña lo
  último que leyó.

## 4 · Lo que decidió la IA

1. **Partir M29 · 1 en dos PR**, con el porqué del apartado 1.
2. **Sin Uber, el tablero ya enseña lo que será**: las tres columnas, las plataformas en
   «Próximamente» y Nuevos con lo que va a entrar. Un botón «Conectar» que no hace nada, no.
3. **«Lo recoge», de fábrica.** **El nombre, siempre** (para cantarlo y para la cocina); a domicilio,
   además, **el teléfono (nueve cifras) y la calle**. Sin ellos, «Seguir» dice qué falta.
4. **«Listo» da por salido lo de cocina y barra**, para que la cocina deje de verlo, y **lo tachado
   por la cocina lo pasa solo**: así vale con pantalla de cocina y sin ella.
5. **«Ya salieron», los ocho últimos de la jornada**; el resto, en Tickets.
6. **El ámbar, siempre por debajo del tiempo de preparación**, o todo pedido nacería en ámbar.
7. **La moto y el enchufe**, dibujados con las reglas de los demás iconos: Lucide no los tiene.
8. **El número de «Para llevar»**, arriba y abajo, cuenta **solo lo de llevar abierto**; lo de la
   barra va en la rápida.
9. **En el móvil, el cliente arriba y siempre a la vista**: en la columna de la caja va en la cabecera,
   pero en el móvil esa cabecera no se ve.
10. **La hoja del cliente centrada, a 860 px** como la maqueta: la hoja centrada de siempre (480 px)
    partía los botones en tres renglones.
11. **Borrar a un cliente borra también lo suyo de sus pedidos para llevar** (el teléfono, la calle, el
    piso y la nota), igual que de sus reservas; el pedido se queda para contar.
12. **«Cobrar» en el tablero, apagado para quien no puede cobrar**, como en la mesa («Sin permiso para
    cobrar»).

## 5 · La revisión antes de fusionar (11-dic)

Richi pidió revisarla entera antes de fusionarla: la base, la API, Estook TPV, la seguridad y los
documentos. **Bien**: cada consulta y cada comando mira solo el local del aparato y con su permiso; otra
empresa no ve ni las entregas ni los clientes (lo prueba `para-llevar-del-local.prueba.ts`); la
función con privilegio, contada; la migración, con su vuelta atrás; y la API desplegada antes de migrar
no rompe lo de siempre. **Arreglado**:

- **Borrar a un cliente** dejaba su teléfono y su calle en sus pedidos para llevar hasta los ocho meses.
  Ahora se borran al momento (punto 11), con su prueba.
- **«Cobrar» en el tablero** salía a quien no tiene permiso para cobrar: el servidor se lo negaba, pero
  la pantalla no avisaba (punto 12).

**Se queda como está, a propósito**: el nombre en la cuenta (es el de la venta, como en la rápida); la
copia sin internet del tablero en el aparato, como la de las reservas, que se borra al desvincularlo.
