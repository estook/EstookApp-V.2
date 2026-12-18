# Pasos de «Reimprimir, y los cafés y las copas al final» (la 1 · 4 de la 0185)

> **Para qué es esto:** poner en producción la última parte de [El IVA de cada plato](../decisiones/0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md)
> (apartado 12) y probarla en IKATZ. **Sin migración**: cambian la API y Estook TPV. No hay caja nueva.
>
> **Qué cambia:** en la cuenta de la mesa, los cafés, las copas y los licores van siempre los últimos, en **«Cafés y
> copas»**. Y en **Para llevar**, cada pedido tiene una impresora para volver a sacar su comanda y su ticket.

---

## 1 · Fusionar, después de la otra

- **«La carta avisa al TPV (0197)»** ya está fusionada (#297): falta migrarla ([sus pasos](pasos-de-la-carta-avisa-al-tpv.md), el 2).
- **Dónde:** en GitHub, la PR **«Reimprimir, y los cafés y las copas al final (0185, 1 · 4)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traer `main`

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe `desplegar`. Si fusionas
  las dos PR seguidas, basta con desplegar una vez, al final.
- **Qué debe salir:** el círculo verde.
- **Si sale en rojo:** cópiame lo que dice el paso que falla.

## 4 · Los cafés y las copas, los últimos

- **Qué hacer:** en la caja de IKATZ, recarga una vez y abre una mesa. Pide **una caña**, **un café** y, después, algo
  **de postre**. Manda.
- **Qué debe salir:** la caña en **Bebidas**; el postre en su sitio; y el café en **«Cafés y copas»**, en un recuadro
  tostado, **el último de todos**. En la barra, el café sale al mandar, sin esperar al postre.
- **Si el café sale en «Bebidas»:** dime en qué sección de la Carta está.

## 5 · Lo decides tú, en la Carta

- **Dónde:** en Estook › **Carta** › **Bebidas**, el «⋯» › **Tipos de bebida**. Cambia un tipo de «al final» a **«con la
  comida»**.
- **Qué debe salir:** en la caja, esa bebida pasa a **Bebidas** al momento. Déjalo como estaba.

## 6 · Reimprimir un pedido

- **Qué hacer:** en **Para llevar**, haz un pedido del local y mándalo a cocina. En su tarjeta de **En curso**, toca la
  **impresora**, a la izquierda de «Pedido listo».
- **Qué debe salir:** la comanda otra vez, marcada como **copia**, y un aviso que dice lo que ha salido.
- **Si no hay impresora** o la cocina va solo con pantalla, lo dice y no pasa nada más.

## 7 · Con el ticket (toca dinero)

- **Qué hacer:** haz una **venta rápida «Para llevar»** y cóbrala. En su tarjeta, toca la **impresora**.
- **Qué debe salir:** la comanda y **la copia del ticket**, con el mismo número. En **Tickets** no hay ninguno nuevo.
- **Si saliera un ticket nuevo:** no sigas y dímelo.

## 8 · Apúntalo

En [las pruebas pendientes](../pruebas-pendientes.md), la **76**: «Hecha» si todo salió como aquí, o dime qué paso
falló. Y mira lo que decidió la IA (la 0185, apartado 12, del 28 al 32).
