# La auditoría del 26-dic · Las cuatro entregas del cobro al PIN

> Lo que pide el Plan (E5): una cada cuatro entregas de código. Desde el informe final (25-dic) van cuatro: Stripe cobra
> al momento (#342, [0223](../decisiones/0223-stripe-cobra-al-momento.md)), Preparado para crecer (#343,
> [0225](../decisiones/0225-preparado-para-crecer.md)), el datáfono y el móvil perdido (#344,
> [0226](../decisiones/0226-el-datafono-al-cerrar-y-el-movil-perdido.md)) y el PIN de quien lleva un local
> ([0228](../decisiones/0228-quien-tiene-pin-entra-con-su-pin.md)).

## Qué se miró

**De seguridad**, los siete puntos: los negocios, separados · los roles y los permisos · cada operación, con su puerta ·
los límites de cada plan · la entrada y las sesiones · los datos de las personas · y el area manager, solo en lo suyo.

**De calidad**: las pruebas de dentro enteras, las de pantalla en ordenador y en móvil, y las regresiones.

## Cómo

- **El código**, leído entero, línea a línea: lo del servidor y lo de la base de las cuatro.
- **La base**: las cuatro migraciones nuevas (0191 a 0194): sus tablas, sus políticas y sus funciones con privilegio.
- **Las operaciones nuevas**: `cuanto_se_cobra`, `mi_saldo_a_favor`, `cerrar_en_sus_aparatos` y las que cambian para
  entrar con PIN, llamando a la API a pelo.
- **Las pruebas que atacan** toda la API desde otro negocio, con un aparato del TPV y entre dos locales de una cadena.

## Qué salió, de más grave a menos

1. **Quien es gerente en un sitio no podía entrar con el PIN que Estook le había dado** (lo vio Richi el 26-dic). Es un
   fallo de entrada: dejaba a una persona fuera. **Arreglado** en la 0228. Pruebas en `entrar-con-pin.prueba.ts`, vistas
   fallar con el código de antes (17 de 29).
2. **En una cadena, mandar más no era ser su jefe.** Poner un sueldo y cerrar Estook en los aparatos de alguien miraban
   quién tiene más rango, no si esa persona trabaja en un local de los tuyos. No se veía ningún dato de más, y en la pantalla
   no salía nadie de otro local. **Arreglado** en el servidor (`exigirQueSeaDeLosTuyos`), con su prueba, vista fallar sin el
   arreglo: `el-area-manager-solo-lo-suyo.prueba.ts`. Después se lanzaron contra una persona de otro local todas las
   operaciones que llevan una persona, y las demás ya lo negaban.
3. **Al salir de la cuenta, «Entrar con Google» podía desaparecer** hasta recargar. Una respuesta que llegaba tarde vaciaba
   por segunda vez lo que la pantalla de entrar acababa de pedir. **Arreglado** en `cliente-api`, con su prueba.
4. **Fogón se movía bajo el dedo** y perdía el toque, si el fichaje llegaba en ese instante. **Arreglado** en la 0228.
   Prueba en `pantalla.spec.ts`, vista fallar sin el arreglo.
5. **El segundo factor con PIN no tenía prueba.** Funcionaba, pero ahora que los gerentes entran con PIN importa más.
   **Prueba nueva**: con el segundo factor puesto, el PIN no se lo salta.
6. **El area manager no tenía prueba en lo nuevo.** Las cifras de cada día estaban bien: ve las de los locales de su zona.
   **Prueba nueva**, en el mismo fichero que el 2.

**Sin hallazgos** en lo demás:

- **Los enlaces de las fotos** (0191): nadie lee la tabla, y la base no admite el de un papel (nóminas, contratos, facturas).
- **Las cifras de cada día** (0192): las ve quien ve las ventas de ese local. Lo que cambia un día se apunta antes de contarlo,
  así que un cobro que llega a la vez no se pierde.
- **Los permisos de una vez** (0193): `locales_donde_ve` y `locales_donde_edita` preguntan lo mismo que antes, local a local.
- **Lo devuelto con tarjeta** (0194): solo se apunta con la caja abierta, y ningún cierre de antes cambia.
- **Lo que se cobra al cambiar de plan**: la pantalla y el cobro salen de la misma función, y si el banco dice que no, no
  cambia nada.

## Qué queda

- **El saldo a favor** (`mi_saldo_a_favor` y lo que se enseña al bajar de plan) sale en la entrega siguiente, que cambia cómo se
  sube y se baja ([0227](../decisiones/0227-sin-saldo-la-contrasena-y-el-si-a-las-maquetas.md)).
- **Lo que solo se ve con un aparato** está en [las pruebas pendientes](../pruebas-pendientes.md): de la 109 a la 114.
- La siguiente, al acabar el plan de gestión: permisos, planes y dinero, de la entrega 2 a la 5.
