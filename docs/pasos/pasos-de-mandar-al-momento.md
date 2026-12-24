# Pasos de «Mandar a cocina» y «Marchar», al momento

> **Para qué es esto:** poner en marcha la [0215](../decisiones/0215-mandar-y-marchar-al-momento.md). **Sin migración y sin caja nueva.** Mejor fuera del servicio.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «Mandar a cocina y marchar, al momento (0215)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traerla al ordenador

En el terminal, uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

- **Qué debe salir:** que ha bajado los cambios. **No hay nada que migrar.**

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**.
- **Qué debe salir:** en verde, en un minuto. Después, cierra y abre el TPV en cada aparato.

## 4 · Probarlo en IKATZ, con un móvil, la caja y la cocina

1. **Mandar.** Abre una mesa, pide dos platos y toca **Mandar**. Puedes seguir al momento; la mesa pone «Enviando» y enseguida sus pases. En cocina sale **una vez**.
2. **Dos toques.** Repítelo tocando **Mandar** dos veces seguidas. En cocina, una vez.
3. **Marchar.** Toca **Marchar** y, sin esperar, abre otra mesa. En cocina sale «¡MARCHA…!» una vez.
4. **Cerrar a medias.** Toca **Mandar** y cierra la app al momento. Ábrela: el plato llega a cocina.
5. **Sin internet.** Quita el wifi y los datos del móvil y toca **Mandar**. Dice que está guardado. Vuelve a ponerlos: llega a cocina una vez.
6. **Dos camareros.** En la misma mesa, desde dos aparatos, pedid cada uno un plato y tocad **Mandar** a la vez. Cada plato sale una vez.

**Si algo no sale así:** una foto de la pantalla, el número de la mesa y la hora.
