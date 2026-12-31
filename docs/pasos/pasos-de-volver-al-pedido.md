# Pasos de volver al pedido

> **Para qué es esto:** que tu cliente no pierda su pedido si se le cierra la página o se queda sin internet ([0268](../decisiones/0268-volver-al-pedido.md)). **Sin migración y sin desplegar la API**: se publica solo al fusionar.

## 1 · Ponerlo

1. En GitHub, fusiona «Volver al pedido: sin internet o con la página cerrada».
   - **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.
2. En **Actions**, espera a que **Publicar en GitHub Pages** acabe en verde. Son unos dos minutos.

## 2 · Cerrar la página

Con la caja abierta y la tienda online en marcha:

1. Con el móvil, entra en tu tienda y haz un pedido, para pagar al recogerlo.
   - **Debe salir:** «Esperando a que el restaurante lo acepte».
2. **Cierra esa pestaña** y entra otra vez en la tienda, por su enlace.
   - **Debe salir:** arriba, «Tu pedido en…», en qué va, y el botón «Ver cómo va».
3. Toca **Ver cómo va**.
   - **Debe salir:** el mismo pedido de antes.

## 3 · Quedarse sin internet

1. Con el pedido delante, pon el móvil en **modo avión**.
   - **Debe salir:** en unos segundos, «Sin conexión. Se pondrá al día sola cuando vuelva».
2. En la caja, **acepta** el pedido.
3. Quita el modo avión.
   - **Debe salir:** solo, sin tocar nada, el número del pedido y su hora.
4. En la caja, **entrégalo**, y entra otra vez en la tienda con el móvil.
   - **Debe salir:** la tienda normal, sin el aviso de arriba.

## 4 · Los idiomas

1. En Estook, en **Carta** → **Carta online** → **Qué se enseña** → **Cambiar**, enciende un idioma que no tuvieras.
   - **Debe salir:** debajo, «Traduciendo. Faltan…» con cuántos textos. Ese número baja solo, y al acabar desaparece.

**Si algo no sale**, mándame una foto de la pantalla y la hora.
