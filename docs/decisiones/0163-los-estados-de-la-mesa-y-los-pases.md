# 0163 · Los estados de la mesa y los pases P1, P2, P3…

**Fecha:** 4 de diciembre de 2026
**Estado:** en producción (#239, migración 0152). Es la **entrega 2 · 1** del rediseño del TPV
([0162](0162-el-rediseno-del-tpv-de-cristal.md)). El raíl de secciones, los tres tamaños y las
iniciales, en la **2 · 2** (la 0162, sección 7).
**Sale de:** la investigación de Richi del 4-dic, con capturas para los iconos («prioriza nuestro
diseño; si algo queda mejor en nuestro sistema, hazlo»).
**Cambia:** los seis colores de la [0148](0148-el-rediseno.md), «Todo junto», el botón «Extra» de
la maqueta de la 0162, «Comiendo» y los pases «1.º, 2.º».

## 1 · Lo que pidió Richi

1. **«Todo junto» pasa a llamarse «Marcha y pasa»** (M/P): se cocina todo a la vez, no es un pase.
2. **«Extra» pasa a ser P3**; al marcharlo se convierte en P4, luego P5… El mismo botón, que se
   actualiza.
3. **Pases P1, P2, P3… y Postre**, separados de la carta y del menú. Bebidas y cafés, en su grupo.
   Los primeros del menú, a P1; los segundos, a P2.
4. **Siete estados**, cada uno con su color y su icono, y **el retraso en rojo encima**, sin cambiar
   lo que pasa en la mesa:

| Estado    | Color   | Icono                  | Lo que dice                         | Sus minutos                 |
| --------- | ------- | ---------------------- | ----------------------------------- | --------------------------- |
| Libre     | #94A3B8 | silla                  | «Libre»                             | —                           |
| Sin pedir | #EAB308 | bloc                   | «Sin pedir» (o «Sin mandar»)        | desde que se sentaron       |
| Bebidas   | #2563EB | copa                   | «Bebidas»                           | —                           |
| Cocina    | #EA580C | gorro                  | «P1 · 2/3», «P2 1/4 · P3 0/1»       | desde que se marchó         |
| Listo     | #16A34A | check                  | «P1 listo», «Todo listo»            | desde que salió de cocina   |
| Marchar   | #7C3AED | llama                  | «Marchar P2», «Marchar post.»       | desde que salió lo de antes |
| Cobro     | #DB2777 | tarjeta                | «Cobro»                             | desde que la pidieron       |
| Retraso   | #DC2626 | el de su porqué, y «!» | lo mismo, en rojo, y por qué (0169) | los de lo que se retrasa    |

5. **Se cuentan unidades, no líneas**: dos croquetas son «0/2». **Sin «Comiendo»**: la cocina dice
   lo que ha hecho, no si ya está en la mesa. **Nada se marcha solo** y el aviso de Marchar se puede
   apagar. **La campana** sale cuando la cocina acaba algo y dura unos minutos (se ajustan).
6. **Si coinciden, manda**: Cobro › Cocina › Marchar › Listo › Bebidas › Sin pedir › Libre. Un pulso
   por mesa, según lo que pide.

## 2 · Lo que se ha construido

- **El dominio** decide el estado (`comoVaLaMesa`), qué pases tiene la cocina en marcha y cuánto lleva
  hecho cada uno (`losPasesEnMarcha`), qué pase ha salido (`elPaseListo`) y si va con retraso
  (`hayRetraso`). Los nombres, en un sitio: `elNombreDelPase` (P1… y Postre), el mismo en la sala,
  la pantalla de cocina y el papel («¡MARCHA P2!»).
- **El postre es el pase 9 por dentro** (`PASE_DEL_POSTRE`): siempre el último, salgan los pases que
  salgan. Los que se añaden van del 3 al 8. **La migración 0152** pasa el postre de las cuentas
  abiertas del 4 al 9, deja apagar el aviso de Marchar (sin minutos) y añade los minutos de la
  campana (3 de fábrica, de 1 a 30).
- **Las pestañas de la mesa**: **Bebidas · P1 · P2 · Postre · P3**. Un pase marchado se cierra con su
  candado («en marcha» o «salió») y no se elige; la última pestaña es el pase que se añade, y si
  estaba marcada cuando se marcha, la marca pasa sola al siguiente.
- **Ajustes › Colores**: cada estado con su muestra e icono; los minutos de Marchar (con «Apagar el
  aviso»), los de Cobro y los de la campana.
- **Una API de antes no rompe la sala**: la web se publica al fusionar y la API se despliega después;
  entretanto, «esperando» se lee como Cocina, «comiendo» como Listo y la bebida como Bebidas.

## 3 · Lo que decidió la IA al construirlo (lo lógico no se pregunta)

1. **«Sin mandar» se queda**, con el color de «Sin pedir» y el icono de enviar: lo pedido sin mandar
   no puede esconderse como si no hubieran pedido.
2. **Cobro salta al pedir la cuenta**: al imprimirla, al cobrar una parte o al dejar el efectivo en
   la caja. **Y sigue saltando a los 15 minutos** de acabar (lo ajustable de la 0162), porque así lo
   pidió Richi antes; con un pase por marchar, nunca.
3. **Mientras esperan su bebida, Cobro no salta solo** (el fallo 2 de la 0153 sigue arreglado). Una
   mesa que **solo ha pedido bebida es «Bebidas»**, servida o no, y nunca pide la cuenta sola.
4. **El retraso solo cuenta en cocina**, con los minutos del rojo de Cocina y barra. Un pase que
   espera a marchar no va con retraso: se retiene a propósito. **Cambiado**: «Marchar» sin marchar se
   pone rojo desde la [0168](0168-lo-que-vio-richi-el-7-dic.md), y desde la
   [0169](0169-los-colores-de-la-sala.md) hay un solo rojo, siempre con su porqué (sin pedir, sin
   mandar, cocina, marchar, la cuenta pedida y la bebida).
5. **La campana es de la cocina**: lo que el camarero marca servido no le avisa a él mismo.
6. **Sin «Marchar café» ni aviso de platos del menú por elegir**: Estook no manda los cafés a cocina
   por pases, y lo del menú se elige al pedir. Se añadirán si un local los usa.
7. **El texto de cada color, por contraste** (blanco o casi negro), y los ocho colores pasan la
   prueba de lectura en claro y en oscuro.
8. **Los pulsos**: Sin pedir, suave; Marchar y Cobro, medio; el retraso, fuerte. Cocina y Listo
   laten unos segundos al cambiar, no siempre: si todo late, nada avisa.
9. **Las cinco pestañas se ven siempre**, con P3 incluido, como hasta ahora (la maqueta solo enseñaba
   «Extra» tras marchar algo): una mesa de tres platos no tiene que esperar a marchar para usarlo.
10. **Lo que se pida después de marchar P1 va a P3**, nunca otra vez a P1, como decía la maqueta con
    «Extra»: la cocina no recibe nada nuevo en un pase que ya tiene.

## 4 · Lo que queda

La **entrega 2 · 2** (el raíl de secciones, los tres tamaños por sección y aparato, y las iniciales
sin foto), hecha: en la 0162, sección 7. Allí la comanda enseña cada pase con su estado (Servido,
Listo, En marcha, En espera, Nuevo) y «Marchar» en el suyo. Quedan **3 · Vender** y **4 · La
entrada**.
