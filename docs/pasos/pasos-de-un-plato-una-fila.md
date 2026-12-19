# Pasos de «Un plato, una fila» (la 0198)

> **Para qué es esto:** que cada plato salga **una sola vez** en el Panel y en Ventas, sumando lo del local y lo de Uber
> ([la decisión](../decisiones/0198-un-plato-una-fila.md)). **Sin migración**: solo cambia la API. Arregla también lo
> que ya se vendió.

---

## 1 · Fusionar, después de la otra

- **Dónde:** en GitHub. Primero la PR **«Reimprimir, y los cafés y las copas al final (0185, 1 · 4)»** y después
  **«Un plato, una fila (0198)»**.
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

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe `desplegar`. Con una vez, al
  final, vale para todo lo fusionado.
- **Qué debe salir:** el círculo verde.
- **Si sale en rojo:** cópiame lo que dice el paso que falla.

## 4 · El chuletón, una vez

- **Dónde:** en Estook, el **Panel** de IKATZ, «Lo que más sale».
- **Qué debe salir:** «Chuleton a la brasa» **una vez**, con su foto y las unidades de los dos sitios juntas: las 22 y las
  18 eran **40**, si siguen siendo de esta semana.
- **Si sigue saliendo dos veces:** mándame la captura y dime cómo se llama el plato, letra por letra, en la Carta y en el
  pedido de Uber.

## 5 · Nada contado dos veces

- **Dónde:** **Servicio › Información**, en «Semana».
- **Qué debe salir:** cada plato una vez, ninguno que se llame «Pedido de Uber Eats», y **las ventas del total, iguales
  que antes**.

## 6 · Con un pedido nuevo

- **Qué hacer:** mira cuánto chuletón hay en el **Almacén**, haz un pedido de prueba en Uber con uno y acéptalo.
- **Qué debe salir:** una unidad más en la misma fila, y el almacén baja **una vez**, lo de un chuletón.

## 7 · Borrar un plato vendido

- **Qué hacer:** en la **Carta**, abre un plato que se haya vendido y toca **Borrar el plato**.
- **Qué debe salir:** «Este plato ya se ha vendido y no se puede borrar», y que lo archives. No se borra nada.

## 8 · Apúntalo

En [las pruebas pendientes](../pruebas-pendientes.md), la **77**: «Hecha» si todo salió como aquí, o dime qué paso
falló. Y mira lo que decidió la IA (la 0198, apartado 4).
