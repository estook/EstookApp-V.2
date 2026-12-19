# Pasos de «Nuestras fotos» y el botón «Bebidas»

> **Para qué es esto:** poner la foto de tus bebidas de marca de un toque, y elegir una foto de comida ya hecha si no quieres hacerla tú
> ([la decisión](../decisiones/0199-la-lista-del-19-dic.md), apartado 14). **Sin migración, sin desplegar la API y sin caja nueva.**

---

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«Nuestras fotos y el botón «Bebidas» (0199)»**.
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

Espera unos minutos a que se publique la página y recarga Estook una vez.

## 3 · Todas tus bebidas de una vez

- **Dónde:** en Estook, con IKATZ, **Carta** → **Bebidas**.
- **Qué debe salir:** encima de la lista, **«Tenemos la foto de … de tus bebidas»**. Si todas tienen ya foto, no sale nada, y está bien.
- **Qué hacer:** toca **«Verlas»**, desmarca la que no sea y toca **«Poner … fotos»**.
- **Qué debe salir después:** «… fotos puestas». El aviso desaparece, o se queda con las que desmarcaste.
- **Si alguna lleva el logo de otra marca:** dime qué bebida es y cómo se llama.

## 4 · Una bebida suelta

- **Qué hacer:** abre una bebida de marca sin foto, por ejemplo una **Coca-Cola Zero**, y toca **«Poner foto»**.
- **Qué debe salir:** su logo en grande y «Encontrada por su nombre». Debajo, las otras de Coca-Cola. Toca **«Usar esta foto»**.
- **Y una «Fanta» a secas:** te pregunta **«¿De qué marca es?»**, con las dos Fantas delante.

## 5 · Un plato con «Nuestras fotos»

- **Dónde:** **Carta** → **Comida** → un plato sin foto, por ejemplo una pizza o el chuletón. Toca **«Poner foto»**.
- **Qué debe salir:** **«Tu foto»** y **«Nuestras fotos»**, y debajo las que se parecen a tu plato.
- **Qué hacer:** elige una y toca **«Usar esta foto»**. En la ficha sale «Así la ve tu cliente».
- **En «Nuestras fotos»:** mira las secciones y busca «chuletón».
- **Si el plato ya tiene foto:** tócala, y sale **«Elegir de nuestras fotos»**.

## 6 · Cómo lo ve el cliente

- **Dónde:** abre tu carta en un móvil.
- **Qué debe salir:** las fotos nuevas en su plato y en su bebida.

## 7 · El botón «Bebidas» de la caja

- **Dónde:** en la caja, **Ajustes** → **Productos y precios**.
- **Qué debe salir:** arriba, **«Bebidas»** en azul y con una copa. Abre las bebidas, como antes.

## 8 · Apúntalo

En [las pruebas pendientes](../pruebas-pendientes.md), la **80**: «Hecha» si todo salió como aquí, o dime qué paso falló. Y mira lo que
decidió la IA (la 0199, apartado 14).
