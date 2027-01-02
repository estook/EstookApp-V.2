# ESTADO DEL PROYECTO

Última actualización: 2 de enero de 2027 · **En producción, todo hasta la #401: 221 migraciones y la API** (mirado el 2-ene). **Falta publicar la caja 1.20.0**: la publicada es la 1.19.0.

> **Solo el presente**: qué está a medias, qué espera de Richi y lo siguiente. **Nunca afirma algo que no sea cierto en ese momento**, no pasa de 150 líneas ni ninguna de texto de 700 caracteres (lo vigila una prueba). Las reglas y dónde leer cada cosa, en [`CLAUDE.md`](CLAUDE.md); **lo que queda y en qué orden, en [el camino](docs/MAPA-de-modulos.md)**; qué existe en la app, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md). Lo que decía antes, entero, en [la historia](docs/historia/LEEME.md): el último, [hasta el 1-ene](docs/historia/ESTADO-hasta-el-1-ene-2027.md). Se escribe **en el mismo pull request que el trabajo**.

---

## 0 · El relevo

**Lo que está a medias**, para la cuenta que entre (las reglas de entrar y salir, en `CLAUDE.md`):

- **El camino, en dos partes, aprobado por Richi** (2-ene; [0274](docs/decisiones/0274-las-condiciones-y-el-camino-nuevo.md) y [0276](docs/decisiones/0276-lo-que-contesto-richi-el-2-ene.md)): **primero lo nuevo** (filas 1 a 7) **y después lo que ya teníamos**, en el orden que está, empezando por Android.
- **Por dónde va la parte 1**: **lo que pide la ley (M35) y cada dato, una sola vez (M36), están en producción**, con lo de Tapaya que no espera a la reunión ([0282](docs/decisiones/0282-tapaya-lo-que-no-espera-a-la-reunion.md)). Falta la caja 1.20.0, para el logo en el ticket.
- **«No es este local»** ([0283](docs/decisiones/0283-no-es-este-local-y-quien-hace-el-alta.md)): construido en la #402, con **invitar por correo a otro propietario o a un manager** ([0284](docs/decisiones/0284-invitar-a-quien-lleva-la-empresa.md)) y **el primer día de cada trabajador** ([0285](docs/decisiones/0285-el-primer-dia-de-quien-trabaja.md)). **Espera a que GitHub quede en verde, y a Richi.**
- **Locales y planes (M37, fila 2)**: Richi **aprobó la maqueta** (2-ene) y pidió construirla. **A medias en la rama `locales-y-planes-m37`**, que sale de la #402 y no tiene PR: **no se fusiona todavía**. La #402 (0283 a 0285) va sola y antes.
  - **Hecho, el servidor**: la migración 0224, el dominio (`cada-local-su-plan.ts`), lo que lee el plan de cada local, los comandos `cambiar_el_plan_de_un_local`, `anadir_un_local` y `empezar_por_este_plan`, las consultas, el reloj con el correo de una semana antes, las comisiones, la rentabilidad y el admin.
  - **Falta, 1: copiar lo del primero** (la carta; los productos, los proveedores y los escandallos; el logo y el color), con una función en la 0224 y un comando. No se copian los datos de ejemplo, el mínimo de almacén, ni los platos del día. **Las fotos se comparten por su clave**, así que antes de borrar una se mira que no la use otro local (`fotos.ts`, `fichas.ts`, `la-carta.ts` y `marca.ts`).
  - **Falta, 2: las nueve pantallas** de [la maqueta](docs/maquetas/locales-y-planes.html): `ElegirPlan`, `pago/`, `Suscripcion`, `alta/` y `centro/`. `cada_local` y los pagados sin empezar ya los da `mi_suscripcion`; en el Centro de control faltan la puesta en marcha de cada uno y los que no se han empezado.
  - **Falta, 3**: `se-usan.prueba.ts` en rojo hasta que una pantalla llame a los tres comandos; pasar vitest entero y todas las e2e; una prueba de la Pausa de un solo local a los seis meses; `stripe:probar` con un plan por local; y los documentos, con la decisión 0286 (ya citada en el código y **sin escribir**), la prueba 153 y los contadores.
- **Los Ajustes nuevos** ([0272](docs/decisiones/0272-los-ajustes-nuevos.md)), en producción. Richi todavía no ha contado cómo le ha ido con las tres pruebas de lo último: la 146, la 147 y la 148.
- **Lo que contestó Richi el 2-ene** ([0276](docs/decisiones/0276-lo-que-contesto-richi-el-2-ene.md)), en producción. **Y la [0277](docs/decisiones/0277-sin-modo-sin-declarar-el-sii-y-el-logo-del-ticket.md)**, también en producción: el SII no libra de TicketBAI en el País Vasco. Ningún modo para no declarar tickets, ni con aviso: no se vuelve a proponer. El local del piloto está en Madrid.
- **Lo que pidió Richi el 2-ene está hecho, cada cosa en su PR**, menos lo que solo puede hacer él: el alta y el pago de prueba en Tapaya, con una cuenta nueva y no con Pizzeriacazzo ([sus pasos](docs/pasos/pasos-de-pagar-online.md)). Sin esa prueba no se sabe en qué idioma sale su página de pago.
- **Lo que las condiciones prometen y la app no hace todavía**: descargarlo todo de una vez y borrar a los 60 días (fila 4). Tiene que existir antes del primer cliente que pague.
- **Tapaya no deja repetir un CIF**: una empresa con dos locales solo podría cobrar con tarjeta en uno. **No se programa nada hasta la reunión**; las opciones, en la 0282, apartado 2.
- **No se puede abrir otro local una vez acabado el alta**: `crear_local` solo se usa en ella. Es la fila 2.
- **Ajustes › Idioma guarda lo elegido y no cambia nada**: Richi quiere que siga a la vista hasta que funcione (0272). Es la fila 5.
- **Todo lo demás está construido y en producción, y casi nada probado con aparatos.** Qué hay que probar y en qué orden, en [las pruebas pendientes](docs/pruebas-pendientes.md), apartado 0. El servidor todavía acepta un efectivo sin PIN, por las cajas sin actualizar (0260, apartado 4).
- **La revisión con el plugin Claude Security**: hechos el servidor y la base. **A las apps no se pasa** (Richi, 25-dic): no se vuelve a preguntar.
- Un fallo de seguridad sin arreglar no se escribe aquí: va en `C:\Users\rixy-\estook-auditoria-privada`, y **lo que haya apuntado se lee al empezar**.

**Lo que hay que saber al tocar algo:**

- **El alta en Tapaya pide el local e internet a la vez** (0267), porque después no se puede añadir. IKATZ se dio de alta antes, solo para el local. **Al primer restaurante de verdad se le da de alta con la tarifa ya hablada** ([lo leído](docs/estook-tpv-android-y-el-cobro.md), 12.4).
- **Los envases de plástico de lo de llevar** se cobran aparte y salen en el ticket, por ley ([lo investigado](docs/legal/lo-investigado.md), J3). Con la 0265 ya se puede, en Carta online › Pedidos online › Envase; **en la venta rápida, todavía no**.
- **La ficha de Google de IKATZ está unida a un Burger King**: sus reseñas son las de otro. Con la 0283 se quita en Ajustes › Tu ficha de Google.
- **La tienda de prueba de Uber**, «Estook Test Restaurant», conectada a IKATZ desde el 16-dic. Su contraseña está en el gestor de contraseñas de Richi.

---

## 1 · Dónde estamos

|             |                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **`main`**  | Todo fusionado hasta la **#401** (2-ene). Lo de cada entrega, en [la historia de los módulos](docs/historia-de-los-modulos.md)                               |
| **Base**    | Supabase, **221 de 221** migraciones (2-ene). Todas las tablas de `estook`, `plataforma` y `facturacion` con seguridad por filas                             |
| **API**     | Con todo lo de `main` (2-ene)                                                                                                                                |
| **Sitio**   | `estook.com` (la web), `/app/`, `/carta/<local>`, `/factura/<código>`, `/admin/` y `/tpv/` (Estook TPV), en GitHub Pages. Se publica solo al fusionar        |
| **La caja** | Para Windows, la 1.19.0 (31-dic), con las librerías al día                                                                                                   |
| **GitHub**  | Tres comprobaciones obligatorias; las de pantalla, en cuatro máquinas a la vez. Las fotos de `capturas.spec.ts` se suben solas (lección 265)                 |
| **Copias**  | Cada lunes, la base entera y los ficheros: cifrada, **ensayada entera** (0219) y 90 días en GitHub ([`copias-de-seguridad.md`](docs/copias-de-seguridad.md)) |

---

## 2 · Lo que es de Richi

**Ahora, por este orden:**

1. **Fusionar «No es este local» y desplegar la API**, con [sus pasos](docs/pasos/pasos-de-no-es-este-local.md) (la 152). No lleva migración.
2. **Publicar la caja 1.20.0**, con [los pasos del logo en el ticket](docs/pasos/pasos-del-logo-en-el-ticket.md) (la 150).
3. **Mirar la maqueta de «Locales y planes»** y decir si vale.
4. **Probar lo que ya está puesto**: [lo que se informa](docs/pasos/pasos-de-lo-que-se-informa.md) (la 149) y [cada dato, una sola vez](docs/pasos/pasos-de-cada-dato-una-sola-vez.md) (la 151).
5. **Mejor antes de la reunión: la tarjeta de prueba, con una cuenta nueva**, con [sus pasos](docs/pasos/pasos-de-pagar-online.md), desde el apartado 3 (la 144).
6. **Probar la casilla y el aviso de Bilbao**, con [estos pasos](docs/pasos/pasos-de-lo-que-se-acepta.md) (la 147), que ya está puesto.
7. **Probar los Ajustes nuevos**, con [sus pasos](docs/pasos/pasos-de-los-ajustes-nuevos.md) (la 146). Ya están puestos.
8. **Probar las puertas de la ley**, con [los suyos](docs/pasos/pasos-de-las-puertas-de-la-ley.md) (la 148). Ya están puestas: la tienda de Pizzeriacazzo sigue cerrada hasta que se escriba el correo para los clientes y se digan los alérgenos de algún plato.

**Y nada más que corra prisa.** Lo que queda por hacer fuera del código, con sus fechas, está en **dos listas**, y en ningún otro sitio:

- **[La lista de pendientes](docs/lo-que-queda-para-el-final.md)**: la reunión con Tapaya (hacia el 8 de enero), lo que hace falta antes del primer cliente, lo que decide Richi, lo que espera a otros y lo pequeño.
- **[Las pruebas pendientes](docs/pruebas-pendientes.md)**: todo lo que hay que probar a mano, en su orden. Hasta la fila 13 es lo que hace falta antes de vender.

**IMPORTANTE, que no se olvide: el titular de Estook.** Richi se da de alta (autónomo o S.L.) **cuando llegue el primer cliente que pague, no antes** (3-dic): el código no depende de eso. **Cobrar con tarjeta no se ofrece a nadie** hasta acabar Estook Pay · 2 y el piloto (0161). **El Stripe de verdad, ya**, en cuanto la 111, B2, salga bien (25-dic): no se pregunta más.

---

## 3 · El siguiente paso

**La reunión con Tapaya**, hacia el 8 de enero: la fila 1 del [camino](docs/MAPA-de-modulos.md). Van [las catorce preguntas](docs/estook-tpv-android-y-el-cobro.md) (12.6) y lo que hace falta para encenderlo de verdad (12.7). **Mientras, la fila 2, locales y planes**: en cuanto Richi apruebe la maqueta, la base y el servidor.

**La auditoría** (Plan, E5) ya tiene sitio: es **la fila 6**, al acabar lo nuevo, porque así la pidió Richi el 1-ene. Van veintiocho entregas de código desde la última.

Las reseñas se construyen cuando Google conteste. Si Richi cuenta un fallo de sus pruebas, va antes que todo.

**Lo que decidió la IA por su cuenta** en estas entregas: la 0283, apartado 2; la 0282 y la 0281, apartado 4; la 0280, apartado 3; la 0279, apartado 2; la 0277, apartado 2; la 0276, apartado 4; la 0275, apartado 2; la 0274, apartado 5, y [las condiciones](docs/legal/las-condiciones.md), apartado 2. Todo lo anterior, entrega a entrega, en [`docs/lo-que-decidio-la-ia.md`](docs/lo-que-decidio-la-ia.md).
