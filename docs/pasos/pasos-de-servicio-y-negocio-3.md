# Pasos de Servicio y Negocio, entrega 3

> **Para qué es esto:** poner en marcha la [0243](../decisiones/0243-la-gestoria.md): lo del trimestre, preparado para la gestoría. Lleva **una migración (0205) y la API**. **Va después de la entrega 2.**

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «Servicio y Negocio, entrega 3 (0243)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.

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

- **Qué debe salir:** que se ha aplicado la **0205** y que está todo al día, con 205.
- **Si falla:** no se ha cambiado nada. Mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Descargar el trimestre, en IKATZ

1. Abre **Negocio** → **Dinero** → **Gestoría**.
   - **Debe salir:** el trimestre de ahora, cuatro cosas encendidas y los seis formatos, con **Excel** elegido.
2. Toca **Descargar** y abre el fichero.
   - **Debe salir:** un Excel con una hoja por cosa. Su nombre empieza por **prueba-**, porque los tickets de IKATZ son de prueba.
3. Apaga **Horas del equipo**, elige **PDF** y descárgalo.
   - **Debe salir:** lo mismo en papel, sin las horas.
4. Con la flecha, ve al trimestre anterior.
   - **Debe salir:** lo de julio a septiembre; donde no hay nada, lo dice.

## 5 · Enviarlo

1. Toca **Enviar a mi gestoría** y escribe **un correo tuyo**, no el de una gestoría de verdad: es una prueba.
   - **Debe salir:** «Enviado a…», y el correo con el fichero en un minuto o dos.

## 6 · Lo que ve una gestoría (si quieres probarlo)

1. En **Equipo** → **Personas**, invita a otro correo tuyo con el puesto **Gestoría** y entra con él.
   - **Debe salir:** el trimestre y **Tickets y facturas**, y nada más: ni el menú ni las otras apps.

## 7 · Una gestoría de verdad, cuando puedas

Los ficheros de A3, Sage, Contasol y Holded están hechos con el manual de cada uno, pero **nadie los ha importado todavía en el programa**. Hace falta que una gestoría importe un trimestre de prueba y diga si entra bien.

## Si algo no sale

Dime en qué paso estás y mándame una foto de la pantalla.
