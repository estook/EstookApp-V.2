# Pasos de las cartas en catalán, gallego y euskera

> **Para qué es esto:** que tu cliente lea la carta del QR y la tienda online en su idioma ([0266](../decisiones/0266-las-cartas-en-catalan-gallego-y-euskera.md)). **Sin migración. Lleva la API.** Son diez minutos, en IKATZ, con Fogón encendido y un móvil.

## 1 · Ponerlo

1. En GitHub, fusiona el pull request «Las cartas, en catalán, gallego y euskera».
   - **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.
2. En GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
   - **Debe quedar en verde.** Si no, hazle una foto y dímelo: la app sigue funcionando como antes.

## 2 · Elegir los idiomas

1. En Estook, abre **Carta** → **Carta online**. En «Qué se enseña», toca **Cambiar**.
   - **Debe salir:** «Los idiomas de tu carta», con Catalán, Gallego, Euskera e Inglés.
   - **Si solo sale Inglés:** la API todavía no está desplegada. Repite el paso 2 de arriba y recarga.
2. Enciende **Catalán** y espera un minuto con la pantalla abierta.
3. Toca **Revisar la traducción**, debajo de Catalán.
   - **Debe salir:** «La carta en catalán», con tus platos a la izquierda y su traducción a la derecha.
   - **Si pone «Sin traducir»:** Fogón aún va por ahí. Cierra, espera otro minuto y vuelve a abrir.
4. Cambia el nombre de un plato y toca **Guardar**. Vuelve a abrirla.
   - **Debe salir:** el tuyo, con «Corregida». Fogón ya no lo toca.

## 3 · Verlo como tu cliente

1. Con el móvil, abre la carta de tu QR.
   - **Debe salir:** arriba, un botón con el idioma. Tócalo y elige **Català**.
   - **Debe salir:** todo en catalán: tus platos, «Al·lèrgens i dietes» y los botones.
2. Toca **Al·lèrgens i dietes** y marca uno. Los platos que lo llevan desaparecen.
3. Abre tu tienda online, cambia el idioma arriba y haz un pedido.
   - **Debe salir:** la página en ese idioma y, en la caja y en la cocina, el pedido **en castellano**.

Si una frase te suena mal, o te lo dice un cliente, mándame una foto: se cambia en un minuto.
