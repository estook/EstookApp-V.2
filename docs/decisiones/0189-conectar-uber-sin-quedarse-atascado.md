# 0189 · Conectar Uber sin quedarse atascado: otra cuenta siempre, y lo que dice Uber a la vista

**Fecha:** 16 de diciembre de 2026
**Estado:** hecha, en su PR (rama `uber-conectar-de-verdad`). **Sin migración**: la API y una hoja de
Ajustes.
**Sale de:** Richi, 16-dic, al conectar la tienda de prueba (la ronda, G1): entró en Uber, salió «Estook
Test Restaurant», y al pulsar **«Conectar esta tienda»** salió «Uber no lo deja hacer. Uber no deja conectar
este pedido: puede que ya no esté en Uber». Antes, con su cuenta personal, Uber dijo que esa cuenta no tenía
tienda y **se quedó con ella**: «Entrar con otra cuenta» volvía a la misma, y solo se arregló borrando las
cookies. «Los clientes no van a saber borrar las cookies: adelántate a eso».
**Cambia:** la [0183](0183-m29-1-2-uber-eats-los-pedidos.md) (cómo se conecta) y la
[0187](0187-cobrar-primero-entregar-sin-marcar-y-la-auditoria.md) («Entrar con otra cuenta»).

## 1. Lo que pasaba

1. **Uber recuerda la última cuenta del navegador.** Al pedir permiso, Uber entra solo con ella sin
   preguntar. Si es la que no lleva la tienda, «Entrar con otra cuenta» vuelve a entrar con la misma: un
   bucle del que solo se sale borrando las cookies de uber.com.
2. **El mensaje de conectar era el de un pedido.** Conectar usaba el traductor de los fallos de los
   pedidos: «este pedido: puede que ya no esté en Uber». Y se perdía lo que había contestado Uber (su
   código y su porqué), así que no se sabe por qué no dejó.
3. **La tienda de prueba ya venía integrada.** Uber contestó el 13-dic que «Estook Test Restaurant» está
   «integrated with provided Client ID». Su guía lo prevé: «During onboarding, Uber may pre-integrate a
   store». Si el alta (`POST …/pos_data`) dice que no, puede ser porque ya está hecha, o porque la cuenta
   con la que se entró no puede darla de alta. Sin su respuesta, no se sabe cuál.

## 2. Lo decidido

1. **Uber pide siempre la cuenta** (`prompt=login`): «always prompts the user to re-authenticate even if
   their browser session is already logged in to Uber» (referencia oficial «Get User Authorization»,
   leída el 16-dic; [lo investigado, F7](../legal/lo-investigado.md)). Nadie tiene que borrar nada:
   «Entrar con otra cuenta» abre de verdad la página de entrar.
2. **Si Uber no deja el alta, se le pregunta si Estook ya está integrado** (`GET …/pos_data` con el token de
   Estook, «Get Integration Details»). Si dice `integration_enabled: true`, la tienda ya funciona con
   Estook: queda conectada. Si no, el fallo se enseña.
3. **El fallo de conectar habla de la tienda y dice lo que contestó Uber**, con su código: por ejemplo,
   «Uber no deja conectar esta tienda (403 · unauthorized: «…»). Entra con la cuenta del dueño de la
   tienda en Uber Eats Manager». Y se apunta en el registro y en Sentry, para verlo sin pedir capturas.
4. **En la misma hoja, «Entrar con otra cuenta»** debajo de las tiendas cuando Uber no deja conectar, para
   probar con otra sin cerrar. «Conectar esta tienda» se puede volver a pulsar: el fallo no deja nada a
   medias.

## 3. Lo que decidió la IA

- **`prompt=login` siempre**, no solo en «Entrar con otra cuenta»: conectar se hace una vez y quien lo hace
  tiene que elegir la cuenta de la tienda, no la que estuviera abierta. Es lo que pide Uber para «Sign in
  with Uber» cuando la cuenta importa.
- **La tienda se da por conectada si Uber dice que Estook ya está integrado**, aunque el alta haya dicho que
  no. Lo que no se sabe sin probarlo: si Uber dejó a Estook como el que acepta los pedidos
  (`is_order_manager`). Lo dirá el pedido de prueba (la ronda, G2); si no los deja aceptar, se mira con su
  respuesta a la vista.
- **El texto de Uber va tal cual** (suele venir en inglés): es lo que hay que enseñar a su soporte.
- El botón nuevo, pequeño y de texto, sin maqueta nueva: lo pidió Richi y es la misma acción que ya había
  en la hoja cuando la cuenta no tiene tiendas.

## 4. Lo mirado (efecto rebote)

- Quién usa el traductor de los pedidos (`enCristiano`): aceptar, rechazar, «Listo», pausar y el tiempo
  siguen con él; solo conectar tiene el suyo.
- Quién crea `UberNoLoAcepta`: el mismo constructor; ahora guarda también el porqué de Uber.
- Los dos Uber de mentira (el de las pruebas de la base y el de las e2e) tienen la pregunta nueva.
- La caja para Windows abre la página de Uber en el navegador del ordenador: `prompt=login` vale igual.
- Lo que pasa si el alta falla: la tienda no se guarda y la conexión sigue (probado).
