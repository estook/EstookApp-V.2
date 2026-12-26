# Pasos de «El Centro de control»

> **Para qué es esto:** poner en marcha la [0230](../decisiones/0230-el-centro-de-control.md). Lleva **una migración (0196) y la API**. Va después de la 115.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «El Centro de control (0230)». **Después** de «Subir y bajar de plan, sin saldo a favor (0229)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.
- **La app se publica sola** al fusionar. Hasta que despliegues la API, quien lleve varios restaurantes verá «No hemos podido leer tus restaurantes» y podrá entrar en cada uno. Por eso, los tres pasos seguidos.

## 2 · Traerla y poner la migración

En PowerShell, en la carpeta del proyecto, uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que se ha aplicado la **0196** y que está todo al día, con 196.
- **Si falla:** no se ha cambiado nada. Mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Con un solo restaurante no cambia nada

1. Entra en Estook con la cuenta de un camarero que trabaje en un solo restaurante.
   - **Debe salir:** su Panel, como siempre. Ni menú nuevo, ni botón de volver.

## 5 · Con dos o más

**Necesitas** una cuenta que lleve al menos dos restaurantes. Si no tienes, crea el segundo en la cuenta de prueba de la [111](pasos-de-stripe-de-verdad.md): se cobra con la tarjeta de mentira.

1. Entra en Estook.
   - **Debe salir:** el **Centro de control**, con los dos cara a cara: lo vendido hoy, las mesas, el género y el personal.
   - Si acabas de crear el segundo, pondrá que todavía no hay con qué comparar. Es correcto.
2. Toca **Entrar** en uno.
   - **Debe salir:** su Panel, y **arriba a la izquierda** el botón **‹ Centro de control**. En el móvil, **‹ Centro**.
3. Pasa por Almacén, Calendario y Ajustes.
   - **Debe salir:** el botón, siempre en el mismo sitio.
4. Tócalo.
   - **Debe salir:** otra vez el Centro de control.
5. Toca **Avisos** y después **Chat**.
   - **Debe salir:** cada aviso y cada conversación debajo de su restaurante. Al abrir un chat, arriba pone de qué restaurante es.

## 6 · En el móvil

1. Toca **Centro de control**, arriba.
   - **Debe salir:** «¿A dónde vas?», con la lista de tus restaurantes.
2. Pon el móvil en modo avión y mira el Resumen.
   - **Debe salir:** que no hay conexión, y lo último que se supo, con su hora.

## 7 · Quien no ve dinero

1. Con el PIN de un camarero o un cocinero que esté en dos restaurantes, entra en Estook.
   - **Debe salir:** «Hola» y su nombre, dónde trabaja hoy y su próximo turno en el otro. **Ni un euro.**

## Qué decirme

«La 116, bien», o en qué paso falla y qué sale.
