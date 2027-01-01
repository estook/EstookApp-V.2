# 0270 · La pausa del 1-ene: seis bloques antes de «Los menús»

> **El orden ya no es este.** Desde la [0274](0274-las-condiciones-y-el-camino-nuevo.md) manda [el camino](../MAPA-de-modulos.md), parte 1: el bloque 2 es la fila 1; el 4, la 4; el 5, la 5; y el 6, la 9. **Aquí queda el encargo entero de Richi**, que no está en ningún otro sitio.

**1 de enero de 2027. El plan lo pidió Richi entero; lo que falta por decidir, en los apartados 3 y 4.** Hace falta una pausa «para dejar perfecto lo más importante»: lo de Tapaya, los ajustes, añadir un local y el alta de un cliente nuevo. Aquí está todo lo que pidió, para no perder nada entre un chat y otro.

**Entre bloque y bloque se espera a Richi.** Lo que se puede atrasar está en [lo que queda para el final](../lo-que-queda-para-el-final.md), y se le recuerda al acabar el bloque 6.

## 1 · Cómo quiere que se trabaje

En la última entrega la IA encontró varios fallos suyos a última hora. «No lo podemos permitir: un mínimo detalle es una cagada enorme.» Las normas, resumidas en [`CLAUDE.md`](../../CLAUDE.md):

- **Nada por hecho.** Lo que no se sabe se comprueba en el código o en la base, se busca en la fuente oficial o se le pregunta.
- **Nivel de empresa grande**, en el código y en el diseño: nada básico, interfaz moderna y pulcra, y adelantarse a los errores.
- **Efecto rebote y efecto mariposa**: al tocar algo, se busca todo lo que lo lee o depende de ello, y se cuenta en el pull request.
- **No se pierde ningún dato ni ninguna función.** Rediseñar cambia el aspecto, no lo que hace.
- **La maqueta aprobada va antes del código**, y luego se construye igual que ella.
- **No se inventan** rutas ni campos de Tapaya, Verifacti, Stripe, Uber ni Glovo.
- **Los pasos para él se comprueban uno a uno** antes de dárselos.

## 2 · Los seis bloques

### Bloque 1 · Repaso de Tapaya y documentos al día

1. Lo de Tapaya contra su documentación, campo a campo, con una tabla de casos y su prueba. **Hecho** ([0269](0269-tapaya-repasado.md)).
2. Estas normas, este plan, `ESTADO.md` y el Anexo 1.2. **Hecho**, con esta decisión.
3. Su panel, con Richi: falta el «Receipt logo». **Para el final.**
4. La limpieza de documentos: primero la lista, y nada se borra sin su sí. **La lista está hecha**; espera su sí.

### Bloque 2 · No cobrar online sin la facturación puesta

1. La ley, confirmada en el BOE y en la AEAT. **Hecho** ([lo investigado](../legal/lo-investigado.md), A37).
2. Las opciones y una recomendación: el apartado 4. **Richi dijo que se exige** ([0273](0273-lo-que-la-ley-pide-al-empezar.md)).
3. Si dice que sí: sin facturación no se puede encender «pagar online», y la pantalla explica por qué y lleva al sitio. Lo niegan también el servidor y la base. Si la facturación se quita después, se apaga solo y los pagos ya retenidos se resuelven bien.
4. Mirar también qué pasa al cobrar en la caja sin facturación. **Mirado**: el apartado 4.

### Bloque 3 · Los ajustes nuevos

Primero el inventario y la maqueta, y se espera. Después se construyen.

1. **El inventario completo antes de diseñar**: cada ajuste, botón, texto y aviso de la app y del TPV; qué hace, qué guarda, quién lo ve, en qué plan, desde dónde se llega y qué pasa si falta. Se comprueba al final, uno a uno.
2. **Una tabla de ajustes por plan**: que nadie vea lo que no es suyo. Conectar un TPV es de Esencial, no de Pay.
3. **Cómo lo ordenan las grandes**, y qué se copia y qué no.
4. **Qué se junta, qué se simplifica, qué se mueve y qué sobra**, con el porqué. Lo que sobre se le pregunta.
5. **Que quepa lo que venga**, que se encuentre por lo que la gente escribe, que cada cosa esté en un solo sitio y que se vea de un vistazo qué está listo y qué falta.
6. **La maqueta**: ordenador, tablet y móvil; claro y oscuro; cada plan; Dirección, gerente y empleado; el buscador con y sin resultados; algo a medias, algo con error, cargando y vacío.
7. **Al construir**, las direcciones de antes siguen llevando a su sitio (avisos, correos, buscador, Panel, TPV y pasos), con todas las pruebas de pantalla en ordenador y en móvil.

### Bloque 4 · Añadir un local, cerrarlo, y cada uno con su plan

Primero la propuesta y la maqueta, y se espera. Después, la base y el servidor, y al final las pantallas y el cobro de la cuota.

1. Desde Suscripción, o donde quede: añadir un local, elegir su plan, **ver cuánto se paga hoy y cuánto al mes antes de confirmar**, y copiar la configuración de otro local si se quiere.
2. **Cada local con su plan**: uno en Pro y otro en Gestión. Cambiarlo, pausarlo, cerrarlo y volver a abrirlo.
3. **Lo que hay que mirar**: qué abre cada plan (pantalla, servidor y base), la cuota en Stripe según su documentación, el 5 % de grupo, los días gratis, las ofertas, las comisiones de los vendedores, la rentabilidad del admin, el Centro de control, Fogón, los pedidos online y las cuentas de ahora, que no pueden notar nada.
4. **Preguntarle con números**: si el 5 % cuenta todos los locales aunque tengan planes distintos, y qué pasa al bajar de plan a mitad de mes.
5. Esencial y Pay se enseñan como «próximamente» mientras no se puedan contratar.

**Cómo está hoy**, mirado el 1-ene: el plan es uno por empresa (`estook.suscripcion` va por organización; la [0233](0233-cerrar-un-local-y-la-pantalla-de-los-planes.md), apartado 3, ya apuntaba uno por local). `crear_local` solo se llama en el alta, aunque el alta dice «se añade desde Ajustes». Cerrar y volver a abrir ya existe ([0234](0234-cerrar-un-local.md)).

### Bloque 5 · El alta de verdad

«No vale con un onboarding falso como el que teníamos, que dice 4 cosas.» Que nadie compre la app, llegue al servicio y descubra que le quedan horas configurando. Primero la propuesta y las maquetas, y se espera. Después se construye por partes.

**El principal, que no se puede omitir**, de lo más importante a lo menos y solo lo de su plan:

- **a)** Quién eres, tu PIN y tu acceso. Quien entre con Google genera su PIN para el TPV, y se le dice que lo apunte.
- **b)** Tu empresa: autónomo o sociedad, NIF, nombre fiscal y domicilio. Se escribe **una vez** y sirve para la facturación, el cobro con tarjeta y la carta online.
- **c)** Tu local: la ficha de Google, la dirección, el teléfono, el horario y el tipo.
- **d)** Tu marca: logo y color, con salida para quien aún no tiene logo.
- **e)** Facturación (Pro y Pay): los cinco pasos; qué es VERI\*FACTU, qué opciones hay y desde cuándo obliga; qué hay que firmar, dónde, quién y cuánto tarda.
- **f)** Cómo cobras: efectivo, tu datáfono o, en Pay, el alta con todos sus datos y en qué estado está. Con el sitio hecho para «descarga la app de Android», que se enciende cuando exista.
- **g)** Tu caja y tus aparatos (Pro y Pay): descargarla, vincular, la impresora y una prueba de impresión.
- **h)** Por dónde vendes: carta online, pedidos online, Uber Eats y Glovo. «Ahora no» es una respuesta válida.
- **i)** Tu primer ingrediente, tu primer plato y lo que te cuesta, explicándolo.
- **j)** Tu equipo.
- **k)** Resumen: qué está listo, qué está en marcha y qué te falta.

**Lo que hay que resolver:**

- «No se puede omitir» no puede dejar encerrado a quien le falta un papel o espera a Hacienda. La idea de Richi: es obligatorio rellenarlo y enviarlo; lo que depende de otros queda «en marcha» y avisa al acabar. Se guarda a cada paso y se sigue desde otro aparato.
- Qué pasa con un empleado invitado, un segundo local, un cambio de plan y las cuentas que ya existen.
- Los mismos formularios que en Ajustes: una sola pieza en dos sitios, no dos copias.

**El segundo, que sí se puede omitir**: qué es cada sección y lo básico. Se puede volver a ver cuando se quiera.

**Lo de antes** (el alta, «Pon en marcha tu local», «Termina de configurar» y el recorrido) se funde en esto. Nada repetido y nada perdido.

**Cambia el Manifiesto** (capítulo 8), que hoy dice que se puede saltar cualquier cosa y que no se pide catálogo ni recetas: al hacerlo lleva su decisión.

### Bloque 6 · Probarlo todo con una cuenta nueva

1. La IA recorre antes la cuenta nueva entera, de cero, en cada plan.
2. Los pasos para Richi, comprobados: crear la cuenta; qué se toca en el admin y en Supabase para probar tarjeta y facturación (el secreto `TAPAYA_PRUEBAN_EN` y marcarla «de la casa»); y si Stripe está en pruebas o de verdad **antes** de decirle que pague algo.
3. El CIF de prueba no puede ser uno ya usado en Tapaya.
4. Al acabar, se abre [lo que queda para el final](../lo-que-queda-para-el-final.md).

## 3 · Cuatro cambios que propone la IA al orden

**Contestado el 1-ene** ([0274](0274-las-condiciones-y-el-camino-nuevo.md)): Richi pidió que el orden lo pensara la IA.

1. **El arreglo de código de Tapaya, delante de los documentos.** Ya se hizo así, con su permiso.
2. **Lo de la caja sin facturación pasa al bloque 2 entero**, no solo a «mirarlo»: es la misma regla.
3. **La maqueta de los Ajustes y la de «añadir un local», juntas.** «Añadir un local» vive dentro de Ajustes: dibujarlas por separado obliga a mover cosas dos veces.
4. **El punto C (el alta de prueba con internet), antes del bloque 5.** El alta nueva lleva ese formulario dentro, y conviene haberlo visto funcionar entero una vez.

## 4 · Cobrar sin la facturación puesta: lo que pasa y las opciones

**La ley**, leída el 1-ene en el BOE y en la AEAT: hay que hacer factura o ticket de cada venta, **también de lo que se paga por adelantado**, y en el momento si el cliente no es una empresa ([RD 1619/2012](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696), arts. 2.1 y 11.1). Hay excepciones, como el régimen simplificado (art. 3.1.c), y ni ellas valen si el cliente pide la factura para su empresa (art. 2.2).

**Lo que hace Estook hoy**, mirado en el código:

| Dónde                              | Qué pasa sin facturación                                                                                                                                                                                                       |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **En la caja**, efectivo o tarjeta | El cobro y su ticket se guardan juntos o no se guarda ninguno. Sin facturación, la base dice que no y **no se cobra**. Está bien hecho, pero quien cobra lo descubre con el cliente delante, y el mensaje habla de «el paso 1» |
| **Online**, con tarjeta            | Primero se cobra en Tapaya y después se hace el ticket. **El cliente paga, no hay ticket y la caja no lo apunta**                                                                                                              |
| **Online**, pagando en el local    | Como en la caja: se descubre al cobrarlo                                                                                                                                                                                       |

**Y con la facturación puesta queda un caso**: un pedido pagado online que se acepta y, antes de hacer su ticket, se cierra la caja. El dinero está cobrado y el ticket sale al abrirla otra vez ([0269](0269-tapaya-repasado.md)). La ley lo pide en el momento, así que entra en este bloque: que la caja no se cierre con un pedido pagado sin su ticket, o que se haga al cerrarla.

Hoy no le pasa a nadie: pagar online solo está encendido en las cuentas de prueba.

**Un ejemplo.** Un bar contrata el viernes, enciende los pedidos online y deja la facturación para el lunes. El sábado entran doce pedidos pagados con tarjeta: 340 € en su cuenta, ningún ticket y un cierre que no cuadra.

**Las opciones:**

| Opción                                                     | A favor                                                                     | En contra                                                                                                        |
| ---------------------------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **A · Exigir la facturación** para encender «pagar online» | No se cobra nunca sin ticket. Una sola regla, la misma que ya tiene la caja | Quien espera la autorización de Hacienda no puede encenderlo ese día. Mientras, sus pedidos se pagan en el local |
| **B · Dejarlo cobrar y hacer el ticket después**           | Se vende desde el primer día                                                | La ley lo pide en el momento (art. 11.1). Y si la facturación no se acaba nunca, el ticket tampoco llega         |
| **C · Dejarlo cobrar sin ticket**, avisando                | Sirve a quien está en el régimen simplificado                               | Casi nadie más puede, y Estook no sabe quién lo está. Es vender un programa que deja cobrar sin ticket           |

**Se recomienda la A, con dos añadidos:**

1. **Lo que se exige es poder hacer tickets**, lo mismo que pide la caja: con VERI\*FACTU, la empresa, las series, el alta y la autorización. No es una regla nueva.
2. **La caja lo dice antes, no con el cliente delante**: al abrirla sin facturación, un aviso con el botón que lleva a ponerla. Y el mensaje al cobrar, en palabras de restaurante: «Este local todavía no puede hacer tickets. Falta acabar la facturación».

**Lo que no se recomienda**: una excepción para el régimen simplificado. Son casos contados, y aun ahí hay que hacer la factura si la pide una empresa.

## 5 · Lo que decidió la IA por su cuenta

- **Un documento aparte para lo que queda**, y no otro apartado de `ESTADO.md`: ESTADO dice el presente y no puede crecer.
- **El encargo entero, aquí**, para que la otra cuenta lo tenga sin buscar el chat.
