# 0186 · Tres fallos ocultos y el efecto rebote

**Fecha:** 13 de diciembre de 2026
**Estado:** hecha, en la rama `m29-tres-fallos-ocultos` y su PR. **Sin migración**: la API, Estook TPV y la
web de Estook.
**Sale de:** Richi, 13-dic, con una captura del tablero de Para llevar: tres fallos que «salen porque solo te
fijas en lo superficial». Y una norma nueva: **si se toca una cosa, se piensa a qué más afecta o con qué está
conectada**, porque por efecto rebote puede romper otra.
**Cambia:** la [0167](0167-la-mesa-que-paga-y-se-queda.md) («la barra y para llevar, cobrada, cerrada»), la
[0181](0181-m29-1-1-para-llevar-del-local.md) (la tarjeta de las plataformas en «Nuevos») y la
[0183](0183-m29-1-2-uber-eats-los-pedidos.md) («Conectar Uber Eats» en «Nuevos»).

## 1 · Los tres fallos

1. **La venta rápida con comida desaparecía.** Se cobra al pedir y, desde la 0167, una cuenta de barra o para
   llevar cobrada se cerraba al momento. Así, lo del local («En el local») iba a la cocina y **no salía en
   ninguna parte del TPV**, ni en «Ahora»; y lo de llevar (desde la 1 · 2 de la 0185, que lo abre como «para
   llevar») **saltaba a «Entregados» sin estar hecho**. Richi: «¿cómo saben cuál es?».
2. **La tarjeta «Los pedidos de Uber Eats, aquí» ocupaba «Nuevos»**, el sitio de los pedidos, cuando arriba
   ya están Uber Eats y Glovo «Sin conectar», que llevan a Ajustes.
3. **Una reserva sentada, cobrada y liberada seguía «Sentada»** en Reservas: el estado de la reserva no mira
   si su mesa ya se cerró. Richi: «es un problemón».

## 2 · Lo que se hace

1. **La venta rápida con comida, a la vista hasta entregarla** (Richi eligió dónde, 13-dic):
   - **Pagada y con la cocina haciéndola, sigue abierta.** El cobro no la cierra mientras la cocina tiene
     algo (marchado y sin salir, o un pase sin marchar). Ya acabada, se cierra como siempre.
   - **Para llevar, en «En curso»** del tablero, con «Pagado», y de ahí a «Por recoger» con «Pedido
     entregado» (la cocina la da por lista al tacharla) y a «Entregados». Como un pedido de «Para llevar del
     local».
   - **En el local, en «Ahora»** de la sala: mientras se hace, en «En marcha»; acabada, en «Te toca» como
     **«Pedido listo · Pagado · … · para entregar»** con el botón **«Entregado»**, que la cierra.
   - **Lo de llevar sale del todo de «Ahora»** (Richi: «si es en el local, no tiene sentido que salga en
     para llevar», y al revés): se sigue en su tablero. Solo queda en «Ahora» su efectivo dejado para la
     caja. La entrada del TPV cuenta igual (`loQuePideLaMesa`, una sola regla).
   - **El final del cobro** dice «Pagado · en cocina. Sigue en … hasta entregarlo» y el botón no dice
     «entregado» (no lo está). La lista «Sin cobrar» y el aviso de «cobro a medias» de la venta rápida no
     cuentan lo ya pagado.
2. **«Nuevos», para los pedidos.** Sin la tarjeta de conectar Uber Eats ni la de las plataformas. Vacío,
   dice «Nada por aceptar.»; en la tablet de pie y el móvil, donde no caben los botones de arriba, añade en
   la misma línea que Uber Eats y Glovo se conectan en Ajustes › Integraciones.
3. **La reserva, «Finalizada»** cuando su mesa se cierra (cobrada y liberada, o anulada), en Estook TPV y en
   la web de Estook. Si su mesa se juntó con otra, mira la otra: siguen sentados. El estado de la reserva no
   cambia («sentada» sigue contando como visita del cliente); la consulta dice cuándo se cerró su mesa.

## 3 · Lo que se miró por efecto rebote

| Se tocó                         | Se miró                                                                                                                                        |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| El cobro deja abierta la cuenta | El final del cobro (decía «Volver a la mesa»), «Sin cobrar» y el «cobro a medias» de la venta rápida, el cobro sin internet, el tablero        |
| La cuenta pagada en «Ahora»     | La entrada del TPV («cosas por hacer»), «A revisar» a las 2 h 30, la cocina solo en papel (nadie la tacharía: se cierra al cobrar, como antes) |
| Lo de llevar fuera de «Ahora»   | El efectivo dejado para la caja (se queda), la campana (sigue avisando del retraso)                                                            |
| La reserva «Finalizada»         | Las visitas del cliente y el tope por cuarto de hora (siguen contando), las mesas juntas, las mesas de la reserva (ya se soltaban al cobrar)   |
| «Nuevos» sin tarjeta            | La tablet de pie y el móvil, donde no salen los botones de arriba                                                                              |

## 4 · Lo que decidió la IA

1. **Solo la cocina la deja abierta**, no las bebidas: en la venta rápida se sirven al momento. Una venta
   solo de bebida se cierra al cobrar, como siempre.
2. **Con la cocina solo en papel, lo del local se cierra al cobrar**: nadie lo tacharía y se quedaría abierto
   hasta «A revisar». Lo de llevar sigue abierto: su tablero ya tiene «Pedido listo».
3. **«Entregado»** como botón y **«Pedido listo»** como tarea, igual que en el tablero; el detalle dice
   «Pagado» y el importe para que nadie lo cobre otra vez.
4. **«Finalizada»** para la reserva, como en los programas de reservas; atenuada, como una cancelada.
5. **La línea de «Nuevos»** solo nombra Ajustes donde no salen los botones de arriba.

## 5 · La norma nueva

En [`CLAUDE.md`](../../CLAUDE.md), «Lo que no se rompe»: al tocar algo, se busca **todo lo que lo lee o
depende de ello** y se mira; no basta con que lo tocado funcione. Lo que se miró va en el PR (como la tabla
del apartado 3).
