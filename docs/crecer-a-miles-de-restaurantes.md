# Crecer a miles de restaurantes

**Escrito el 25 de diciembre de 2026** ([0225](decisiones/0225-preparado-para-crecer.md)). Qué se hace con 100, 500, 1.000, 2.000 y 5.000 restaurantes, qué cuesta, con qué medida se pasa al siguiente escalón y cómo se repartirían los clientes en varias bases. **El reparto no está construido.**

> **Qué es medido y qué es cuenta.** Lo medido sale de un ordenador de casa, en [la parte 1 de la auditoría](auditorias/auditoria-2026-12-23-parte-1-velocidad-y-capacidad.md) (apartado 5). Lo demás son **cuentas hechas con eso** y con los precios de Supabase leídos el 25-dic. Las de verdad salen de medir con lo de pago (Plan, M34), y entonces se corrigen aquí.

## Los escalones

Restaurantes con Estook TPV, con seis de cada diez en hora punta a la vez.

| Restaurantes | Base de Supabase   | Al mes, aprox. | Por restaurante | Qué se hace antes de llegar                                                        |
| ------------ | ------------------ | -------------- | --------------- | ---------------------------------------------------------------------------------- |
| **100**      | Large              | 265 $          | 2,70 $          | La mudanza (M27) y medir con lo de pago (M34)                                      |
| **500**      | 2XL                | 815 $          | 1,60 $          | El reloj, por partes. La carta del QR, desde la red de Cloudflare                  |
| **1.000**    | 4XL                | 1.675 $        | 1,70 $          | Una copia de la base solo para leer: Negocio, los informes y el admin              |
| **2.000**    | Dos bases de 4XL   | 3.350 $        | 1,70 $          | **Repartir a los clientes en dos bases.** Se empieza a construir al llegar a 1.200 |
| **5.000**    | Cinco bases de 4XL | 8.400 $        | 1,70 $          | Otra base cada mil restaurantes, sin tocar el código                               |

**De qué se compone.** La base (Large 110 $, 2XL 410 $, 4XL 960 $), los 25 $ del plan Pro, la vuelta a un punto exacto (100 $ por base), las peticiones (165.000 al mes por restaurante, 2 $ el millón pasados los 2 primeros), los aparatos conectados a la vez (cuatro por restaurante, 10 $ cada mil pasados los 500) y los avisos al momento (**supuesto**: 100.000 al mes por restaurante, 2,50 $ el millón pasados los 5 primeros). Sin la copia de solo leer, que cuesta como otra base de su tamaño. Verifacti, Stripe y la IA van aparte, en [el coste por local](coste-por-local.md).

**Lo que dice esta cuenta.** El servidor de un restaurante con TPV cuesta **unos 1,50 € al mes, y no los 0,55 € escritos** en el coste por local. Con Pro a 69 € cambia poco, y se corrige allí cuando se mida.

## Con qué medida se pasa al siguiente

Se sube **cuando se cumpla una** durante una semana, en hora punta. Nunca por el número de clientes.

| Qué se mira                                    | Se sube si                   | Dónde se ve                 |
| ---------------------------------------------- | ---------------------------- | --------------------------- |
| El procesador de la base                       | Pasa del 60 %                | Supabase, «Observability»   |
| Cobrar, mandar a cocina o abrir la sala        | Una de cada veinte > 300 ms  | Los registros de la API     |
| Las conexiones a la base                       | Pasan del 70 % de su tope    | Supabase                    |
| Los aparatos conectados a la vez, en cada base | Pasan de 7.000 (tope 10.000) | Supabase, avisos al momento |
| Lo que tarda el reloj de cada día              | Pasa de 60 segundos          | Los registros de la API     |

Subir de tamaño la base la para unos minutos: se hace en la ventana de 4:00 a 7:00 (Plan, M27).

## Lo que hoy lo impediría

| Qué                                                                                                                                                                                                                                                                | Desde cuántos                | Qué se hace                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **El reloj de cada día lo hace todo de una vez.** Recorre todas las cuentas en una sola operación, y Supabase corta una petición a los 150 segundos. Si la corta, se deshace entera: a la hora siguiente empieza otra vez y **podría repetir correos ya mandados** | Unos cientos. Se mide en M34 | **Lo primero**: que apunte cada cuenta al acabarla y siga por la siguiente. No es barato (toca los correos de cobro y la Pausa), así que va en M34 con su prueba. **Antes de 300 restaurantes** |
| **La carta del QR sale de la base** cada vez que alguien la escanea                                                                                                                                                                                                | Se nota desde 500            | Desde la red de Cloudflare, en la mudanza (M27)                                                                                                                                                 |
| **La caja preguntaba cada 30 segundos** aunque nadie la tocara                                                                                                                                                                                                     | Se paga desde el primero     | **Arreglado** (0225): avisa al momento, y se relee cada 2 minutos                                                                                                                               |
| **La lista de clientes del admin**, que también usan los avisos de Stripe y el reloj, tardaba casi seis minutos con 3.000                                                                                                                                          | Unos cientos                 | **Arreglado** (0225): menos de un segundo                                                                                                                                                       |
| **Trece consultas leían lo de todos los restaurantes**, abrir la app entre ellas                                                                                                                                                                                   | Se nota desde 1.000          | **Arreglado** (0225), y una prueba lo vigila                                                                                                                                                    |
| **Las cifras de Negocio se sumaban otra vez** en cada visita                                                                                                                                                                                                       | Con muchos locales a la vez  | **Arreglado** (0225): las de cada día, guardadas                                                                                                                                                |
| **El correo es único en todo Estook**, y una persona puede estar en dos empresas                                                                                                                                                                                   | Al repartir en varias bases  | El directorio, aquí abajo                                                                                                                                                                       |
| **Las apps llevan escrita una sola dirección** de la API y de los avisos                                                                                                                                                                                           | Al repartir en varias bases  | La API contesta con la suya al entrar                                                                                                                                                           |
| **Stripe, Verifacti, Tapaya, Uber y Glovo avisan a una sola dirección**                                                                                                                                                                                            | Al repartir en varias bases  | La puerta, aquí abajo                                                                                                                                                                           |

## Cómo se repartirían los clientes en varias bases

**Cada empresa vive entera en una base**, con todos sus locales. Así nada cambia dentro: las mismas tablas, la misma seguridad y ninguna consulta que mire dos bases. Quien lleva veinte restaurantes los tiene juntos, y su Centro de control lee de una sola.

1. **Un directorio pequeño y aparte** dice en qué base está cada empresa, cada correo, cada dirección de carta y cada código de «Pide tu factura». No guarda nada más: ni ventas ni datos de la plantilla.
2. **Al entrar**, se pregunta al directorio y la app se queda con la dirección de su base. Un aparato del local la guarda al vincularse: **si el directorio se para, los que ya están dentro siguen cobrando.**
3. **Los avisos de fuera** (Stripe, Verifacti y los demás) llegan a una puerta que mira de quién son y los pasa a su base. Si esa base no contesta, los guarda y lo reintenta.
4. **Quien trabaja en dos empresas de bases distintas** elige en cuál entra, como hoy. Las dos no se ven a la vez.
5. **El admin** pregunta a cada base y suma. Los clientes nuevos van a la que tenga más sitio.
6. **Las migraciones** se pasan a todas, una detrás de otra, y la API no se despliega hasta que estén todas.
7. **Mover una empresa de base** se hace de madrugada: se copia, se comprueba que cuadran los tickets y la caja, y solo entonces cambia el directorio. **Las facturas viajan tal cual**, con sus números y sus huellas: ni una se vuelve a emitir.

**Por qué no antes.** Con una base se llega a unos mil restaurantes, y repartir añade una pieza que puede fallar delante de todos los clientes.

## Lo que ya está listo para eso

- Cada fila dice de qué empresa y de qué local es, y la base lo vigila tabla por tabla.
- Los identificadores no se repiten entre bases: una empresa se puede mover sin renumerar nada.
- Las apps saben a qué base hablar por una sola dirección, que está en un sitio de cada una.
- **Redis, no por ahora**: con qué medida se volvería a mirar está en [la 0224](decisiones/0224-lo-que-decidio-richi-del-informe-final.md), apartado 2.

**De dónde salen los precios y los topes**, leídos el 25-dic: [tamaños de la base](https://supabase.com/docs/guides/platform/compute-and-disk), [peticiones](https://supabase.com/docs/guides/platform/manage-your-usage/edge-function-invocations), [avisos al momento](https://supabase.com/docs/guides/realtime/pricing) y [sus topes](https://supabase.com/docs/guides/realtime/limits), y [los de las funciones](https://supabase.com/docs/guides/functions/limits). La vuelta a un punto exacto, del coste por local.
