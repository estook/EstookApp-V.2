# 0224 · Lo que decidió Richi del informe final

**25 de diciembre de 2026.** Contesta la lista del [informe final](../auditorias/auditoria-2026-12-25-parte-6-el-informe-final.md), apartado 5, y añade lo suyo. **Va antes del APPCC.** No se vuelve a preguntar.

## 1 · Lo decidido

| Qué                                               | Decisión de Richi                                                                                                                                  | Dónde se hace                                            |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **Cuándo se vende**                               | **Cuando esté todo listo y pulido**, no antes. No se empieza a vender por partes                                                                   | El [camino](../MAPA-de-modulos.md)                       |
| **Claude Security a las apps**                    | **No se pasa.** No se le vuelve a preguntar                                                                                                        | —                                                        |
| **El soporte**                                    | 672 29 62 26 e info@estook.com, **de 9:00 a 22:00, de lunes a domingo, en todos los planes**                                                       | [0223](0223-stripe-cobra-al-momento.md), apartado 5      |
| **Miles de restaurantes**                         | Estook se prepara para ellos. Y después de la mudanza, una fila propia: **medir con el Supabase de pago y con Cloudflare, y mejorar lo que salga** | El camino, «Preparado para crecer»; Plan, M34            |
| **Un plan solo de gestión**                       | **14,99 € + IVA al mes por local**, sin TPV y **sin Pausa**: se cancela y ya                                                                       | Plan, M33. Primero su maqueta                            |
| **Varios restaurantes**                           | Un **Centro de control** en lugar de «¿Dónde estás hoy?», que resuelve también el Chat y Mi ficha sin local elegido                                | Plan, M24. Primero su maqueta                            |
| **El NIF al contratar**                           | **Obligatorio**, menos en el plan de gestión: ahí es opcional, con «Necesito factura con NIF»                                                      | [0223](0223-stripe-cobra-al-momento.md), apartado 3; M33 |
| **El cierre de caja**                             | Se resta lo devuelto con tarjeta al comparar con el datáfono                                                                                       | El camino, «La caja»                                     |
| **La caja se relee** cada 30 segundos             | Cada 2 minutos                                                                                                                                     | El camino, «Preparado para crecer»                       |
| **El Almacén**                                    | Dibuja solo los productos que se ven, y la pantalla queda igual                                                                                    | Lo mismo                                                 |
| **La pantalla de seguridad** con su maqueta hecha | Sí, igual que su maqueta                                                                                                                           | El camino, «La caja»                                     |
| **Buscar en Movimientos** algo que no existe      | **Se deja como está.** No se toca                                                                                                                  | —                                                        |
| **Redis**                                         | **Ahora no**                                                                                                                                       | Apartado 2                                               |

## 2 · Redis: por qué no, y con qué medida se volvería a mirar

Redis es una memoria rápida aparte, para no preguntar lo mismo a la base muchas veces. Es otro servicio que pagar, vigilar y no dejar que se desajuste. **Primero va lo que no añade nada nuevo**: índices, las cifras de cada día ya hechas en nuestra base, y Cloudflare para la carta del QR y los archivos.

Se vuelve a mirar **solo si, con esas tres cosas puestas, se cumplen a la vez**:

1. En hora punta y durante una semana, la base pasa del **60 % de su procesador**, o **una de cada veinte** peticiones de cobrar, mandar a cocina o abrir la sala tarda más de **300 milisegundos** en el servidor.
2. **Más de un tercio** de ese trabajo es **la misma lectura repetida**, la misma respuesta para varios aparatos.
3. Esa lectura no se puede guardar ya hecha en nuestra base ni servir desde Cloudflare, porque es privada y cambia a cada momento.
4. Subir un escalón el Supabase de pago cuesta más que Redis.

Si falla una, la salida es otra: un índice, una cifra guardada o una base más grande.

## 3 · Lo que queda sin decidir

De la lista del informe, los números 13 a 19, y con las maquetas: el límite de 10 personas del plan de gestión. Y uno nuevo:

**El saldo a favor de quien pasa de pagar al año a pagar al mes.** Hoy lo que sobra del año queda en su cuenta y se gasta en las cuotas siguientes. Si se va antes de gastarlo, se queda en Stripe sin devolver.
