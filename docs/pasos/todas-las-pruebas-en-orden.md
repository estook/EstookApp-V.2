# Todas las pruebas, en una sola ronda (desde el 15-dic)

> **Para qué es esto:** probar **de una vez** lo que se ha construido de M29 y del IVA de cada plato, en el
> orden en que lo harás en IKATZ: **primero lo que toca dinero**, y cada cosa una sola vez. Lo pidió Richi el
> 14-dic: «mis pruebas, todas al final y en una sola ronda». **Esta ronda enlaza los pasos de cada entrega,
> que no cambian**; donde dos dicen lo mismo, aquí se hace una vez y vale para las dos. Con cada entrega
> nueva, se le añade su parte.
>
> **Ya está todo en producción**, no hay que fusionar, migrar ni desplegar nada (comprobado el 15-dic: la
> API con todos los comandos de `main` y la caja para Windows **1.11.0** publicada como la última). Los pasos
> 1 a 4 de cada fichero, que eran para eso, **se saltan**.
>
> **Cómo se usa:** ve haciendo y dime «A2 bien» o «A3 falla: sale tal cosa». Si algo falla, **para y
> dímelo**: se arregla antes de seguir. No hace falta deshacer nada.

| Entrega                         | Sus pasos                                                               | Aquí, en         |
| ------------------------------- | ----------------------------------------------------------------------- | ---------------- |
| Cobrar primero (0187)           | [cobrar primero](pasos-de-cobrar-primero.md), del 4 al 8                | A, B, E y G      |
| Tres fallos ocultos (0186)      | [tres fallos ocultos](pasos-de-los-tres-fallos-ocultos.md), del 4 al 8  | A, B, C y D      |
| El IVA por modo (0185, 1 · 2)   | [el IVA por modo](pasos-del-iva-por-modo.md), del 5 al 10               | A, B, C y H      |
| Qué es cada plato (0185, 1 · 1) | [qué es cada plato](pasos-de-que-es-cada-plato.md), del 5 al 8          | A y F            |
| El almacén (0185, 1 · 3)        | [el almacén](pasos-del-almacen-en-tres-grupos.md), del 5 al 10          | E                |
| Para llevar del local (0181)    | [para llevar del local](pasos-de-para-llevar-del-local.md), del 5 al 10 | C                |
| Uber Eats (0183)                | [Uber Eats](pasos-de-uber-eats.md), del 7 al 11                         | G                |
| Glovo (0184)                    | [Glovo](pasos-de-glovo.md), del 6 en adelante                           | I, con su acceso |

---

## 0 · Antes de empezar (una sola vez)

1. **La caja de IKATZ, en la 1.11.0**: si en la campana sale «Versión nueva de la caja», pulsa **«Actualizar
   ahora»**.
2. **Entra en la caja** y **abre la caja** (el dinero del cajón) si está cerrada.
3. **La pantalla de cocina, encendida al lado**: una tablet de cocina, o Estook TPV en otra ventana como
   cocina.
4. **Estook** (`estook.com/app/`) abierto en el ordenador, con IKATZ, y el móvil a mano.

## A · La venta rápida: primero se cobra, y cada línea con su IVA (toca dinero)

**A1 · El IVA en el local y para llevar** ([IVA por modo](pasos-del-iva-por-modo.md), el 5)

- **Venta rápida**, con **«En el local»** marcado. Añade **una hamburguesa** (un plato de cocina), **una
  caña** y **una Coca-Cola**.
- Toca **«Ver el IVA»**: **una sola línea, IVA 10 %**.
- Pulsa **«Para llevar»**: «Pasar a mesa» se apaga y en «Ver el IVA» salen **dos líneas**, **A · 10 %** (la
  hamburguesa) y **B · 21 %** (la caña y la Coca-Cola).

**A2 · Volver sin cobrar** ([cobrar primero](pasos-de-cobrar-primero.md), el 4)

- Con esa misma venta, pulsa **Cobrar en tarjeta** y, en el cobro, **Volver** sin cobrar.
- **Qué debe salir:** «Sin cobrar: vuelve al ticket. La cocina no lo ha visto.», con todo otra vez en el
  ticket. **En la cocina no sale nada.**

**A3 · Cobrar de verdad** (cobrar primero, el 4; [tres fallos](pasos-de-los-tres-fallos-ocultos.md), el 4;
IVA por modo, el 5)

- **Cobrar en tarjeta** → **Cobrado con tarjeta**.
- **Qué debe salir:** «**Pagado · en cocina.** Sigue en «En curso» de Para llevar hasta entregarlo»; la
  comanda, **en la cocina en ese momento**; el ticket con **la letra de cada línea** (A o B) y abajo el IVA de
  cada letra con su base; y el botón vuelve solo a «En el local».

**A4 · Ese pedido, en el tablero** (cobrar primero, el 5; tres fallos, el 4 y el 6)

- **Para llevar**: el pedido, en **«En curso»** con **«Pagado»**. En **Sala → Ahora**, **no** sale.
- **Toca la tarjeta** (fuera de los botones): sale lo que lleva y, debajo, **«Abrir la cuenta»**.
- **«Pedido listo»** sin tachar nada en la cocina: la ventana «**La cocina no lo ha marcado como listo**» con
  la hamburguesa (la caña no). **Volver**.
- **Tacha la hamburguesa en la cocina**: pasa sola a **«Acabados»**, en «Por recoger», con **«Pedido
  entregado»** (no «Cobrar»).
- **«Pedido entregado»**: pasa a «Entregados» **sin preguntar por la caña**.

**A5 · En el local: «Entregado»** (cobrar primero, el 6; tres fallos, el 5)

- **Venta rápida**, **«En el local»**: una hamburguesa y una caña, y cobra. **Qué debe salir:** «Sigue en
  «Ahora» de la sala hasta entregarlo».
- **Sala → Ahora**: en «En marcha», con **«Pagado»** (no «0,00 €»). **Tócala**: abajo, **«Entregado»** (no
  «Liberar»). Púlsalo **sin tachar**: la misma pregunta → **«Sí, entregado»**. Desaparece de «Ahora» y de la
  cocina.
- **Otra igual, tachando antes en la cocina**: en «Te toca», «Pedido listo» con **«Entregado»**, que ya no
  pregunta.
- **Solo dos cañas**: al cobrar se cierra sola y no sale en «Ahora». En la Venta rápida, **«Sin cobrar»** no
  cuenta ninguna de estas.

**A6 · Un menú para llevar** (IVA por modo, el 6; si IKATZ tiene alguno)

- Venta rápida, «Para llevar», un menú con comida y bebida, y cóbralo: arriba el menú con su precio y debajo
  cada plato con su parte y su letra. Las partes suman el menú.

**A7 · Una mesa, como siempre** (IVA por modo, el 7; [qué es cada plato](pasos-de-que-es-cada-plato.md), el 8)

- Abre una mesa, pide comida y bebida, mándalo y cóbrala. **El ticket, igual que antes**: sin letras y todo
  al 10 %.

**A8 · Sin internet** (IVA por modo, el 9)

- **Quita el cable de red** de la caja. Venta rápida, «Para llevar», comida y una cerveza, en **efectivo**:
  el papel, con sus letras.
- **Vuelve a enchufarlo**: en un minuto, «Por subir» vacío y ningún fallo. **Si sale un fallo**, no toques
  nada y cópiame lo que dice.

**A9 · La carta avisa al TPV, y lo vendido sin internet** ([la carta avisa](pasos-de-la-carta-avisa-al-tpv.md), del 4 al 6,
**con su migración y su API antes**: es la única de la ronda que los necesita)

- Cambia en la Carta un nombre y un precio con la venta rápida abierta: **salen en la caja al momento**.
- Vende **sin internet**, cambia el precio y vuelve a conectar: la venta sube **a lo que cobraste**.

**A10 · Los cafés y las copas, al final, y Reimprimir** ([sus pasos](pasos-de-reimprimir-y-los-cafes.md), del 4 al 7,
**con su API antes**; sin migración)

- En una mesa, pide un café y después un postre: el café va en **«Cafés y copas», el último**.
- En **Para llevar**, la impresora de la tarjeta vuelve a sacar la comanda y, si está cobrado, la copia del ticket.

**A11 · Un plato, una fila** ([sus pasos](pasos-de-un-plato-una-fila.md), del 4 al 7, **con su API antes**; sin migración)

- En el **Panel**, «Lo que más sale»: el chuletón, **una vez**, con lo del local y lo de Uber juntos.
- En **Servicio › Información**, ningún plato se llama «Pedido de Uber Eats» y el total es el de antes.

## B · El encargo por teléfono: se cobra después (toca dinero)

**B1 · El tablero** ([para llevar del local](pasos-de-para-llevar-del-local.md), el 5; tres fallos, el 7)

- **Para llevar**: tres columnas (**Nuevos**, **En curso** y **Acabados**) y el botón naranja **«Para llevar
  del local»**. Arriba, **Uber Eats** y **Glovo** con «Sin conectar» (lo de «Próximamente» de los pasos de
  para llevar es de antes). En «Nuevos», solo «Nada por aceptar.».

**B2 · Un pedido a domicilio** (para llevar del local, el 6; IVA por modo, el 8)

- **«Para llevar del local»** → **«Seguir con el pedido»** sin rellenar: «Falta el nombre.».
- **«A domicilio»**, un teléfono de nueve cifras, un nombre, la calle y el piso; **Efectivo, con 50 €**.
  **«Seguir con el pedido»**.
- Añade **comida y una cerveza** y pulsa **«Mandar a cocina»** (el encargo va a la cocina sin cobrar: así
  se queda, Richi, 14-dic).
- **En el tablero:** «En curso», con la moto, «Sale a las …», el piso y «con 50 €». En la cocina, la comanda.

**B3 · Su IVA** (IVA por modo, el 8)

- **Toca la tarjeta** → **«Abrir la cuenta»** (desde la 0187, tocarla enseña primero lo que lleva). Encima
  del total, «Ver el IVA»: la A (10 %) y la B (21 %).

**B4 · Listo, cobrar y que salga** (para llevar del local, el 7)

- **«Pedido listo»** (si la cocina no lo ha tachado, pregunta: es lo de A4). Pasa a **Acabados**, «Listo
  para salir», con **Cobrar**.
- **Cobrar** en efectivo con 50 € → **«Listo · entregado»**: el ticket **con sus letras**, y el pedido en
  **«Ya salieron»**.

**B5 · Lo demás de Para llevar** (para llevar del local, del 8 al 10)

- **El cliente que se recuerda**: otra vez «Para llevar del local» con el mismo teléfono: «(nombre) ya ha
  pedido 1 vez» y «Usar». Cierra con la ✕.
- **Ajustes → Integraciones**: el tiempo de preparación a 20 min → «Guardado». Déjalo luego en 15.
- **«Rápida»**: abajo solo «Nombre o número» y «Pasar a una mesa».

## C · La reserva «Finalizada» (tres fallos, el 8)

- **Reservas**: una para ahora → **Sentar**. Pide algo, cóbralo y **libera la mesa**.
- **Qué debe salir:** «**Finalizada**» en la caja y en Estook (**Servicio → Reservas**).

## D · El cierre (IVA por modo, el 10): al acabar el día

- En Estook, **el cierre del día** y **«Cómo va hoy»**: las ventas sin IVA, con el IVA de lo que se cobró de
  verdad. **Si algo no cuadra** con lo que cobraste hoy en esta ronda, dímelo.

## E · El almacén ([el almacén](pasos-del-almacen-en-tres-grupos.md), del 5 al 10; cobrar primero, el 7)

En Estook, **Almacén → Productos**:

1. **Tus bebidas, en su sitio** (el 5): Aguas, Refrescos, Zumos, Cervezas, Vinos y cava, Licores y destilados.
2. **Un producto del catálogo** (el 6): «Cerveza de barril», sus tres pasos y «Sale a 2,20 € el litro».
3. **Una bebida a mano** (el 7): «Ron Brugal añejo», **Bebida** y **21 %**.
4. **El 4 % y «Cambiar»** (el 8): «Aceite de oliva de la almazara», **4 %**; «Cambiar» → Alimento, 10 %.
5. **Algo que no se come** (el 9): «Lejía con detergente», **Otro artículo**, y una categoría con «+ Otra».
6. **«Por unidades» sin gramos** (cobrar primero, el 7): «Pan de masa madre» → Comida → «Por unidades»:
   «Sueltas | En caja» y «Unidad suelta», **sin gramos a la vista**; con «Lata», lo que trae cada una.
7. **En el móvil** (el 10): repite el 2; nada se sale por los lados.

## F · La Carta: qué es cada plato ([qué es cada plato](pasos-de-que-es-cada-plato.md), del 5 al 7)

1. **Carta**: si sale «**N por revisar para Hacienda**», **«Revisar»** y un toque en cada uno.
2. **«Nuevo plato»**: «Barra de masa madre» (Comida, 4 % para llevar) y «Coca-Cola Zero» (Bebida, 21 % para
   llevar). **«Cambiar»**: las seis opciones. **«Dejarlo»**.
3. **La ficha de un plato**: «Para Hacienda», cámbialo, y en Historial su línea. **También en el móvil.**

## G · Uber Eats, con la tienda de prueba

**G1 · Conectar** ([Uber Eats](pasos-de-uber-eats.md), el 7; cobrar primero, el 8). **Esto se hace ya, sin
esperar al final**: M29 · 2 necesita la tienda conectada. **Desde la [0189](../decisiones/0189-conectar-uber-sin-quedarse-atascado.md)**
(después de desplegar la API) Uber pide siempre la cuenta: no hace falta borrar nada del navegador. Si Uber no
deja conectar, el aviso dice lo que contestó Uber, con su código: **cópiamelo tal cual** (sin la contraseña).

**G2 · El pedido de prueba**, como dice la guía de Uber («Testing Orders», leída el 15-dic): **no hay cuenta
de cliente de prueba**.

1. **La tienda**: entra en **Uber Eats Orders** con la cuenta de la tienda de prueba y déjala **«Abierta»**.
2. **El cliente**: entra en **Uber Eats** con tu cuenta y pon como dirección de entrega la de la tienda de
   prueba (la del correo de Uber).
3. **Pide como cliente**: no hace falta pagar ni repartidor. Debe salir en Uber Eats Orders y en la caja.
4. Sigue con [los pasos de Uber Eats](pasos-de-uber-eats.md), **del 8 al 11** (donde dicen «la cuenta de
   cliente de prueba», es la tuya de este punto 2; y donde dicen «Espera al repartidor» y «Ya lo recogió», hoy
   pone «Esperando al repartidor» y «Pedido recogido»).

**[A comprobar]**: la guía no dice con qué cuenta de cliente se ve la tienda de prueba. Si con la tuya no
sale, prueba con la de la tienda; si tampoco, dímelo y se pregunta a Uber **en el mismo caso** (se puede
reabrir hasta el 18-dic).

## H · Glovo (cuando Glovo dé el acceso)

- [Glovo](pasos-de-glovo.md), del 6 en adelante, y el 11 del [IVA por modo](pasos-del-iva-por-modo.md).

## Y lo que decidió la IA, para mirarlo

Si algo no te cuadra, dímelo:

- **El almacén**: [0185](../decisiones/0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md), apartado
  11, del 21 al 27.
- **Las maquetas del IVA**: la misma 0185, apartado 9, del 9 al 11.
- **Tres fallos ocultos**: [0186](../decisiones/0186-tres-fallos-ocultos-y-el-efecto-rebote.md), apartado 4.
- **Cobrar primero**: [0187](../decisiones/0187-cobrar-primero-entregar-sin-marcar-y-la-auditoria.md),
  apartado 6.
- **Uber**: [0183](../decisiones/0183-m29-1-2-uber-eats-los-pedidos.md), apartado 3, puntos 6 y 8: «Esperando al
  repartidor» con «Pedido recogido» (así se llaman hoy), y el retraso que no se quita antes de su hora.

**Las pruebas de antes** (de la 1 a la 55) siguen en [las pruebas pendientes](../pruebas-pendientes.md) con
sus pasos; las que tocan dinero (44, 46 a 50) van después de esta ronda.
