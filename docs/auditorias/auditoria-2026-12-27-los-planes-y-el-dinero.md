# La auditoría del 27-dic · Permisos, planes y dinero

> Lo que pide el Plan (E5) y pidió Richi: al acabar Gestión, sobre las cuatro entregas de los planes. Subir y bajar
> sin saldo ([0229](../decisiones/0229-subir-hoy-y-bajar-al-acabar-lo-pagado.md)), el Centro de control
> ([0230](../decisiones/0230-el-centro-de-control.md)), Gestión por dentro ([0231](../decisiones/0231-gestion-por-dentro.md))
> y por fuera ([0232](../decisiones/0232-gestion-por-fuera-y-encendido.md)).

## Qué se miró

- **Los permisos**: qué ve cada puesto en lo nuevo, y que nadie llegue a otro local ni a otra empresa.
- **Los planes**: qué niega cada uno, llamando a la API sin pasar por la pantalla y escribiendo en la base sin la API.
- **El dinero**: lo que se cobra, cuándo, y que ninguna venta se cuente dos veces ni se pierda.

## Cómo

- **Las migraciones** 0195 a 0198: sus tablas, sus políticas y sus funciones con privilegio.
- **Las pruebas que atacan toda la API** desde otro negocio, con un aparato y entre dos locales de una cadena; lo que ve cada
  puesto; y el area manager, solo en lo suyo. Con las operaciones nuevas dentro. En verde.
- **El Stripe de prueba de verdad**: 27 de 27, con cinco nuevas de Gestión: contratar sin NIF, que lo pida al pasar a Pro
  antes de cobrar, que cobre lo que enseña, volver al acabar lo pagado sin que sobre nada, y que no tenga Pausa.
- **Pensar en el peor momento**: qué pasa si el plan cambia un sábado a las nueve de la noche, sin internet, o con un pedido
  de reparto de camino.

## Qué salió, de más grave a menos

1. **Dejar Pro cerraba Estook TPV en pleno servicio.** El plan cambia a la hora a la que se contrató. También al pedir la
   Pausa o darse de baja, que ya existían. **Arreglado**: sigue hasta la hora de corte de ese día.
2. **Un cobro sin internet hecho antes del cambio no entraba después.** El ticket ya estaba dado y no llegaba a Estook.
   **Arreglado**: cuenta cuándo se hizo, no cuándo sube. Los dos, en `dejar-estook-tpv.prueba.ts`.
3. **Un total olvidado bajaba lo que se espera vender** en el horario, y con ello a cuánta gente poner. **Arreglado**, con su
   prueba en `horario.prueba.ts`.
4. **Se podía poner a mano, o marcar como cerrado, un día que ya había cobrado Estook TPV** si nadie lo cerró. No se sumaba dos
   veces, pero decía una cosa y contaba otra. **Arreglado**.

**Sin hallazgos** en lo demás:

- **El total del día y Cuentas** los ve y los pone quien ve las ventas de ese local. El género y el personal, quien los ve.
- **El Centro de control**: de cada restaurante, lo que deja ver el puesto que se tiene en ese.
- **Lo que Gestión no lleva** lo niegan la API y la base, y una prueba obliga a decidir cada operación nueva.
- **Los tickets y las facturas ya emitidos** se ven, se descargan y se corrigen sin Pro.
- **Fogón** cuenta aparte lo de cada plan y se para en su tope.
- **Nadie puede contratar Gestión antes de tiempo**: lo decide la API, mirando la base.

## Qué queda

- **Uber Eats y Glovo, al dejar Pro.** La tienda sigue unida a Estook y un pedido que llegue no lo ve nadie, hasta que la
  plataforma lo anula. Los canales de reparto todavía no se ofrecen a nadie, así que hoy no le pasa a ningún cliente. **Va
  antes de ofrecerlos** (Plan, M29): desconectar la tienda sola el día en que se deja Pro.
- **Las reservas para después de dejar Pro** no se pueden mirar. Se avisa antes de confirmar.
- **Un plan distinto para cada local** de una misma empresa no existe: la suscripción es una.
- **Con papeles de un proveedor de verdad** no está medido lo que cuesta Fogón.
- **Lo que solo se ve con un aparato y un pago**, en [las pruebas pendientes](../pruebas-pendientes.md): de la 114 a la 118.
