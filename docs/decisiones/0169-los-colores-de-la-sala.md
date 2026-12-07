# 0169 · Los colores de la sala

**Fecha:** 7 de diciembre de 2026
**Estado:** hecho en `los-colores-de-la-sala`, con la **migración 0155**. Hay que migrar y desplegar la
API (el rojo nuevo y la cuenta en la pantalla); con la API de antes, la sala sigue como estaba.
**Sale de:** Richi, con la #250 ya en producción, mirando IKATZ: tres capturas y «¿por qué no sale la
cuenta?», «unos salen listo en verde, otros listo en rojo con avisos… no entiendo», «audita colores,
tiempos y pases; unifica todo; mira el problema en general y cómo afecta cada cambio a lo demás».
**Cambia:** la [0163](0163-los-estados-de-la-mesa-y-los-pases.md) (la fila «Retraso» de la tabla y su
punto 3.4) y la [0168](0168-lo-que-vio-richi-el-7-dic.md) (sección 3, «Cuenta» solo con impresora).

## 1 · La cuenta, siempre a mano

La 0168 escondió «Cuenta» en los locales sin impresora para la cuenta. IKATZ no tiene: el botón
desapareció en la mesa, en la comanda y al cobrar. **Fue un fallo de la IA**: se quitó una función
porque faltaba un aparato, sin mirar qué local se quedaba sin ella.

- **«Cuenta» sale siempre que hay algo por cobrar**, en la mesa, en la comanda y en «Cobrar».
- **Con impresora, sale en papel**, como siempre. **Sin ella, se enseña en la pantalla**: la misma
  cuenta, compuesta por la API, para que el cliente la vea. Lo decide la API, no lo que el aparato cree
  de las impresoras.
- **Como al imprimirla, la mesa pasa a «Cobro»** y los demás aparatos lo ven al momento. La base apunta
  cuándo se enseñó (la primera vez después de lo último mandado: enseñarla otra vez no pone el reloj a
  cero; si piden más, ya no esperan la cuenta).

## 2 · «Pagada» que se salía de la mesa

La pastilla «Pagada» salía cortada y luego se colocaba. La mesa medía lo que cabía antes de que llegara
lo pagado. **Ahora se vuelve a medir cada vez que cambia lo que lleva dentro** (lo pagado, el importe,
la reserva, la barra), y la pastilla cabe desde el primer momento.

## 3 · Un solo rojo, y siempre con su porqué

La Mesa 4 salía «Todo listo» en rojo: era una bebida sin servir, pero la mesa no lo decía. El rojo
salía por cuatro reglas sueltas, y el «!» de la esquina significaba dos cosas (retraso y más de seis
horas). **Ahora una sola regla del dominio (`elRetrasoDeLaMesa`) decide el rojo y dice por qué**:

| La mesa está en… | Se pone en rojo…                                         | Lo que dice                       |
| ---------------- | -------------------------------------------------------- | --------------------------------- |
| Sin pedir        | a los minutos de espera (10) de sentarse                 | «Sin pedir», con sus minutos      |
| Sin mandar       | a los minutos de espera de apuntar lo primero sin mandar | «Sin mandar», desde que se apuntó |
| Cocina           | a los minutos del rojo de Cocina y barra (20)            | «P1 · 0/2», la cocina va tarde    |
| Marchar          | a los minutos de Marchar más los de espera (10 + 10)     | «Marchar P2», sin marchar         |
| Cobro            | a los minutos de espera de **pedir** la cuenta           | «Cobro», esperan para pagar       |
| Cualquiera\*     | con una bebida sin servir a los 5 minutos                | «Sin servir», con la copa         |

\* Menos «Sin pedir» y «Cobro». **En «Listo» y en «Bebidas» solo se pone roja por la bebida**: lo de la
cocina ya salió. «Cobro» que salta solo a los 15 minutos de acabar no se pone rojo: nadie ha pedido la
cuenta todavía.

- **El rojo lleva el icono de su porqué** y, en la esquina, el «!» blanco: solo significa retraso.
- **Más de seis horas abierta ya no lleva «!»**: lleva el borde rojo de puntos y va en «A revisar».
- **«Ahora» dice el porqué** («Con retraso» · «Bebida sin servir», «Algo sin mandar», «La cocina va
  tarde», «Sin marchar», «Sin pedir», «Esperan para pagar») y su botón: Marchar, Abrir, Cobrar o Ver.
- **Los minutos de espera se cambian en Ajustes del TPV › Colores** (de 1 a 60; 10 de fábrica).

## 4 · «Ahora» y la entrada cuentan lo mismo

La entrada decía «10 cosas por hacer» con otra cuenta que «Ahora». **Las dos usan ahora la misma
función del dominio** (`cuantoPideLaSala`): una por mesa que pide algo (la más importante: «A revisar»,
retraso, marchar, mandar, pedir o cobro) y, en la caja, cada efectivo que dejó un camarero. **Cada mesa
sale en un solo grupo de «Ahora»**: antes una mesa en rojo salía también en «Te toca».

## 5 · La leyenda y Colores, completas

- **La leyenda del plano** añade lo que faltaba: «Pagada, sigue abierta», «Más de 6 h» y «Acaba de
  salir» (la campana).
- **Ajustes › Colores**, en tres bloques: los estados (con los minutos de Marchar y de Cobro); **«En
  rojo, y por qué»** (cocina tarde, bebida sin servir y la espera); y **«Lo que lleva encima»** (la
  campana, Pagada, más de 6 h y de quién es la mesa).
- En «A revisar», una mesa sin nada pedido dice «Nada pedido · ¿se quedó abierta?», no «0,00 € sin
  cobrar».

## 6 · Lo que decidió la IA (lo lógico no se pregunta)

1. **Un minuto de espera para todo lo que depende de la sala**, en vez de uno por estado: menos
   ajustes, y el camarero aprende una sola cifra.
2. **«Sin mandar» cuenta desde que se apuntó**, no desde que se sentaron: quien se sentó hace una hora
   y acaba de pedir no está tarde.
3. **El rojo de «Cobro» solo si la pidieron** (impresa, enseñada, un cobro a cuenta o el efectivo en la
   caja).
4. **La bebida pone roja también una mesa con comida en cocina**: el cliente espera la caña igual.

## 7 · Lo que se ha comprobado

Las pruebas de la sala en el dominio (64), las del TPV y las de la API contra la base: la cuenta sin impresora (el
papel, nada a la cola, «Cobro», el rojo a los 12 minutos, enseñarla otra vez, pedir más), sin pedir y
sin mandar en rojo con su porqué, los minutos de espera guardados y sus topes, y la bebida en «Cocina»
y en «Todo listo». En el navegador, la sala de las capturas de Richi (once mesas, de 0 minutos a 22
horas) en el ordenador, la tablet y el móvil en oscuro, y en el ordenador en claro.
