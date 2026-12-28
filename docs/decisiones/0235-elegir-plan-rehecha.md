# 0235 · Elegir plan, rehecha, y las condiciones

**27 de diciembre de 2026.** Construye el apartado 2 de la [0233](0233-cerrar-un-local-y-la-pantalla-de-los-planes.md), con [su maqueta](../maquetas/elegir-plan.html), **aprobada por Richi** con los cambios del apartado 1. **Sin migración; con la API.**

## 1 · Lo que dijo Richi, y cómo queda

| Lo que dijo                                                                                  | Cómo queda                                                                                                                                                  |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| «En Pro pone cobrar con Estook, es mentira»: se cobra en efectivo o con un datáfono de fuera | Pro dice **«Versión TPV»**. Debajo, «Los cobros: en efectivo. Las tarjetas, con el datáfono que tengas contratado fuera de Estook. Estook lo registra todo» |
| «Pay pone sin datáfono, y el móvil al cobrar es un datáfono»                                 | Pay dice **«Pagos incorporados»**                                                                                                                           |
| Nada de comisiones al elegir plan: Tapaya sí cobra una                                       | Ni en la app ni en la web se nombran junto a los planes. Van en las condiciones, y una prueba lo vigila                                                     |
| Solo lo que lleva cada uno, más resumido                                                     | Listas más cortas. Lo que se repetía («Todo lo de Gestión, y además») se dice una vez                                                                       |
| Aceptar las condiciones al crear la cuenta, con lo de Estook y lo de terceros                | Apartado 4                                                                                                                                                  |

## 2 · La pantalla

Es la que sale **dentro de la app** al crear la cuenta. Los cuatro planes, iguales y a la vista, con el aspecto de estook.com; una línea de color los une y dice qué suma cada uno. Debajo, «Qué cambia de un plan a otro».

- **En el móvil**, los cuatro nombres y precios están siempre arriba, y debajo se ve entero el que se toca. Se abre por Pro.
- **Esencial y Pay dicen «Próximamente»** y no llevan botón. Qué se contrata lo sigue diciendo la API.
- Siguen igual el pago al mes y al año, cuántos locales, el 5 % desde tres, el código de descuento, los días gratis y «Cómo funciona el pago». La pantalla siguiente, la de pagar, no cambia.
- Cargando, con error y con el pago cerrado, cada una con lo suyo.

## 3 · Los textos, una sola vez

Viven en `packages/dominio/src/registro.ts` (`PLANES` y `LO_QUE_CAMBIA`). Los leen la pantalla, el carrusel de la web y «Pasar a Pro». La tabla de Precios sigue escrita en su página, porque Google la lee de ahí, y **una prueba la compara** con la app.

- «Las ventas entran solas» ya no se dice en ningún sitio.
- Lo que no existe todavía (Uber Eats y Glovo en venta, el acceso de la gestoría) dice «Próximamente».
- El carrusel de la web no cambia de aspecto ni de movimiento: solo sus frases.
- Desde el 28-dic, los cuatro dicen también el APPCC ([0239](0239-el-appcc-para-sanidad.md), apartado 8).

## 4 · Las condiciones

- **La casilla**: «Estoy de acuerdo con las condiciones de uso, que incluyen los servicios de otras empresas, y con la política de privacidad». Sin ella no se crea la cuenta, tampoco con Google.
- **Se guarda qué versión se aceptó y qué día**, en el registro que no se puede cambiar ni borrar. Antes solo se obligaba a marcarla: no quedaba prueba. La versión es `VERSION_DE_LAS_CONDICIONES`, la misma que enseña la web, y **cambia cada vez que cambia el texto**.
- **Cuatro apartados nuevos**: los cobros a tus clientes; los servicios de otras empresas; tus tickets, tus facturas y tus impuestos; y los alérgenos, los costes y Fogón.
- Lo que se dice de Tapaya y de Verifacti sale de sus webs y de lo ya investigado en la [0160](0160-estook-pay-1-los-precios-y-tapaya.md). **No se pone el porcentaje de Tapaya**: la tarifa no está cerrada.

**Sigue siendo un borrador**: la revisión de un abogado antes del primer cliente que pague está apuntada en [las preguntas al asesor](../legal/preguntas-al-asesor.md) (C1, C6, E1 y E2). El contrato de encargado sigue sin publicarse.

## 5 · Lo que decidió la IA

- **«Los cobros» sale en los cuatro planes**, y no solo en Pro: así se compara de un vistazo.
- «20 % el primer mes» se leía como que el primer mes cuesta el 20 %. Ahora es «20 % **menos** el primer mes», también en la web y en el admin.
- En la tabla, «Pronto» en vez de «Próximamente»: la palabra larga no cabía en un móvil.

## 6 · Lo que se miró

- La pantalla, al lado de su maqueta en ordenador, tablet tumbada y de pie, y móvil; cargando, con error, al año, con tres locales y con código. **De 320 a 1.920 de ancho no se sale nada**, y todo lo que se toca mide 44.
- Quién más leía los textos: Suscripción, «Pasar a Pro», mover género, cómo entran las ventas, el admin y la web entera.
- **De paso, un fallo de antes en el admin**: en Facturación, mientras se quitaba la empresa de pruebas de un local, el botón de ponerla se podía tocar, y las dos órdenes se cruzaban. Ahora espera, y una prueba con la red lenta lo vigila.
