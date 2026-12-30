# 0258 · Las librerías, al día

**30 de diciembre de 2026.** Lo pidió Richi: «actualiza las librerías, que queden perfectas, es importante». **Sin migración.** Lleva la API y una caja nueva, la **1.19.0**. No cambia nada de lo que se ve.

## 1 · Qué cambia

GitHub avisaba de 81 fallos conocidos en las piezas de otros que usa Estook. Ahora, `pnpm audit` contesta «No known vulnerabilities found».

| Pieza                                         | Para qué se usa                                  | Antes            | Ahora                                          |
| --------------------------------------------- | ------------------------------------------------ | ---------------- | ---------------------------------------------- |
| **`zod`**                                     | Comprobar todo lo que le llega a la API          | 3                | **4**                                          |
| **`electron`** y su actualizador              | La caja para Windows                             | 44.7.0 y 6.8.10  | 44.13.3 y 6.8.12                               |
| **`node-forge`**                              | El certificado con el que habla la caja          | 1.4.5            | 1.7.0                                          |
| **`vite`**                                    | Construir las pantallas                          | 6                | 6.4.6                                          |
| **`vitest`**                                  | Pasar las pruebas                                | 2                | **4**                                          |
| **`electron-builder`**                        | Hacer el instalador de la caja                   | 26.17.0          | 26.18.1                                        |
| **Las piezas de esas piezas** (`tar` y otras) | Solo en este ordenador y en GitHub, no en Estook | Las que trajeran | Fijadas en `pnpm.overrides`, en `package.json` |

Lo que llega a los locales es `zod`, con la API, y `electron`, con la caja.

## 2 · Cómo se ha visto que nada cambia

`zod` 4 es otra versión de la pieza que decide si un dato entra o no: un cambio callado ahí es un botón que deja de funcionar. Se le han hecho **las mismas preguntas a la de antes y a la nueva**, con las 746 órdenes y consultas de la API, y se han comparado las respuestas una a una. Salieron tres diferencias, las tres arregladas:

1. **La tablet del APPCC habría dejado de funcionar.** Dos órdenes llevan dentro un dato que puede faltar; la de antes lo dejaba pasar sin decirlo y la nueva lo exige. Ahora está escrito que puede faltar.
2. **Los identificadores.** La nueva es más estricta con su forma. Se usa la regla que equivale a la de siempre (`z.guid`), para no rechazar ninguno que ya esté en la base.
3. **Las formas que van a retirar**, cambiadas ya por las nuevas (el correo, la fecha y la hora). El correo se sigue mirando **después** de quitarle los espacios, como antes.

**Y una diferencia que se queda**: una hora sin segundos («19:00» en vez de «19:00:00») ya no entra. Mirado de dónde sale cada hora que recibe la API: todas las pantallas y la caja la mandan con segundos.

Lo vigila `servidor/aplicacion/las-entradas-con-zod.prueba.ts`.

## 3 · Lo que decidió la IA

1. **`react`, `vite` y `typescript` no cambian de versión mayor**: las que hay no tienen avisos, y cada salto toca todas las pantallas.
2. **La caja sube a la 1.19.0** aunque no traiga nada que se vea: la 1.18.0 ya está publicada, y sin versión nueva los locales no reciben el Electron arreglado. En la campana dice «Más segura por dentro. Todo sigue igual».

## 4 · El efecto rebote, mirado

- **Las cajas de antes siguen funcionando con la API nueva**: lo que mandan entra igual.
- **Lo que un aparato subió sin internet** pasa por las mismas comprobaciones, con el mismo resultado.
- **Los tipos**: `vitest` 2 traía de rebote los tipos de Node, y cuatro paquetes vivían de eso sin decirlo. Ahora lo dicen (`types` en su `tsconfig.json`).
