# Pasos del lector de códigos

> **Para qué es esto:** comprobar en un iPhone de verdad que la cámara lee los códigos de barras a la primera
> ([la decisión](../decisiones/0199-la-lista-del-19-dic.md), apartado 17). **Sin migración, sin desplegar la API y sin caja nueva.**

---

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«Compras · 1 · El lector de códigos (0199)»**.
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

Espera unos minutos a que se publique la página. En el iPhone, cierra Estook del todo y ábrelo otra vez.

## 3 · Leer cinco productos con el iPhone

- **Qué necesitas:** cinco productos con código de barras: una lata, una botella, un brik, una bolsa y una caja.
- **Dónde:** en Estook, con IKATZ, **Almacén** → **Productos** → **«Escanear»**. Si pregunta por la cámara, **Permitir**.
- **Qué hacer:** pon el móvil **a un palmo** del código (unos 20 cm) y que quede dentro del recuadro. No hace falta arrimarlo.
- **Qué debe salir:** pita y abre el producto, o el alta si no lo tienes, en uno o dos segundos.
- **Si alguno no lo lee:** dime qué producto es, si el código es curvo, brillante o muy pequeño, y qué iPhone tienes. Una foto del código ayuda.

## 4 · La luz y la ayuda

- **La luz:** si tu móvil deja, dentro de la cámara sale **«Luz»**. Tócala: se enciende, y con otro toque se apaga. Si no sale, es que el
  iPhone no lo permite, y está bien.
- **La ayuda:** apunta a la pared 6 segundos. Debe salir «Acércalo o aléjalo un poco, sin sombra encima» y «¿No lo lee?».
- **Salir y volver:** con la cámara abierta, vete a otra app y vuelve. La cámara tiene que seguir, no quedarse en negro.

## 5 · Los otros dos sitios

- **Contar:** **Inventario** → un recuento → **«Escanear»**. Escanea dos productos seguidos.
- **Recibir:** **Compras** → un pedido → **recibirlo** → **«Escanear»**. Escanea uno del pedido.
- **Qué debe salir:** lo mismo de siempre, solo que lee mejor.

## 6 · En un Android

- **Qué hacer:** repite el paso 3 con dos productos. **Tiene que ir igual o mejor que antes.**

## 7 · Apúntalo

En [las pruebas pendientes](../pruebas-pendientes.md), la **82**: «Hecha» si todo salió como aquí, o dime qué paso falló.
