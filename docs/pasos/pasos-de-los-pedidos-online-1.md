# Pasos de los pedidos online, parte 1

> **Para qué es esto:** que un cliente pida desde su móvil, para recoger o a su casa, y que el pedido entre en Estook TPV ([0265](../decisiones/0265-pedidos-online-parte-1.md)). Lleva **migración (la 0215)** y **la API**. **En este orden.** Hazlo en IKATZ, con la caja encendida y un móvil que no sea el de trabajar.

## 1 · Ponerlo

1. En GitHub, fusiona el pull request «Pedidos online, parte 1». Trae dentro el #383, que se cierra solo.
   - **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.
2. En PowerShell, en la carpeta del proyecto, uno cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir en el último:** la **0215** aplicada, y **215** en total.
- **Si falla:** no sigas. Hazle una foto y dímelo.

3. En GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**. Debe quedar en verde.
4. En la caja, cierra Estook TPV y ábrelo otra vez.

## 2 · Preparar la tienda, en Estook

1. Abre **Carta** → **Carta online** → **Pedidos online**.
   - **Debe salir:** «¿Con qué platos empiezas?».
2. Elige una de las opciones.
   - **Debe salir:** la lista de lo que vendes, con su precio. Lo que se vende al peso no sale.
3. Toca el precio de un plato y cámbialo.
   - **Debe salir:** el nuevo, solo online. En la sala sigue el de siempre.
4. Toca **Elegir platos** y quita la marca de uno en «Pedidos online». Vuelve.
   - **Debe salir:** ese plato ya no está en la lista.
5. En **Entrega**, enciende **A domicilio**, pon 2,50 € de envío y tus códigos postales.
6. En **Envase**, elige **Por pedido** y pon 0,50 €.

## 3 · Ponerla en tu web

1. Toca **Integrar en tu web**, y elige el color y la portada.
   - **Debe salir al lado:** cómo queda, mientras lo cambias.
2. Elige **Tu web** y mira el código. Es lo que se pega en la página del restaurante, o se manda a quien la lleva.
   - **Si no tienes una web a mano:** sáltalo. Está probado en una página de otra dirección.
3. Elige **Tu enlace** y ábrelo en el móvil.

## 4 · Un pedido para recoger

Con **la caja abierta** en Estook TPV.

1. En el móvil, elige dos platos, toca **Ver pedido**, pon tu nombre y tu teléfono y pide.
   - **Debe salir antes de pedir:** la cuenta entera, con el envase. Después, «Esperando a que el restaurante lo acepte».
2. En la caja, ve a **Para llevar**.
   - **Debe salir:** suena, y en «Nuevos» está tu pedido con «ONLINE», «Lo recoge», «Paga aquí» y el tiempo que queda para aceptarlo.
3. Toca **Aceptar**.
   - **Debe salir:** el pedido en «En curso» y en la cocina. En el móvil, su número y su hora, sin tocar nada.
4. Tócalo por el nombre.
   - **Debe salir:** por dónde entró, y el envase en su renglón.
5. Dalo por listo y cóbralo.
   - **Debe salir en el ticket:** los platos y el envase, con el mismo total que leíste en el móvil.

## 5 · Uno a domicilio

1. En el móvil, elige **A domicilio** y pon un código postal que no sea de los tuyos.
   - **Debe salir:** que ahí no llegáis.
2. Pon uno de los tuyos, la calle, y que pagas en efectivo con 50 €. Pide.
   - **Debe salir en la caja:** la dirección y «Efectivo en la puerta · con 50 €».
3. Toca **Rechazar** y di por qué.
   - **Debe salir en el móvil:** que no se ha podido, con el motivo, y que no se cobra nada.

## 6 · Parar un canal

1. En **Para llevar**, arriba, toca el botón con los logos, **Tus tiendas**.
2. Apaga **Uber Eats** (o Glovo, si lo tienes) y elige **30 min**.
   - **Debe salir:** «En pausa · se abre sola a las…», y el botón de arriba en rojo. A esa hora vuelve sola.
3. Enciéndelo otra vez. Apágalo y elige **Hasta que la abra yo**.
   - **Debe salir:** «En pausa hasta que la abras». Enciéndelo al acabar.
4. En **Tu tienda online**, apaga solo **A domicilio**.
   - **Debe salir en el móvil, al recargar:** que ahora no se reparte, y se puede pedir para recoger.
5. Toca **Pausar todas** y luego **Abrir todas**. Vuelve a encender **A domicilio**.

## 7 · Con la caja cerrada

1. Cierra la caja.
   - **Debe salir en Para llevar:** «Tu tienda online está cerrada» y **Abrir caja**. En el móvil, la carta se ve y no se puede pedir.
2. Ábrela con ese botón.
   - **Debe salir en el móvil:** abierta otra vez, en menos de un minuto.
   - **Si sigue cerrada:** mira en **Pedidos online › Entrega › Horario** si a esa hora está abierto.
