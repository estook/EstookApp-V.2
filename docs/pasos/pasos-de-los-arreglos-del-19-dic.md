# Pasos de «Los arreglos» (la lista del 19-dic, parte 2)

> **Para qué es esto:** la copa que avisa de que faltan bebidas, el calendario sin líneas cortadas, «Cobro con
> tarjeta» siempre en Ajustes, el horario de Uber que se sube solo, las bebidas cada una en su sitio y cambiar una
> copa entera ([la decisión](../decisiones/0199-la-lista-del-19-dic.md), apartado 13). **Sin migración** y sin caja
> nueva.

---

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«Los arreglos de Estook y del TPV (0199, parte 2)»**.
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

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe `desplegar`.
- **Qué debe salir:** el círculo verde.
- **Si sale en rojo:** cópiame lo que dice el paso que falla.

## 4 · La copa de «faltan bebidas»

- **Dónde:** en la caja de IKATZ, **Sala**. Recarga la página una vez.
- **Qué hacer:** pon en una mesa una caña y unas croquetas, y mándalo. Mira la mesa.
- **Qué debe salir:** una copa pequeña, abajo a la derecha. **Lo demás de la mesa, igual que siempre**: su color, su
  texto y sus minutos. Cuando la barra saca la caña, la copa se va sola.
- **En el móvil**, la misma copa en la misma esquina.
- **Si algo más de la mesa cambia:** mándame la captura.

## 5 · El horario en Uber, con «Guardar»

- **Antes:** entra en la tienda de prueba de Uber y mira cuántos platos tiene y sus fotos.
- **Dónde:** en la caja, **Ajustes** → **Integraciones** → **Uber Eats** → **«Horario en Uber»**.
- **Qué hacer:** cambia la hora de cierre de un día.
- **Qué debe salir:** «sin guardar» y el botón **«Guardar»**. Al tocarlo, en unos segundos: **«Guardado y en Uber»**.
- **En la tienda de Uber** (puede tardar unos minutos): cambia **solo** esa hora. Los platos, los precios y las fotos
  siguen igual.
- **Si sale «Guardado, pero no ha llegado a Uber»:** toca **«Reintentar»**. Si sigue, copia el aviso entero y pásamelo;
  tu horario está guardado.

## 6 · Las bebidas, en Bebidas

- **Dónde:** en la caja, **Ajustes** → **Productos y precios**.
- **Qué debe salir:** en **Secciones**, los tipos de bebida salen más apagados, con «en Bebidas». Se siguen moviendo de
  sitio arrastrando.
- **Qué hacer:** toca **Refrescos**. Se abre **Bebidas** por Refrescos. El lápiz de un tipo abre su color, su icono y
  quién lo prepara.

## 7 · El ron Brugal

- **Dónde:** **Bebidas** → **Copas y cócteles** → **Ron Brugal**.
- **Qué debe salir:** su precio, su dosis (la de la casa u otra) y los refrescos con los que se pide, todo en la misma
  hoja. «Se vende a peso» ya no sale.
- **Qué hacer:** quita un refresco, deja **«Solo esta»** y toca **«Guardar»**. Pide el ron en una mesa: ese refresco ya
  no sale. Pide otra copa: en ella sigue.

## 8 · La ficha del plato, sin el precio de Uber

- **Dónde:** en Estook, **Carta** → **Comida** → las croquetas.
- **Qué debe salir:** solo el precio de **Sala**, y debajo un enlace: **«El precio en Uber Eats, en Carta online»**, que
  te lleva a él. El precio que tenías en Uber sigue allí.

## 9 · Tres detalles de Estook

- **Calendario** → **Equipo**: un aviso de varios días sale como **una línea seguida** aunque otro día tenga avisos
  sueltos.
- **Ajustes**, recién entrado: **«Cobro con tarjeta»** sale desde el principio, sin tocar nada.
- **Panel**: «La cámara vale» lleva el icono del almacén, no el copo de nieve.

## 10 · Las dos maquetas

- **Dónde:** en la carpeta del proyecto, abre con doble clic `docs/maquetas/las-bebidas-de-marca.html`.
- **Qué mirar:** las cuatro escenas de arriba. **Esto todavía no está en la app**: se programa cuando digas que sí.

## 11 · Apúntalo

En [las pruebas pendientes](../pruebas-pendientes.md), la **79**: «Hecha» si todo salió como aquí, o dime qué paso
falló. Y mira lo que decidió la IA (la 0199, apartado 13).
