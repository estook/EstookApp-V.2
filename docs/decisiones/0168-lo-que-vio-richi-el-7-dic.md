# 0168 · Lo que vio Richi el 7-dic

**Fecha:** 7 de diciembre de 2026
**Estado:** hecho en `lo-que-vio-richi-el-7-dic`, sin migración. Hay que desplegar la API (el rojo de
«Marchar»). El cierre de caja de varios días, por contestar (sección 6).
**Sale de:** Richi, con la #249 ya en `main`, mirando IKATZ de madrugada: cinco capturas.

## 1 · Fuera «No ha pasado»

En la pantalla de cobrar con tarjeta había, debajo de «Cobrado con tarjeta», un botón «No ha pasado»
que llevaba al efectivo. Venía de la maqueta de la caja (R3, 9-nov): quería decir «el datáfono ha
rechazado la tarjeta». Richi: «¿qué sentido tiene? Si no pasa, que paguen en efectivo, pero se puede
cambiar ahí». **Se quita**: la forma de pago ya se cambia arriba, y no se cobra nada hasta pulsar
«Cobrado con tarjeta».

## 2 · «Marchar» que nadie marcha, en rojo

La Mesa 4 llevaba casi cuatro horas en «Marchar P2» sin ponerse en rojo. La 0163 (sección 3, decidida
por la IA) decía que lo que espera a que la sala lo marche no se retrasa nunca, porque se retiene a
propósito. **Estaba mal**: quien espera el segundo plato espera igual, la culpa sea de la cocina o de
la sala.

- **A los 10 minutos del aviso «Marchar» sin marcharlo, la mesa se pone en rojo** (retraso), sin cambiar
  lo que dice. Con los minutos de fábrica: sale el P1, a los 10 «Marchar P2», a los 20 en rojo.
- En «Ahora» sale en «Con retraso», «Marchar P2 · 25 min esperando», con el botón **«Marchar»** (no
  «Ver»): lo que hay que hacer es marcharlo. No sale dos veces.
- Un local que no quiere el aviso de marchar (sin minutos) tampoco tiene el rojo.
- Al marcharlo, se va el rojo; lo que tarde la cocina, cuenta desde ese momento.

## 3 · Los botones de la mesa

Richi: «más modernos y bonitos… que no sean chillones… que la cuenta, si no se ha pedido nada, no
salga… lo mismo que servido; que estén apagados queda raro».

- **Cada botón cuando sirve**: sin nada pedido, solo «Pedir»; «Servido», si hay algo que llevar a la
  mesa; «Cuenta», si hay algo que cobrar y una impresora para la cuenta (**mal**: IKATZ se quedó sin
  cuenta; desde la [0169](0169-los-colores-de-la-sala.md) sale siempre que hay algo por cobrar y, sin
  impresora, se enseña en la pantalla); «Cobrar», si hay algo que cobrar y quien lo usa puede cobrar.
  **Ninguno apagado.**
- **Cada uno con su color**: Pedir, naranja lleno en degradado; Servido, verde; Cuenta, azul; Cobrar
  (y Liberar), el rosa de «Cobro» en el plano. Los tres últimos, un tinte suave con el icono en su
  color, que se lee igual en el tema claro y en el oscuro.

## 4 · El barril que se bajaba de la fila

En la venta rápida, en lista, «Barril de cerveza sin filtrar» ocupaba tres líneas y se salía de su
baldosa. Ahora el nombre va en dos líneas como mucho; uno largo, un poco más pequeño, para que se lea
entero. Entero siempre al pasar el ratón y para quien no ve.

## 5 · El Panel: la tarjeta destacada, en blanco

La tarjeta naranja del Panel («Ventas de hoy») llevaba la letra negra. Richi: «le pega más el blanco».
Todo lo de dentro va en blanco. **El naranja de la marca no deja leer el blanco** (2,6:1, y el mínimo de
lectura que nos pusimos es 4,5:1, WCAG AA): la tarjeta pasa a un **naranja tostado**, de #cc4e0a a #b23c08,
que da 4,5:1 o más en toda ella. La prueba de contraste de las pantallas lo vigila.

**Lo que se vio en la misma captura y no se ha podido mirar aquí:** «Semana 73.686.504 / 58.591 €» y
«Hoy 0 % de 58.591 €». La semana suma los cierres de caja del lunes a ayer; una cifra así sale de un
cierre con un total imposible en IKATZ, y el objetivo de hoy igual al de la semana, de que ese día pesa
como toda la semana. No se ha podido leer producción desde aquí: va en la auditoría (cobros y caja).

## 6 · El cierre de caja de varios días (por contestar)

Richi propuso avisar al entrar si la caja de otro día sigue abierta («¿Cerrar la caja del sábado 5,
abierta a las 18:02?», sí o no), contar varios días en un cierre y avisar en Estook. Se le contesta en
el chat con lo que hacen Toast y Lightspeed; se hace cuando conteste.

## 7 · Lo que viene: la auditoría de Estook TPV

Richi la pide entera, área por área, probando como camarero y arreglando cada cosa. La lista y el orden,
en el chat del 7-dic; cada área, su pull request.
