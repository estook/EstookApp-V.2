# Pasos de las librerías al día

> **Para qué es esto:** poner en producción las piezas de otros ya arregladas ([0258](../decisiones/0258-las-librerias-al-dia.md)). **No se ve nada nuevo**: lo que se prueba es que todo sigue igual. **No lleva migración**; lleva la API y una caja nueva, la 1.19.0. **En este orden.**

## 1 · Fusionar

- **Dónde:** en GitHub, la **#378**, «Las librerías, al día».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.

## 2 · Traerlo a tu ordenador

En PowerShell, en la carpeta del proyecto, uno cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd install
```

- **Qué debe salir en el último:** acaba en «Done». Hace falta esta vez porque cambian las piezas.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Que todo sigue igual

En IKATZ, cinco minutos:

1. Entra en la caja con tu PIN y abre una mesa.
2. Pide dos platos, mándalos y cóbrala con tarjeta.
   - **Debe salir:** su ticket, como siempre.
3. En **Estook** → **Almacén**, cambia la cantidad de un producto.
   - **Debe salir:** guardado.
4. En la tablet de la cocina, apunta una temperatura del APPCC.
   - **Debe salir:** apuntada. Es lo que más nos importa mirar.

- **Si algo no se guarda:** hazle una foto a lo que sale y dímelo. No hay que deshacer nada.

## 5 · Publicar la caja 1.19.0

Cuando lo de arriba esté bien, y fuera del servicio:

1. En GitHub, **Actions** → **La caja para Windows** → **Run workflow**, en `main`, y en el hueco escribe **publicar**.
   - **Qué debe salir:** en verde, en unos diez minutos.
2. En la caja de IKATZ, espera a que salga en la campana «Actualizar ahora», y tócalo.
   - **Debe salir:** se cierra y se vuelve a abrir sola.
3. Imprime un ticket y abre el cajón.
   - **Debe salir:** los dos, como siempre.
