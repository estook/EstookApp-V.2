# La auditoría a fondo · Parte 1 · Velocidad y capacidad

> **23 de diciembre de 2026.** La parte 1 de [la auditoría a fondo](la-auditoria-a-fondo.md), con la preparación. Lo que se arregló, en la
> [0205](../decisiones/0205-que-todo-responda-al-momento.md) (migración 0181, con la API y las webs). **Los tiempos de aquí son de un laboratorio**, no de producción: se
> verán en la app cuando esté fusionado, migrado y desplegado.

## En dos palabras

- **Por qué iba lento**: no era el aparato. Era la base, que para cobrar una mesa o enseñar el día de hoy repasaba el año entero; y la app, que preguntaba de una en una y esperaba de más.
- **Cobrar** pasa de 3,3 segundos a menos de uno. **El Panel**, de 8 a 2. **Abrir una mesa**, de 1,3 a 0,3. **Ventas y Jornadas**, de 3 segundos a menos de medio.
- **La meta se cumple en el ordenador y casi en el móvil.** En una tablet floja, varias pestañas de la app se quedan entre 0,5 y 1,2 segundos: lo que falta ahí es lo que tarda el aparato en pintar.
- **Ningún P0.** Lo primero que se rompería al crecer no es la base: es **el plan gratuito de Supabase**, con 2 o 3 restaurantes.

> **Corregido el mismo 23-dic, con lo que vio Richi**: este informe midió cuánto tarda en **contestar** cada toque, y no cómo se **dibuja** el TPV en una pantalla grande. Ahí iba a tirones, a 5 imágenes por
> segundo sin tarjeta gráfica. Se arregló aparte, en la [0206](../decisiones/0206-el-tpv-se-dibuja-sin-tirones.md).

## 1 · Qué se miró y cómo

- **Un restaurante con un año de verdad**: 14.600 tickets, 204.000 platos pedidos y 233.000 apuntes de almacén, en un PostgreSQL 17 aparte. Después, **doce restaurantes así en la misma base** (2,8 millones de apuntes).
- **La API de verdad y las apps construidas**, en un navegador, con la distancia de la red imitada: 75 ms por petición y 4 ms por cada viaje a la base, que es lo medido en producción.
- **Tres aparatos imitados**: ordenador; **tablet floja**, con el procesador seis veces más lento; y **móvil normal**, cuatro veces más lento. **No son aparatos de verdad.**
- **Producción, solo en lectura**: que la base conteste lo mismo con el conector nuevo, desde dónde contesta la API y cuánto tarda en frío.
- **Nada de carga ni de escritura contra la app real.**

## 2 · El antes y el después

En milésimas de segundo (1.000 son un segundo). «Antes», con un restaurante en la base; «después», con los doce, que es peor caso. **Viajes** son las veces que el servidor va a la base.

### Estook TPV

| Qué se hace                        | Ordenador      | Tablet floja    | Móvil           | Viajes    |
| ---------------------------------- | -------------- | --------------- | --------------- | --------- |
| Abrir el TPV                       | 982 → **573**  | 2180 → **1819** | 2262 → **1145** | 117 → 34  |
| Poner el PIN                       | 465 → **330**  | 533 → **435**   | 509 → **375**   | 49 → 19   |
| Entrar hasta ver las mesas         | 993 → **823**  | 1482 → **981**  | 1224 → **772**  | 476 → 139 |
| Cambiar de zona                    | 92 → **67**    | 972 → **439**   | 338 → **168**   | 0         |
| Abrir una mesa nueva               | 1285 → **297** | 1770 → **464**  | 1450 → **433**  | 483 → 90  |
| Añadir un plato                    | 54 → **31**    | 67 → **55**     | 20 → **23**     | 0         |
| Mandar a cocina                    | 1131 → **599** | 1182 → **608**  | 1123 → **534**  | 298 → 97  |
| Abrir una mesa que ya come         | 62 → **76**    | 133 → **128**   | 111 → **94**    | 59 → 17   |
| **Darle a Cobrar**                 | 17 → **75**    | 185 → **152**   | 117 → **128**   | 55 → 12   |
| **Cobrar**                         | 3302 → **816** | 3279 → **678**  | 3278 → **628**  | 464 → 146 |
| Tickets                            | 555 → **530**  | 799 → **736**   | —               | 203 → 69  |
| **Venta rápida: darle a Efectivo** | 1654 → **13**  | — → **106**     | 1685 → **75**   | —         |
| **Venta rápida: cobrar**           | 2922 → **630** | — → **615**     | 3181 → **613**  | —         |

«Darle a Cobrar» ya iba bien si la mesa y la caja estaban leídas; el segundo que notaba Richi salía cuando la caja no lo estaba, y en la venta rápida. Ahora se lee al entrar en la mesa. Una
diferencia de menos de 60 ms no se nota: es ruido de la medida.

### Estook App

| Qué se hace                      | Ordenador       | Tablet floja    | Móvil           | Viajes    |
| -------------------------------- | --------------- | --------------- | --------------- | --------- |
| Abrir la app sin sesión          | 146 → **159**   | 963 → **952**   | 543 → **575**   | 7 → 5     |
| **Entrar, hasta el Panel lleno** | 8026 → **2069** | 9574 → **3562** | 8458 → **2757** | 797 → 421 |
| **Volver a abrirla, con sesión** | 7548 → **1625** | 8195 → **2641** | —               | 812 → 331 |
| Almacén                          | 493 → **418**   | 1133 → **1198** | 842 → **800**   | 60 → 30   |
| Escandallos                      | 574 → **348**   | 826 → **617**   | 714 → **411**   | 56 → 14   |
| Carta                            | 424 → **265**   | 832 → **730**   | 678 → **470**   | 86 → 23   |
| Calendario                       | 302 → **188**   | 650 → **591**   | 450 → **357**   | 20 → 10   |
| Turnos                           | 301 → **239**   | 611 → **607**   | 407 → **334**   | 39 → 20   |
| Equipo                           | 598 → **396**   | 924 → **876**   | 793 → **565**   | 98 → 49   |
| Fichajes                         | 429 → **262**   | 613 → **491**   | 528 → **351**   | 48 → 24   |
| **Servicio › Jornadas**          | 3140 → **282**  | 3426 → **519**  | 3289 → **375**  | 76 → 23   |
| **Negocio › Ventas**             | 2435 → **378**  | 2884 → **708**  | 2720 → **546**  | 131 → 53  |
| Informes                         | 613 → **317**   | 715 → **457**   | 691 → **374**   | 68 → 29   |

La pantalla nueva se empieza a ver antes: en el ordenador, a las 5 o 15 milésimas de tocar. Lo de la tabla es **hasta que está llena**.

### Lo que solo se notaba con varios restaurantes

| Consulta, con doce restaurantes de un año | Antes         | Después                  |
| ----------------------------------------- | ------------- | ------------------------ |
| Almacén › Movimientos                     | 3.001         | **52**                   |
| Movimientos, buscando algo que no existe  | 5.300         | **1.589**                |
| El food cost real del mes                 | 2.057 a 2.362 | **355**                  |
| El Panel, a partir de la sexta vez        | hasta 12.376  | **igual que la primera** |

## 3 · Los fallos, de más grave a menos

Todos los de este apartado están **arreglados en esta entrega**, salvo que lo diga.

| N.º | Gravedad | Qué pasaba                                                                                                                               | Dónde                                                                           | A qué afectaba                          | La prueba                                                                                       |
| --- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 1   | **P1**   | Al cobrar, la regla que deja apuntar los platos hacía la lista de todos los cobros de todas las empresas: 2,5 segundos, y a más cada día | Reglas de `cobro_de_linea` y otras tres (0181, sección 1)                       | Cobrar, venta rápida, devolver          | `que-un-ano-no-pese`: ninguna regla hace esa lista                                              |
| 2   | **P1**   | Con varios restaurantes, lo vendido entre dos fechas pasaba de 0,4 a 10 segundos a la sexta vez que se pedía                             | `las_lineas_vendidas` y `las_mesas_del_servicio` (0181)                         | Panel, Ventas, Jornadas, Equipo         | `que-un-ano-no-pese`: se busca con las fechas de cada vez                                       |
| 3   | **P1**   | Movimientos, el food cost real y los tickets anulados leían el libro de almacén de todos los restaurantes                                | `consultas/almacen.ts`, `desviacion.ts`, `lo-que-no-cuadra.ts`, `lo-vendido.ts` | Almacén, Escandallos, anular y devolver | `que-un-ano-no-pese`: con muchos restaurantes, cada uno lee lo suyo                             |
| 4   | **P1**   | Para enseñar hoy se leía el año entero                                                                                                   | `consultas/caja.ts`, `como-va-hoy.ts`, `lo-que-se-vende.ts`                     | Panel, Jornadas, Ventas, caja, Tickets  | Las cifras, comparadas a 400, 30, 8, 1 y 0 días                                                 |
| 5   | **P1**   | El permiso se preguntaba en cada fila: catorce mil veces para sumar lo cobrado hoy                                                       | Las reglas de la caja y de la sala (0181, sección 2)                            | Todo el TPV                             | `que-un-ano-no-pese`: ninguna regla de lo que crece pregunta por fila; cada persona ve lo mismo |
| 6   | **P2**   | Las funciones de permisos se preparaban desde cero en cada pregunta: la mitad del procesador de la base                                  | 19 funciones (0181, sección 5)                                                  | Todo                                    | La misma, y 53.459 respuestas comparadas: ninguna distinta                                      |
| 7   | **P2**   | Cada consulta a la base hacía dos viajes, y nunca salían dos a la vez                                                                    | `servidor/infraestructura/postgres.ts`                                          | Todo                                    | `un-solo-viaje.prueba.ts`                                                                       |
| 8   | **P2**   | La primera petición de cada vez, y el permiso previo del navegador, iban a París y no a Irlanda                                          | `packages/cliente-api/src/index.ts`                                             | Abrir y entrar, en las dos apps         | `region.prueba.ts`                                                                              |
| 9   | **P2**   | El TPV volvía a leer la sala entera antes de dejar seguir                                                                                | `ganchos/usarLaSala.ts`, `usarAbrirLaMesa.ts`, `rapida/LaVentaRapida.tsx`       | Abrir mesa, mandar, venta rápida        | `la-venta-rapida.spec.ts`: la ventana sale antes de 1,5 s aunque la cuenta tarde 3              |
| 10  | **P3**   | Una prueba de los precios de compra fallaba de madrugada, porque contaba el día y no la jornada                                          | `los-precios-de-compra.prueba.ts`                                               | Solo las pruebas                        | La misma                                                                                        |

**Y uno de seguridad, P2, ya en producción** (se apunta aquí al estar arreglado): si una misma petición lanzaba a la vez varias lecturas de las que hace el sistema, una podía apagar el permiso antes de que acabara
otra, o dejarlo encendido hasta el final de esa petición (`enNombreDelSistema`, en `servidor/aplicacion/pago.ts`). Cada consulta seguía filtrando por su local, y no se vio ningún dato de otro. Ahora la cuenta la
lleva la base, con su prueba: `como-el-sistema.prueba.ts`.

**Cómo se reproduce:** con la base de un año, sin la 0181, cobrar cualquier mesa (1, 5); abrir el Panel seis veces seguidas con doce restaurantes (2); abrir Almacén › Movimientos (3).

### Las pistas del encargo, comprobadas

| La pista                                      | Qué es verdad                                                                                                                             |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Cobrar espera a la mesa y a la caja           | **Sí.** Ahora la caja se lee al entrar en la mesa                                                                                         |
| El TPV no guarda lo leído ni un rato          | **Sí, y está bien así**: enseña lo último y lo pone al día por detrás, y la sala tiene que ser la de ahora. Lo que faltaba era no esperar |
| Una petición que solo identifica tarda 110 ms | **Sí**, y sigue: es la distancia. Lo que se ha quitado son los viajes de dentro                                                           |
| El permiso previo suma 100 ms por dirección   | **Sí.** Ahora todas las lecturas van a una sola dirección                                                                                 |
| Que de verdad se use Irlanda                  | **No siempre**: la primera petición iba a París. Arreglado, y comprobado en producción que la región en la dirección funciona             |
| Enseñar lo guardado mientras contesta         | **No se ha puesto.** Volvería el riesgo del 1-oct (ver un momento el Panel de antes) y ya no hace tanta falta                             |

## 4 · Encendido 72 horas

Con el reloj adelantado y actividad seguida. **No es un Windows ni un Android de verdad encendido tres días**: eso queda por comprobar (parte 4).

| Memoria del navegador | Al empezar | 12 horas | 72 horas | Fugas   |
| --------------------- | ---------- | -------- | -------- | ------- |
| Estook TPV            | 4,6 MB     | 7,2 MB   | 8,1 MB   | Ninguna |
| Estook App            | 6,3 MB     | 9,7 MB   | 10,9 MB  | Ninguna |

El TPV guarda 39 KB en el aparato y hace unas 127 peticiones por hora sin que nadie lo toque.

**Lo que pesa cada app al abrirla** (comprimido): TPV, 379 KB; app, 270; admin, 148; carta del cliente, 109; web, 89. El TPV y la app pasan de los 250 KB de referencia; la velocidad manda sobre el tamaño
(CLAUDE.md, 7), y solo se descarga la primera vez.

## 5 · Cuánto aguanta

### Medido de verdad

Una base aparte en un ordenador de casa (Ryzen 5 2600), con 15 conexiones, doce restaurantes de un año, y **todos en hora punta a la vez**: 30 mesas por hora y tres aparatos cada uno, abriendo, mandando y cobrando.

| Restaurantes en hora punta | Lo normal | Los más lentos (1 de cada 20) | Cobrar | Cómo va            |
| -------------------------- | --------- | ----------------------------- | ------ | ------------------ |
| 10                         | 127       | 587                           | 690    | Bien               |
| 100                        | 111       | 252                           | 506    | Bien               |
| 200                        | 114       | 259                           | 483    | Bien               |
| 300                        | 383       | 891                           | 1.434  | Se empieza a notar |
| 400                        | 826       | 1.864                         | 2.778  | Lento              |
| 500                        | 6.316     | 9.521                         | —      | Se hunde           |

Los tiempos son dentro del servidor, sin la distancia. La fila de 500 se midió antes de los últimos arreglos. **El tope es el procesador de la base**, no las conexiones: con 30 en vez de 15, el mismo techo. Solo el
arreglo 6 sube ese techo de unas 115 operaciones por segundo a unas 150.

### Calculado, no probado

Con un 60 % de los restaurantes en hora punta a la vez, y a partir de lo medido. **Es una cuenta, no una promesa**: el procesador de Supabase no es el de casa.

| Restaurantes | Núcleos | Base de Supabase           | Al mes, aprox.                   |
| ------------ | ------- | -------------------------- | -------------------------------- |
| 10           | 0,2     | Micro                      | 25 $ (Pro)                       |
| 100          | 1,5     | Large                      | 125 $                            |
| 500          | 7,5     | 2XL                        | 425 $ y las peticiones           |
| 1.000        | 15      | 4XL                        | 975 $ y las peticiones           |
| 5.000        | 75      | Más de la mayor que venden | Hay que repartir en varias bases |
| 10.000       | 150     | Varias bases               | Hay que repartir en varias bases |

**Las peticiones**: un restaurante con TPV hace entre 150.000 y 180.000 al mes. Pasados los 2 millones del plan Pro, son unos 0,36 $ por restaurante y mes.

### Qué se rompe primero

1. **El plan gratuito**: 500.000 peticiones al mes, **2 o 3 restaurantes con TPV**; y 500 MB de base, menos de dos años de un restaurante. Además, se para si pasa una semana sin uso.
2. **El plan Pro sin ampliar**: unos 11 restaurantes antes de pagar peticiones de más, y unas decenas antes de subir la base de tamaño.
3. **Los avisos al momento entre aparatos**: de 3 a 5 conexiones por local. El gratuito deja 200; Pro, 500 incluidas y 10 $ por cada 1.000 más.

**Los límites y los precios**, leídos el 22-dic en las páginas de Supabase: [precios](https://supabase.com/pricing), [tamaños de la base](https://supabase.com/docs/guides/platform/compute-and-disk),
[límites de las funciones](https://supabase.com/docs/guides/functions/limits), [región](https://supabase.com/docs/guides/functions/regional-invocation) y [avisos al momento](https://supabase.com/docs/guides/realtime/limits).

## 6 · Lo que decide Richi

| N.º | Gravedad | Qué                                                                                                      | Recomendación                                                                                                                                  | Cuesta      |
| --- | -------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| A   | **P1**   | **Pasar a Supabase Pro** antes del primer cliente. Con el gratuito no se puede vender                    | Sí, el día que entre el primero. Ya estaba previsto en el Plan (E3)                                                                            | 25 $ al mes |
| B   | **P2**   | **Con la facturación encendida, el cobro espera a Verifacti**, y si Verifacti va lento, hasta 8 segundos | Dejar libre la pantalla en cuanto la base apunta el cobro, y que el papel salga cuando llegue el QR. Con su maqueta, y mirándolo en la parte 3 | Nada        |
| C   | **P3**   | La caja se vuelve a leer cada 30 segundos aunque nadie la toque                                          | Bajarlo: ya hay avisos al momento. Son menos peticiones que pagar                                                                              | Nada        |
| D   | **P3**   | En una tablet floja, el Almacén pinta todos los productos de golpe (1,2 segundos)                        | Pintar los que se ven. Solo si algún cliente tiene tablets así                                                                                 | Nada        |
| E   | **P3**   | Buscar en Movimientos algo que no existe tarda 1,6 segundos con un año                                   | Dejarlo: es raro, y encontrar algo es inmediato                                                                                                | Nada        |

## 7 · Lo que no se ha podido comprobar

- **Aparatos de verdad**: la tablet, el móvil y la caja están imitados. Los pasos para Richi, en [la 94](../pasos/pasos-de-la-velocidad.md).
- **72 horas en un Windows y en un Android de verdad.**
- **Lo que tardan en abrirse la carta del cliente, la web y el admin**: de ellas solo se ha mirado lo que pesan.
- **La mejora en producción**: hace falta fusionar, migrar y desplegar.
- **Más de 500 restaurantes**: está calculado.
- **De las 179 consultas, 97 se han mirado una a una con doce restaurantes.** Las demás pedían un dato concreto que la vuelta automática no les daba, o son del panel de administración.
- **Verifacti de verdad en el cobro**: en el laboratorio contesta uno de mentira.

## 8 · Lo que se miró en la preparación

- **Producción, al día**: las [#319](https://github.com/estook/EstookApp-V.2/pull/319), [#320](https://github.com/estook/EstookApp-V.2/pull/320) y [#321](https://github.com/estook/EstookApp-V.2/pull/321) fusionadas, 180 migraciones, y la API con sus 179 consultas y 470 comandos.
- **El primer repaso de seguridad**: las seis pruebas que atacan la API (otra empresa, otro local, un aparato de otro, cada rol, los roles contra la base y las puertas de cada operación), **sin ningún hallazgo**. Se les ha añadido
  lo último: las nóminas, las vacaciones, las horas del mes y entrar con PIN.
