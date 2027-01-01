# ESTADO DEL PROYECTO

Última actualización: 1 de enero de 2027 · **En producción, todo hasta la #391: 216 migraciones y la API** (mirado el 1-ene). La caja para Windows, en la 1.19.0.

> **Solo el presente**: qué está a medias, qué espera de Richi y lo siguiente. **Nunca afirma algo que no sea cierto en ese momento**, no pasa de 150 líneas ni ninguna de texto de 700 caracteres (lo vigila una prueba). Las reglas y dónde leer cada cosa, en [`CLAUDE.md`](CLAUDE.md); **lo que queda y en qué orden, en [el camino](docs/MAPA-de-modulos.md)**; qué existe en la app, en [lo que hay en la app](docs/lo-que-hay-en-la-app.md). Lo que decía antes, entero, en [la historia](docs/historia/LEEME.md): el último, [hasta el 1-ene](docs/historia/ESTADO-hasta-el-1-ene-2027.md). Se escribe **en el mismo pull request que el trabajo**.

---

## 0 · El relevo

**Lo que está a medias**, para la cuenta que entre (las reglas de entrar y salir, en `CLAUDE.md`):

- **El camino, rehecho en dos partes** (1-ene, [0274](docs/decisiones/0274-las-condiciones-y-el-camino-nuevo.md), pedido por Richi): **primero lo nuevo** (filas 1 a 9: la ley, los datos una sola vez, Tapaya, los locales y planes, el alta de verdad, tu cuenta y tus datos, los idiomas, su auditoría y probarlo) **y después lo que ya teníamos**, empezando por Android. Sustituye al orden de los seis bloques de la [0270](docs/decisiones/0270-la-pausa-del-1-ene.md), que guarda su encargo entero.
- **Las condiciones, el contrato de datos y la casilla del alta** (1-ene, 0274; fila 1, parte 1): en la #393, que sale de la rama de la #392 y **se fusiona después de ella**. Sin migración; lleva la API y la web. Falta que Richi lea los textos y pruebe la casilla, con [sus pasos](docs/pasos/pasos-de-lo-que-se-acepta.md) (la 147).
- **Los Ajustes nuevos, construidos** (1-ene, [0272](docs/decisiones/0272-los-ajustes-nuevos.md)): en la #392, en verde y sin fusionar. Llevan **la migración 0217 y la API**. Falta que los fusione y los pruebe, con [sus pasos](docs/pasos/pasos-de-los-ajustes-nuevos.md) (la 146).
- **Las puertas de la ley, construidas** (1-ene, [0275](docs/decisiones/0275-las-puertas-de-la-ley.md); fila 1, parte 2): en la #394, que sale de la rama de la #393 y **se fusiona la tercera**. Llevan **la migración 0218 y la API**. Al ponerla, la tienda de Pizzeriacazzo se cierra sola hasta que se escriba el correo para los clientes y se digan los alérgenos. Falta que Richi las pruebe, con [sus pasos](docs/pasos/pasos-de-las-puertas-de-la-ley.md) (la 148).
- **Lo que queda de la fila 1, la parte 3**: el papel del equipo antes de mirar la ubicación, el correo con lo aceptado y volver a aceptar cuando cambian las condiciones. **Lleva maqueta**, y Richi todavía no la ha visto.
- **Lo que las condiciones prometen y la app no hace todavía**: descargarlo todo de una vez y borrar a los 60 días (fila 6). Tiene que existir antes del primer cliente que pague.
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
| **`main`**  | Todo fusionado hasta la **#391** (1-ene). Lo de cada entrega, en [la historia de los módulos](docs/historia-de-los-modulos.md)                               |
| **Base**    | Supabase, **216 de 216** migraciones (31-dic). Todas las tablas de `estook`, `plataforma` y `facturacion` con seguridad por filas                            |
| **API**     | Con todo lo de `main` (1-ene)                                                                                                                                |
| **Sitio**   | `estook.com` (la web), `/app/`, `/carta/<local>`, `/factura/<código>`, `/admin/` y `/tpv/` (Estook TPV), en GitHub Pages. Se publica solo al fusionar        |
| **La caja** | Para Windows, la 1.19.0 (31-dic), con las librerías al día                                                                                                   |
| **GitHub**  | Tres comprobaciones obligatorias; las de pantalla, en cuatro máquinas a la vez. Las fotos de `capturas.spec.ts` se suben solas (lección 265)                 |
| **Copias**  | Cada lunes, la base entera y los ficheros: cifrada, **ensayada entera** (0219) y 90 días en GitHub ([`copias-de-seguridad.md`](docs/copias-de-seguridad.md)) |

---

## 2 · Lo que es de Richi

**Ahora, por este orden:**

1. **Fusionar la #392** (los Ajustes nuevos), poner la 0217, desplegar la API y probarlos, con [sus pasos](docs/pasos/pasos-de-los-ajustes-nuevos.md) (la 146).
2. **Fusionar la #393** (las condiciones), desplegar la API otra vez y probar la casilla, con [los suyos](docs/pasos/pasos-de-lo-que-se-acepta.md) (la 147).
3. **Fusionar la #394** (las puertas de la ley), poner la 0218, desplegar la API y probarlas, con [los suyos](docs/pasos/pasos-de-las-puertas-de-la-ley.md) (la 148).
4. **Leer los tres textos** y decir qué cambiaría. Las cinco cosas que ha puesto la IA y decide él, en [las condiciones](docs/legal/las-condiciones.md), apartado 2.
5. **Decir si el camino nuevo le cuadra** ([el camino](docs/MAPA-de-modulos.md)). Mientras no diga otra cosa, se sigue por la fila 1, parte 3.

**Y nada más que corra prisa.** Lo que queda por hacer fuera del código, con sus fechas, está en **dos listas**, y en ningún otro sitio:

- **[La lista de pendientes](docs/lo-que-queda-para-el-final.md)**: la reunión con Tapaya (hacia el 8 de enero), lo que hace falta antes del primer cliente, lo que decide Richi, lo que espera a otros y lo pequeño.
- **[Las pruebas pendientes](docs/pruebas-pendientes.md)**: todo lo que hay que probar a mano, en su orden. Hasta la fila 13 es lo que hace falta antes de vender.

**IMPORTANTE, que no se olvide: el titular de Estook.** Richi se da de alta (autónomo o S.L.) **cuando llegue el primer cliente que pague, no antes** (3-dic): el código no depende de eso. **Cobrar con tarjeta no se ofrece a nadie** hasta acabar Estook Pay · 2 y el piloto (0161). **El Stripe de verdad, ya**, en cuanto la 111, B2, salga bien (25-dic): no se pregunta más.

---

## 3 · El siguiente paso

**La fila 1 del [camino](docs/MAPA-de-modulos.md), parte 3: lo que se informa**. Primero su maqueta (el papel del equipo antes de mirar la ubicación al fichar, y volver a aceptar las condiciones cuando cambian), con la ficha M35 del Plan delante. Después, la fila 2, que no lleva maqueta. La propuesta y la maqueta de los locales y planes (fila 4) se pueden ir dibujando a la vez.

**La auditoría** (Plan, E5) ya tiene sitio: es **la fila 8**, al acabar lo nuevo, porque así la pidió Richi el 1-ene. Van veintiuna entregas de código desde la última.

Las reseñas se construyen cuando Google conteste. Si Richi cuenta un fallo de sus pruebas, va antes que todo.

**Lo que decidió la IA por su cuenta** en estas entregas: la 0275, apartado 2; la 0274, apartado 5, y [las condiciones](docs/legal/las-condiciones.md), apartado 2. Todo lo anterior, entrega a entrega, en [`docs/lo-que-decidio-la-ia.md`](docs/lo-que-decidio-la-ia.md).
