# 0225 · Preparado para crecer

**25 de diciembre de 2026.** La segunda de las cuatro entregas de antes del APPCC. Lo pidió Richi en la [0224](0224-lo-que-decidio-richi-del-informe-final.md): Estook se prepara para miles de restaurantes. **Con tres migraciones (0191, 0192 y 0193) y la API.** Se apoya en la [0205](0205-que-todo-responda-al-momento.md) y en [la parte 1 de la auditoría](../auditorias/auditoria-2026-12-23-parte-1-velocidad-y-capacidad.md). **Ninguna pantalla cambia.**

## 1 · La caja avisa, y se relee cada 2 minutos

La caja preguntaba al servidor cada 30 segundos, la tocara alguien o no. Era por si otro aparato había hecho algo: **abrir, cerrar, meter o sacar dinero y entregar lo cobrado no avisaban a los demás**.

Ahora avisan al momento, como ya hacía la carta ([0197](0197-la-carta-avisa-al-tpv.md)): Marta saca 50 € en la barra y la caja del salón lo ve sin esperar. Con eso, cada caja se relee sola cada 2 minutos. **Si los avisos al momento no funcionan**, sigue cada 30 segundos, y al volver a la app o a internet se relee en el acto. Una caja sin actualizar trabaja como hasta hoy.

## 2 · El mismo enlace de cada foto

Las fotos de la carta y del almacén son privadas y se ven con un enlace que caduca. Cada vez que se abría una pantalla se hacía un enlace nuevo, y el móvil volvía a descargar todas las fotos.

Ahora **el mismo enlace sirve mientras dura**, un día como mucho, y el móvil usa la foto que ya tiene. La migración 0191 guarda esos enlaces donde no los lee nadie más que la API.

**Solo las fotos de productos, de la carta y de la marca.** Las nóminas, los contratos, los albaranes, las facturas y las fotos del chat siguen con un enlace nuevo y corto cada vez, y la base se niega a guardar uno de esos. **Nada de esto sale de una red pública.** Las fotos subidas antes de esta entrega se comprueban al abrirlas, pero no se descargan enteras.

## 3 · El Almacén dibuja lo que se ve

En una tablet floja, un almacén de 300 productos tardaba 1,2 segundos en pintarse. Ahora se dibujan los que caben en pantalla y unos pocos más, y los demás al bajar. Buscar, filtrar y contar miran siempre la lista entera. Con menos de 40 productos no cambia nada.

El hueco de lo que no está dibujado mide lo que miden las primeras filas, no un número a ojo: en el iPhone, con 68 puntos por fila, la página saltaba y bajar del todo no llegaba al último producto. Lo cazó la prueba en Safari.

## 4 · Las cifras de cada día, guardadas

Para ver un mes, Estook sumaba plato a plato todo lo vendido. Con veinte restaurantes a la vez, como hará el Centro de control, sería lento.

La migración 0192 guarda **lo vendido cada día en cada local**, sumado **con las mismas cuentas que Negocio**: no puede decir otra cosa, porque es la misma función. Y **si algo cambia un día ya guardado, ese día se vuelve a hacer** antes de enseñarlo:

| Qué pasa                                            | Qué día se rehace                     |
| --------------------------------------------------- | ------------------------------------- |
| Un cobro sin internet que sube al día siguiente     | El día en que se cobró                |
| Se devuelve hoy un plato de ayer                    | Hoy resta el dinero, y ayer, el plato |
| Se anula o Hacienda rechaza un ticket de ayer       | Ayer                                  |
| Se corrige un cierre de caja                        | El de ese cierre                      |
| Cambia la hora a la que empieza el día en ese local | Todos los suyos                       |

El reloj de cada hora deja hechos los días cerrados. Las ve solo quien ve las ventas de ese local. **Hoy no las enseña ninguna pantalla**: las usará el Centro de control.

## 5 · Ninguna consulta lee lo de todos

La parte 1 dejó 82 consultas sin mirar. Se han mirado **las 181, una a una**, en una base aparte con doce restaurantes llenos (un año de ventas, 2,4 millones de platos) y **otros 3.000 pequeños** con su gente. Contestan 173; las otras 8 buscan por su clave algo que allí no hay (un código de vendedor, la carta de Uber sin conectar).

**Lo más grave: la lista de clientes del admin tardaba casi seis minutos**, y la misma lectura la usan los avisos de Stripe y el reloj de cada día. Con unos cientos de clientes habría dejado de funcionar.

| Qué                        | Antes       | Ahora  | Por qué                                                           |
| -------------------------- | ----------- | ------ | ----------------------------------------------------------------- |
| Los clientes, en el admin  | **340.000** | 760    | Miraba todas las sesiones de todos, por cada persona              |
| Lo vendido del Almacén     | 8.579       | **13** | Recorría lo vendido por todos los restaurantes                    |
| Comparar precios de compra | 1.763       | 183    | El permiso se preguntaba por cada albarán                         |
| «Cómo va hoy»              | 1.158       | 764    | Leía ocho semanas enteras para comparar un solo día de cada una   |
| El inventario              | 425         | 121    | Leía la historia entera de cada producto para mirar el último mes |
| Los aparatos del TPV       | 272         | **10** | Leía a las personas de todos los restaurantes                     |
| **Abrir la app**           | 219         | **13** | Leía la suscripción de todos para dar con la tuya                 |
| Las facturas de compra     | 141         | 11     | Sin índice por factura                                            |

En milésimas de segundo, dentro del servidor. **También las horas libres para reservar** miraban las reservas de todos los locales.

**Con qué se ha arreglado** (la 0193): cinco índices nuevos y uno que cambia de condición; la base sabe ya que una persona ve uno o pocos locales, y no mil; siete reglas preguntan el permiso una vez y no fila a fila; y ocho consultas buscan por lo suyo. **Quién ve qué no cambia**: se ha comparado persona a persona, permiso a permiso y local a local.

**Lo que sigue tardando** es lo que lee mucho de su propio local: el servicio por dentro de cincuenta días (1,5 segundos) y el food cost real (0,6).

**Y una prueba lo vigila** (`cada-consulta-lee-lo-suyo`): pone diez mil filas de otros restaurantes en cada tabla, lanza todas las consultas de la app y del TPV y cuenta las filas leídas. Sin la 0193 caza sesenta casos. Una consulta nueva que no conteste ahí también la para.

## 6 · Lo demás

- **El plan para miles de restaurantes**: [qué se hace, qué cuesta y con qué medida](../crecer-a-miles-de-restaurantes.md) con 100, 500, 1.000, 2.000 y 5.000. El reparto en varias bases está pensado y no construido.
- **La mudanza** (Plan, M27) dice qué sirve la red de Cloudflare y qué nunca, y **la fila nueva** (M34), qué se mide y qué se da por bueno.
- **Estook no usa cookies**, y dos pruebas lo vigilan: una lee el código y otra entra con un navegador de verdad en la web, la carta, la app y el admin.

## 7 · El antes y el después

La misma prueba, antes y después, en el mismo ordenador: restaurantes en hora punta, treinta mesas por hora cada uno y tres aparatos, abriendo, mandando y cobrando, sobre la base de los 3.000.

| En hora punta a la vez | Lo normal   | Los más lentos (1 de cada 20) | Mandar a cocina | Cobrar        |
| ---------------------- | ----------- | ----------------------------- | --------------- | ------------- |
| 200                    | 16 → **11** | 73 → **62**                   | 16 → **13**     | 80 → **66**   |
| 400                    | 20 → **12** | 78 → **66**                   | 20 → **14**     | 93 → **74**   |
| 600                    | 24 → **19** | 95 → **91**                   | 25 → **22**     | 121 → **108** |
| 800                    | 74 → **35** | 245 → **177**                 | 75 → **40**     | 329 → **200** |

En milésimas. **Cobrar y mandar a cocina no van más lentos**, aun guardando qué día cambia. Y en esta prueba salen un 8 % menos de peticiones.

**No se compara con la tabla de la parte 1**: aquel guion no se guardó y leía otras cosas. Y en la tabla la base **no esperaba al disco**, ni antes ni después, para medir solo lo que piensa. Repetida con 200 y esperando al disco, como en la realidad: cobrar, de 81 a unas 77; mandar a cocina, de 17 a 16. Lo que aguanta de verdad se mide con el Supabase de pago (M34).

## 8 · El efecto rebote, mirado

- **Cobrar y mandar a cocina**: apuntan qué día cambia, en la misma operación. Medido en el apartado 7.
- **Todo lo que cambia una venta**: cobrar, partir la cuenta, juntar mesas, devolver, anular, rehacer, el ticket que pasa a factura, los pedidos de plataforma y los cierres. Se comparan las cifras guardadas con las de Negocio después de cada uno, y al final de los servicios al azar.
- **Las fotos**: la carta, la carta online, el almacén, las mermas y la foto de cada persona. Las del chat y los papeles no se tocan.
- **La lista del Almacén** es la única que dibuja a trozos. Las demás listas siguen igual.
- **Las reglas de quién ve qué** (la 0193): Almacén, Compras, Reservas y los clientes del local, comparadas con las de antes.
- **La API antes que las migraciones**: sin la 0191 firma un enlace cada vez, sin la 0192 suma como antes y sin la 0193 va como hasta hoy. Una caja sin actualizar cobra e imprime igual.
- **Los datos personales**: las cifras no llevan nombres. Los enlaces de fotos se borran al caducar.

## 9 · Lo que decidió la IA

- Guardar los días y no los meses: un mes se suma en el momento, y corregir un día no obliga a rehacer más.
- Que el día de hoy no lo haga el reloj, sino quien lo mira: cambia a cada cobro.
- Que un enlace de foto dure un día: menos obligaría a descargar más, y más lo dejaría abierto demasiado tiempo.
- Dejar el reloj de cada día, que recorre todas las cuentas de una vez, para «Medir y mejorar con lo de pago»: toca los correos de cobro y la Pausa, y no era barato.
- Dejar «Cómo va hoy» en tres cuartos de segundo con un año lleno: bajarlo más pedía guardar las ventas por horas, y no hace falta todavía.
