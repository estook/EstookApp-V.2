# Pasos de «Los avisos de las plataformas, al momento» (la 0183, apartado 6)

> **Para qué es esto:** poner en producción el arreglo de lo que viste el 18-dic con el pedido de la tienda de
> prueba de Uber, y comprobarlo. **No trae migración** y **no trae caja nueva**: solo cambia la API.
>
> **Qué cambia:**
>
> 1. **El pedido nuevo de Uber Eats o de Glovo avisa al momento**, estés donde estés en Estook TPV: suena y
>    sale, sin recargar ni entrar en Para llevar. Lo mismo el pedido que cancela el cliente.
> 2. **«Sale de cocina» se le dice a Uber (y a Glovo) al momento**, no casi un minuto después. La cocina sigue
>    sin esperar a Uber.
> 3. **Lo que no cambia:** al pulsar «Pedido recogido», el pedido **se acaba en Estook**, pero en la página de
>    Uber no: eso lo cierra el repartidor de Uber, y Uber no deja que el restaurante lo cierre. Con la tienda de
>    prueba no hay repartidor de verdad, así que en Uber se queda en «Preparing your order…». Se le pregunta a
>    Uber (paso 6).

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«Los avisos de las plataformas, al momento (0183)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde (`Calidad`,
  `Construccion y presupuestos` y `Migraciones reversibles`).
- **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traer `main` a tu ordenador

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

**No hace falta migrar**: esta PR no trae migración.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe `desplegar`.
- **Qué debe salir:** el círculo en verde a los pocos minutos.
- **Si falla:** copia el mensaje entero y pásamelo.

## 4 · El pedido nuevo avisa al momento

1. Abre **Estook TPV** en la caja y **quédate en la sala** (no entres en Para llevar).
2. Haz un pedido de prueba en la tienda de Uber, como el del 18-dic.
3. **Qué debe salir:** **en unos segundos**, sin tocar nada, suena la campanada del pedido y sale el aviso.
   Tienes tiempo de sobra para aceptarlo antes de los 90 segundos de Uber.
4. **Si no suena hasta pasado casi un minuto:** dime cuántos segundos tardó y si la caja tenía internet.

## 5 · «Sale de cocina» llega a Uber

1. Acepta el pedido y, en la pantalla de cocina, sácalo entero (tacha los platos o «Todo fuera»).
2. **Qué debe salir:** en Para llevar pasa a **Listos** al momento. Uber lo sabe a la vez: si en su página del
   pedido se ve algún cambio, apúntalo (la guía de Uber no dice qué enseña al cliente).
3. **Si en Estook no pasa a Listos:** dime qué ves.

## 6 · Preguntar a Uber cómo se acaba un pedido de prueba

En el caso que tienes abierto con Uber, pregunta (en inglés, si te ayuda):

> «In our test store (Estook Test Restaurant), after we accept an order and mark it ready, the order stays in
> "Preparing your order" on the customer side, because there is no real courier. How do test orders finish:
> do they complete or cancel by themselves, or is there a way to simulate the courier pickup and delivery?»

- **Qué hacer con la respuesta:** pásamela tal cual y lo apunto en la 0183.
