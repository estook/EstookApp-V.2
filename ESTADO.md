# ESTADO DEL PROYECTO

Última actualización: 2 de enero de 2027 · **En producción, todo hasta la #397: 218 migraciones y la API** (mirado el 2-ene). La caja para Windows, en la 1.19.0.

> **Solo el presente**: qué está a medias, qué espera de Richi y lo siguiente. **Nunca afirma algo que no sea cierto en ese momento**, no pasa de 150 líneas ni ninguna de texto de 700 caracteres (lo vigila una prueba). Las reglas y dónde leer cada cosa, en [`CLAUDE.md`](CLAUDE.md); **lo que queda y en qué orden, en [el camino](docs/MAPA-de-modulos.md)**; qué existe en la app, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md). Lo que decía antes, entero, en [la historia](docs/historia/LEEME.md): el último, [hasta el 1-ene](docs/historia/ESTADO-hasta-el-1-ene-2027.md). Se escribe **en el mismo pull request que el trabajo**.

---

## 0 · El relevo

**Lo que está a medias**, para la cuenta que entre (las reglas de entrar y salir, en `CLAUDE.md`):

- **El camino, en dos partes, aprobado por Richi** (2-ene; [0274](docs/decisiones/0274-las-condiciones-y-el-camino-nuevo.md) y [0276](docs/decisiones/0276-lo-que-contesto-richi-el-2-ene.md)): **primero lo nuevo** (filas 1 a 9) **y después lo que ya teníamos**, en el orden que está, empezando por Android.
- **Por dónde va la parte 1**: la **fila 1** tiene hechas y en producción la parte 1 (las condiciones, el contrato de datos y la casilla) y la 2 (las puertas de la ley, [0275](docs/decisiones/0275-las-puertas-de-la-ley.md)). **Falta la 3.** De la 2 a la 9 no se ha empezado ninguna, salvo el alta en Tapaya y el pago online (fila 3), construidos y sin probar de punta a punta.
- **Los Ajustes nuevos** ([0272](docs/decisiones/0272-los-ajustes-nuevos.md)), en producción. Richi todavía no ha contado cómo le ha ido con las tres pruebas de lo último: la 146, la 147 y la 148.
- **Lo que contestó Richi el 2-ene** ([0276](docs/decisiones/0276-lo-que-contesto-richi-el-2-ene.md)), en producción. **Y la [0277](docs/decisiones/0277-sin-modo-sin-declarar-el-sii-y-el-logo-del-ticket.md)**, también en producción: el SII no libra de TicketBAI en el País Vasco. Ningún modo para no declarar tickets, ni con aviso: no se vuelve a proponer. El local del piloto está en Madrid.
- **Lo que queda de la fila 1, la parte 3**: su [maqueta](docs/maquetas/lo-que-se-informa.html), en la rama `lo-que-se-informa`, **rehecha más corta con lo que dijo Richi el 2-ene y a la espera de su sí**. No hay código. Lo que dijo: el equipo acepta las condiciones al unirse, con la ubicación en esa frase, **sin papel ni preguntas**; un correo de bienvenida normal, con lo legal en pequeño; si cambian las condiciones, una línea en el Panel con «Ver» y «Vale»; y el cartel, solo porque la ley obliga, avisando al gerente y con la ley puesta.
- **Los correos de Estook, con el logo y no con «ESTOOK» escrito** (Richi, 2-ene): se cambia en `envolver`, de `servidor/aplicacion/correos.ts`, con un PNG en `apps/web/public/marca` (los programas de correo no pintan un SVG). Va en esta misma entrega.
- **Un fallo encontrado al hacerla, sin arreglar**: el papel del equipo y el contrato de datos dicen que se guardan «los metros, no el sitio», y `estook.fichaje` guarda también las coordenadas (`entro_latitud` y las demás, `fichar.ts`). Con esta entrega se dejan de guardar y se borran las que hay.
- **Lo que las condiciones prometen y la app no hace todavía**: descargarlo todo de una vez y borrar a los 60 días (fila 6). Tiene que existir antes del primer cliente que pague.
- **La cuota de Estook lleva siempre el 21 % de IVA**, y a una empresa de Canarias, Ceuta o Melilla no se le cobra (0276, 7). Se arregla en la fila 2, antes de cobrar allí a nadie.
- **Tapaya no deja repetir un CIF**: una empresa con dos locales solo podría cobrar con tarjeta en uno. Es lo primero que se pregunta en la reunión ([la lista](docs/lo-que-queda-para-el-final.md), apartado 3).
- **No se puede abrir otro local una vez acabado el alta**: `crear_local` solo se usa en ella. Es la fila 4.
- **Ajustes › Idioma guarda lo elegido y no cambia nada**: Richi quiere que siga a la vista hasta que funcione (0272). Es la fila 7.
- **Todo lo demás está construido y en producción, y casi nada probado con aparatos.** Qué hay que probar y en qué orden, en [las pruebas pendientes](docs/pruebas-pendientes.md), apartado 0. El servidor todavía acepta un efectivo sin PIN, por las cajas sin actualizar (0260, apartado 4).
- **La revisión con el plugin Claude Security**: hechos el servidor y la base. **A las apps no se pasa** (Richi, 25-dic): no se vuelve a preguntar.
- Un fallo de seguridad sin arreglar no se escribe aquí: va en `C:\Users\rixy-\estook-auditoria-privada`, y **lo que haya apuntado se lee al empezar**.

**Lo que hay que saber al tocar algo:**

- **El alta en Tapaya pide el local e internet a la vez** (0267), porque después no se puede añadir. IKATZ se dio de alta antes, solo para el local. **Al primer restaurante de verdad se le da de alta con la tarifa ya hablada** ([lo leído](docs/estook-tpv-android-y-el-cobro.md), 12.4).
- **Los envases de plástico de lo de llevar** se cobran aparte y salen en el ticket, por ley ([lo investigado](docs/legal/lo-investigado.md), J3). Con la 0265 ya se puede, en Carta online › Pedidos online › Envase; **en la venta rápida, todavía no**.
- **La ficha de Google de IKATZ está unida a un Burger King**: en IKATZ no se pulsa «Usar lo de Google», y sus reseñas serían las de otro.
- **La tienda de prueba de Uber**, «Estook Test Restaurant», conectada a IKATZ desde el 16-dic. Su contraseña está en el gestor de contraseñas de Richi.

---

## 1 · Dónde estamos

|             |                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **`main`**  | Todo fusionado hasta la **#397** (2-ene). Lo de cada entrega, en [la historia de los módulos](docs/historia-de-los-modulos.md)                               |
| **Base**    | Supabase, **218 de 218** migraciones (2-ene). Todas las tablas de `estook`, `plataforma` y `facturacion` con seguridad por filas                             |
| **API**     | Con todo lo de `main` (2-ene)                                                                                                                                |
| **Sitio**   | `estook.com` (la web), `/app/`, `/carta/<local>`, `/factura/<código>`, `/admin/` y `/tpv/` (Estook TPV), en GitHub Pages. Se publica solo al fusionar        |
| **La caja** | Para Windows, la 1.19.0 (31-dic), con las librerías al día                                                                                                   |
| **GitHub**  | Tres comprobaciones obligatorias; las de pantalla, en cuatro máquinas a la vez. Las fotos de `capturas.spec.ts` se suben solas (lección 265)                 |
| **Copias**  | Cada lunes, la base entera y los ficheros: cifrada, **ensayada entera** (0219) y 90 días en GitHub ([`copias-de-seguridad.md`](docs/copias-de-seguridad.md)) |

---

## 2 · Lo que es de Richi

**Ahora, por este orden:**

1. **Mirar [la maqueta](docs/maquetas/lo-que-se-informa.html) de la fila 1, parte 3**, ya más corta: decir que sí o qué cambia, y si el logo sale también en la cuenta.
2. **Probar la casilla y el aviso de Bilbao**, con [estos pasos](docs/pasos/pasos-de-lo-que-se-acepta.md) (la 147), que ya está puesto.
3. **Probar los Ajustes nuevos**, con [sus pasos](docs/pasos/pasos-de-los-ajustes-nuevos.md) (la 146). Ya están puestos.
4. **Probar las puertas de la ley**, con [los suyos](docs/pasos/pasos-de-las-puertas-de-la-ley.md) (la 148). Ya están puestas: la tienda de Pizzeriacazzo sigue cerrada hasta que se escriba el correo para los clientes y se digan los alérgenos de algún plato.

**Y nada más que corra prisa.** Lo que queda por hacer fuera del código, con sus fechas, está en **dos listas**, y en ningún otro sitio:

- **[La lista de pendientes](docs/lo-que-queda-para-el-final.md)**: la reunión con Tapaya (hacia el 8 de enero), lo que hace falta antes del primer cliente, lo que decide Richi, lo que espera a otros y lo pequeño.
- **[Las pruebas pendientes](docs/pruebas-pendientes.md)**: todo lo que hay que probar a mano, en su orden. Hasta la fila 13 es lo que hace falta antes de vender.

**IMPORTANTE, que no se olvide: el titular de Estook.** Richi se da de alta (autónomo o S.L.) **cuando llegue el primer cliente que pague, no antes** (3-dic): el código no depende de eso. **Cobrar con tarjeta no se ofrece a nadie** hasta acabar Estook Pay · 2 y el piloto (0161). **El Stripe de verdad, ya**, en cuanto la 111, B2, salga bien (25-dic): no se pregunta más.

---

## 3 · El siguiente paso

**La fila 1 del [camino](docs/MAPA-de-modulos.md), parte 3: lo que se informa**, con la ficha M35 del Plan delante. **Su maqueta espera el sí de Richi**, y después el código. Luego, la fila 2, que no lleva maqueta. Y hacia el 8 de enero, la reunión con Tapaya (fila 3): sus preguntas están en [la lista](docs/lo-que-queda-para-el-final.md), apartado 3.

**La auditoría** (Plan, E5) ya tiene sitio: es **la fila 8**, al acabar lo nuevo, porque así la pidió Richi el 1-ene. Van veintitrés entregas de código desde la última.

Las reseñas se construyen cuando Google conteste. Si Richi cuenta un fallo de sus pruebas, va antes que todo.

**Lo que decidió la IA por su cuenta** en estas entregas: la 0277, apartado 2; la 0276, apartado 4; la 0275, apartado 2; la 0274, apartado 5, y [las condiciones](docs/legal/las-condiciones.md), apartado 2. Todo lo anterior, entrega a entrega, en [`docs/lo-que-decidio-la-ia.md`](docs/lo-que-decidio-la-ia.md).
