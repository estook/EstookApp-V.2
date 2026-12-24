# 0215 · «Mandar a cocina» y «Marchar», al momento

**24 de diciembre de 2026.** Pedido por Richi. Con la API; sin migración y sin caja nueva.

Richi: **«Quiero que toque, la pantalla le deje seguir y el envío vaya por detrás»**. Solo esos dos botones. Cobrar, mover y juntar mesas siguen esperando la confirmación, y eso está decidido.

## 1 · Antes y después

Con medio segundo de internet por delante, lo que se midió en el local (en el ordenador y en el móvil, cinco mesas cada vez; se da el valor del medio):

|                               | Antes    | Ahora    |
| ----------------------------- | -------- | -------- |
| «Mandar»: hasta poder seguir  | 706 ms   | 7 ms     |
| «Marchar»: hasta poder seguir | 655 ms   | 8 ms     |
| Cuándo sale hacia la cocina   | al tocar | al tocar |

La frase «Mandado: a cocina…» sale unos 130 ms más tarde que antes, porque ahora espera a haber vuelto a leer la mesa.

## 2 · Las reglas

- **Se toca y se sigue.** La mesa dice **«Enviando»** hasta que Estook confirma. «Mandado» y «la cocina ya lo tiene» solo salen cuando es verdad.
- **Lo de una mesa, de uno en uno y en su orden.** Cobrar, liberar, mover, juntar o quitar un plato de esa mesa espera a lo que lleva de camino, veinte segundos como mucho. **Las demás mesas no esperan.**
- **Nada llega dos veces.** Si no hay respuesta se repite el mismo envío con su misma clave, y Estook contesta lo de la primera vez.
- **Un doble toque es un toque.** El botón pasa enseguida de «Mandar» a «Cobrar»: durante medio segundo, un segundo toque en el mismo sitio no cuenta. En otro sitio, sí.
- **Nada se pierde en silencio.** El envío se guarda en el aparato antes de salir: si se recarga o se cierra la app, sigue al abrirla. **Pasadas dos horas ya no se manda solo**: se avisa.
- **Si no llega, un aviso con su mesa** en cualquier pantalla, también en la del PIN: «Mesa 4: no ha llegado a la cocina», con el porqué y los platos. Los platos vuelven a la mesa, sin mandar.
- **Si se va internet de verdad**, pasa a la cola de sin internet de siempre y la caja se lo da a la cocina. La cola no se usa para lo demás: con algo en ella, todo lo del aparato se va por el camino de sin internet.
- **Bloquear no corta el envío**: el turno se cierra detrás de él.

## 3 · Dónde vale

- **La comanda, el menú de la mesa y la columna «Ahora»**: las dos cosas, por detrás.
- **La venta rápida, «Mandar a cocina» de lo de llevar**: se espera a abrir la cuenta, y el envío va por detrás.
- **Se quedan esperando, porque no es seguro**: «Pasar a una mesa» y cobrar en la venta rápida. La primera puede encontrarse la mesa ocupada, y la segunda es cobrar.

## 4 · Lo que se encontró, y ya pasaba

La prueba con dos aparatos a la vez contra una base de datos de verdad, con el servidor de antes, sacó dos fallos que estaban en producción:

- **Dos camareros mandando la misma mesa en el mismo instante**: el plato que esperaba en la mesa salía **dos veces en papel** (49 papeles donde tenían que ser 25).
- **Juntar una mesa mientras otro mandaba en ella**: el plato se quedaba en la mesa ya cerrada, sin cobrar (19 de 25 veces).

Ahora mandar, marchar, juntar y anular toman la mesa antes de mirarla: el segundo espera al primero, unas milésimas. Y a quien marcha lo que otro acaba de marchar no se le dice que ha fallado.

## 5 · Dónde vive

- `apps/tpv/src/envios/`: la lista guardada (`losEnvios.ts`), quien los lleva (`elMensajero.ts`), el paso a la cola (`aLaCola.ts`), lo que espera a lo de delante (`loQueVaDelante.ts`), y lo que se ve y se dice.
- `servidor/aplicacion/sala.ts`: `bloquearLasCuentas`.
- **Las pruebas**: `elMensajero.prueba.ts`, `aLaCola.prueba.ts`, `las-impresoras.prueba.ts`, `mandar-al-momento.spec.ts` (ordenador y móvil), y `pnpm bd:envios`, en GitHub, con dos aparatos a la vez.

## 6 · El efecto rebote, mirado

- **Cobrar**: el total y «Cobrar» cuentan lo que va de camino, y cobrar espera a que llegue.
- **La columna «Ahora»** no pide marchar lo que ya se está marchando, y el plano no da por retrasada una mesa que está enviando.
- **La cola de sin internet, la caja de centro, el PIN, desvincular el aparato y el tablero de llevar.**

## 7 · Lo que decidió la IA

- **Medio segundo** para el doble toque, **ocho segundos** para decir que tarda, **veinte** de tope para quien espera y **dos horas** para no mandar solo.
- **Marchar detrás de un mandar que no llegó no se hace**, y se dice.
- **Desde el menú de la mesa se puede marchar también sin internet**, como ya se podía en la comanda.

## 8 · Lo que queda

- **Si la respuesta se pierde y además se va internet**, ese envío pasa a la caja de centro, que no sabe si la cocina ya lo tenía: podría salir dos veces en papel. Ya pasaba. Arreglarlo pide una versión nueva de la caja.
- **No se ha probado con aparatos ni con una impresora de verdad**: es [la 104](../pasos/pasos-de-mandar-al-momento.md).
