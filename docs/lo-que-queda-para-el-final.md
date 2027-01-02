# La lista de pendientes

> **Lo que no es construir una pantalla**: llamadas, papeles, cuentas, fechas y decisiones. Lo pidió Richi el 1-ene-2027: «si quedan cosas pendientes, se apuntan en una lista». Se llamaba «Lo que queda para el final».
>
> **Hay dos listas, y nada más**: esta, y [las pruebas pendientes](pruebas-pendientes.md), con lo que hay que probar a mano. Lo que hay que **construir** está en [el camino](MAPA-de-modulos.md).
>
> Cuando algo se hace, sale de aquí. Hasta finales de enero nadie cobra de verdad: casi nada corre prisa.

## 1 · Al llegar a la fila 9 del camino, con una cuenta nueva

**La IA se lo recuerda a Richi ese día, punto por punto, sin que él lo pida.** Es la parte B, C y D de su encargo, y **no se hace en Pizzeriacazzo**.

| N.º | Qué                                                                                                                                                                                                   | Dónde están los pasos                                                                                                                        |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Quitar el «Receipt logo»** en el panel de Tapaya: **Application** → **App theme** → **Receipt logo** → la papelera. Ese logo es el del recibo, y se dejó vacío para que salga el nombre de cada bar | [Pagar online](pasos/pasos-de-pagar-online.md), apartado 2                                                                                   |
| 2   | **B · Preparar el local**: el permiso de la tarjeta, la facturación de prueba, la caja y la tienda online                                                                                             | [Pagar online](pasos/pasos-de-pagar-online.md), del 3.1 al 3.4. **Están escritos para Pizzeriacazzo**: la IA los rehace para la cuenta nueva |
| 3   | **C · El alta del cobro con tarjeta**, con datos inventados y con un CIF que no se haya usado ya en Tapaya                                                                                            | Los mismos pasos, 3.5                                                                                                                        |
| 4   | **D · Pagar un pedido online** con la tarjeta de prueba: uno aceptado, uno rechazado, uno sin terminar y una devolución                                                                               | Los mismos pasos, del 4 al 6                                                                                                                 |
| 5   | **Las pruebas que hacen falta antes de vender**                                                                                                                                                       | [Las pruebas pendientes](pruebas-pendientes.md), apartado 0, hasta la línea                                                                  |

## 2 · Con fecha

| Cuándo                     | Qué                                                                                                                                        | De quién                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| **Hacia el 8 de enero**    | La reunión con Tapaya (apartado 3)                                                                                                         | Richi                                     |
| **12 de enero de 2027**    | Desde ese día, la ley no deja cobrar por irse con los datos. Las condiciones ya dicen que no cuesta nada                                   | Nada que hacer                            |
| **12 de febrero de 2027**  | Quien vende para llevar tiene que decir con un cartel que el cliente puede traer su recipiente. El cartel hecho va en la fila 1 del camino | La IA                                     |
| **6 de octubre de 2028**   | VERI\*FACTU para los restaurantes, y también para las facturas de la cuota de Estook (Anexo, 1.2)                                          | Filas 15 y 16 del camino                  |
| **Cuando salga en el BOE** | El registro horario digital. Mirado el 1-ene: sin publicar                                                                                 | La IA lo vuelve a mirar en cada auditoría |

## 3 · La reunión con Tapaya, hacia el 8 de enero

Las preguntas están escritas, una a una, en [el cobro con tarjeta](estook-tpv-android-y-el-cobro.md): las del 11.4, de la 8 a la 13, y las del 12.6, de la 14 a la 28. **Las tres que no pueden faltar:**

1. **El CIF repetido** (la 23). Una empresa con dos locales hoy solo puede cobrar con tarjeta en uno. Se les pide que dejen repetirlo; si no, que digan cómo separar el dinero de cada local con un solo comercio.
2. **La tarifa**, la del local y la de internet, **y por escrito**. Está por negociar: su publicada es 0,90 % + 0,10 € en el local y 0,90 % + 0,20 € por internet. Mientras no se cierre, se construye y se prueba, pero **no se ofrece a nadie**.
3. **Cobrar en la puerta con el móvil del repartidor** (la 28).

Mientras no contesten, Estook ya lo dice claro en la pantalla, con el nombre del otro local ([0269](decisiones/0269-tapaya-repasado.md)). **Después de la reunión**: una prueba con un móvil Android con NFC (el de la madre de Richi), porque su entorno de pruebas no funciona en un emulador.

## 4 · Antes del primer cliente que pague

| Qué                                                                                                                                        | Por qué                                                                                                                                                                                                                                                                                                                                                                             | De quién                      |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| **El IVA de la cuota en Canarias, Ceuta y Melilla**                                                                                        | Hoy se cobra siempre el 21 %, y a una empresa de allí no se le cobra IVA ([0276](decisiones/0276-lo-que-contesto-richi-el-2-ene.md), 7). Se arregla en la fila 2 del camino                                                                                                                                                                                                         |
| **Que un profesional lea** las condiciones, el contrato de datos y la privacidad                                                           | Los ha escrito la IA con la ley delante. No es un abogado. Qué tiene que mirar: [las condiciones](legal/las-condiciones.md), [el contrato](legal/contrato-de-encargado.md) y [las preguntas](legal/preguntas-al-asesor.md)                                                                                                                                                          | Richi                         |
| **Tener firmado el contrato de datos con cada proveedor**                                                                                  | El nuestro dice al restaurante que existe. Los de Verifacti, Anthropic y Resend van dentro de sus condiciones. **Hay que mirar en la cuenta** los de Supabase, Cloudflare, Sentry y GitHub. La IA prepara los pasos de cada uno                                                                                                                                                     | Richi, con los pasos de la IA |
| **Quitar Formspree** del formulario de la web y mandarlo por nuestro servidor                                                              | No se ha encontrado su contrato de datos. Y es una empresa menos                                                                                                                                                                                                                                                                                                                    | La IA, en la fila 15          |
| **Autónomo o sociedad**                                                                                                                    | De momento, el titular es Richi como persona: un autónomo responde de las deudas **con todos sus bienes** (Código Civil, art. 1911), y en una sociedad limitada los socios no responden personalmente (Ley de Sociedades de Capital, art. 1.2). Se habla con una gestoría **antes de vender Estook TPV**, no después. Las condiciones ya permiten pasar los contratos a la sociedad | Richi                         |
| **Un seguro de responsabilidad civil profesional**, que cubra fallos del programa y de datos                                               | Lo que cuesta una noche sin caja no lo tapa una cláusula. Pedir precio a dos o tres                                                                                                                                                                                                                                                                                                 | Richi                         |
| **El alta de autónomo** (o la sociedad)                                                                                                    | Cuando entre el primer cliente que pague, no antes (3-dic)                                                                                                                                                                                                                                                                                                                          | Richi                         |
| **El Stripe de verdad**                                                                                                                    | **Ya**, en cuanto la prueba 111, B2, salga bien (25-dic: decidido)                                                                                                                                                                                                                                                                                                                  | Richi                         |
| **La mudanza**, todo junto, con la copia de cada día                                                                                       | Hoy la copia es la de los lunes: en el peor caso se pierden siete días                                                                                                                                                                                                                                                                                                              | Fila 16 del camino            |
| **En Verifacti**, que ya se paga: dar de alta el NIF y firmar la representación                                                            | Por cada restaurante real, al pasar a real ([el precio](el-precio-de-verifacti.md))                                                                                                                                                                                                                                                                                                 | Richi                         |
| **VeriFactu en real**                                                                                                                      | Con la mudanza y las pruebas hechas. IKATZ se queda con la empresa de pruebas                                                                                                                                                                                                                                                                                                       | Los dos                       |
| **El contrato de los vendedores**, visto por un asesor ([0245](decisiones/0245-el-admin-los-vendedores-y-lo-que-nos-queda.md), apartado 7) | Antes del primer pago a un vendedor                                                                                                                                                                                                                                                                                                                                                 | Richi                         |
| **El aviso de caída**: encenderlo en Sentry                                                                                                | Para enterarse antes que el cliente. Son los pasos de la prueba 108                                                                                                                                                                                                                                                                                                                 | Richi                         |

**El titular, que no se olvide.** Giulietta es un piloto en **NO VERI\*FACTU**: con su certificado digital, la prueba 49 hecha y la declaración responsable, que lleva el nombre y el NIF de quien hace Estook (hoy, Richi, que la firma en el admin; 0173).

## 5 · Lo que decide Richi

Ninguna para el trabajo de ahora.

| N.º | La pregunta                                                                                                                                                                                      | Lo que se recomienda                                                                                                                                      | Cuándo                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| 1   | **Quién coge el teléfono por la noche.** El horario es de 9:00 a 22:00, y una cena acaba más tarde                                                                                               | Con los primeros locales, hasta que cierren. Con más de diez, se vuelve a pensar. Y «¿Algo no va?» dentro del TPV (fila 5) quita la mitad de las llamadas | Antes del ensayo en Giulietta  |
| 2   | **Vender antes, sin Android**                                                                                                                                                                    | Decidirlo al acabar la fila 9 del camino                                                                                                                  | Entonces                       |
| 3   | **Un solo horario del local**, para todo Estook ([0272](decisiones/0272-los-ajustes-nuevos.md))                                                                                                  | Sí, con el alta nueva: viene de Google y ya no se escribe en tres sitios                                                                                  | Con la maqueta de la fila 5    |
| 4   | **Cuentas, el día 1 de cada mes** (plan Gestión): sale «Enero, sin ningún total todavía» y no hay forma de ver cómo cerró diciembre                                                              | Poder pasar al mes anterior, como en Negocio. Lleva su maqueta                                                                                            | Con lo que se toque de Gestión |
| 5   | **Del 13 al 19** del [informe final](auditorias/auditoria-2026-12-25-parte-6-el-informe-final.md), apartado 5: el certificado de NO VERI\*FACTU, Fogón, las páginas de la web, GitHub en privado | Cada una trae la suya                                                                                                                                     | Cada una dice cuándo           |
| 6   | Los cambios que la IA hizo a la maqueta de la pausa del 8-nov (0142, sección 8) y **cuánto dura el logo al abrir** (0130)                                                                        | Dejarlo como está                                                                                                                                         | Cuando quiera                  |
| 7   | **Abrir Estook TPV en el País Vasco, Navarra, Ceuta o Melilla**                                                                                                                                  | Cuando un restaurante de allí lo pida. Navarra podría ser lo más corto, si se confirma (A13)                                                              | Después del piloto             |

## 6 · Esperando a otros

Lo que se construirá cuando contesten está en [el camino](MAPA-de-modulos.md), apartado 3. **Lo que le toca a Richi para que contesten:**

- **Google**: pedirle las reseñas, con [estos pasos](pasos/pasos-de-servicio-y-negocio-4.md) (la 127: es un trámite, no una prueba).
- **Uber**: si no se hizo antes del 18-dic, contestar a su caso con el aviso de la pausa, cómo se quita un retraso, cómo se acaba un pedido de prueba y las ofertas (los textos, en la [0189](decisiones/0189-conectar-uber-sin-quedarse-atascado.md), apartado 5, y en [la 69](pasos/pasos-de-uber-en-carta-online.md)).
- **Glovo**: que dé el acceso de integrador.
- **Just Eat**, cuando quiera: preguntar en `integrations@justeattakeaway.com` si en España se puede trabajar sin su tablet.

## 7 · Pequeñas, cuando Richi quiera

- Borrar la clave «Estook pruebas».
- Poner `CORREO_REMITENTE` a `Estook <info@estook.com>` en Supabase.
- Quitar «Automatically expose new tables» en Supabase.
- Regenerar las claves de Google que pasaron por un chat.
- El logo de 1906 y la foto de las croquetas a 320 px o más, para Uber.
- Pedir «He olvidado mi contraseña» y ver que llega el correo (Resend, verificado el 20-dic).

## 8 · La limpieza de documentos, a la espera de su sí

No se borra nada: lo que sobra se muda a [la historia](historia/LEEME.md). El camino y ESTADO ya se acortaron el 1-ene, con lo de antes guardado entero.

| Qué                                                                                                                                                   | Por qué                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Mudar cuatro ficheros de pasos: la carta en cuatro, las propinas y los ajustes del TPV, lo vendido baja (M20 · 1), y todo en vivo y Google en la caja | Ningún documento lleva a ellos. Antes se mira que Richi los haya probado: si no, se quedan |
| Enlazar seis decisiones que nadie enlaza: 0003, 0004, 0009, 0164, 0165 y 0166                                                                         | Para que se encuentren. Las decisiones no se tiran nunca                                   |

## 9 · Lo que no se ha podido comprobar

- **En Tapaya**: cuándo hay que mandarles la dirección de internet de quien firma, y un alta con internet de principio a fin en su entorno de pruebas ([0269](decisiones/0269-tapaya-repasado.md), apartado 4). Lo primero se pregunta en la reunión; lo segundo se ve en la fila 3 del camino.
- **Con aparatos**: todo lo de [las pruebas pendientes](pruebas-pendientes.md) que pide una impresora, un cajón o cortar internet. **Es el riesgo más grande que queda**: las máquinas lo prueban con aparatos de mentira.
- **En los contratos de los proveedores**: se ha leído lo que publican ([lo investigado](legal/lo-investigado.md), L), no lo que tiene firmada la cuenta de Estook.
