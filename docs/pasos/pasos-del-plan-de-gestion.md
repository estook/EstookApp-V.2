# Pasos de «El plan de gestión, encendido»

> **Para qué es esto:** poner en marcha la [0232](../decisiones/0232-gestion-por-fuera-y-encendido.md). Lleva **una migración (0198) y la API**. Va después de la 117. **Desde aquí, cualquiera puede contratar Gestión.**

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «El plan de gestión, por fuera, y encendido (0232)». **Después** de «El plan de gestión, por dentro (0231)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.
- **Qué pasa al fusionar:** la web y la app se publican solas. Hasta el paso 3, Gestión sale como «Próximamente»: es lo que tiene que pasar.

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

- **Qué debe salir:** que se ha aplicado la **0198** y que está todo al día, con 198.
- **Si falla:** no se ha cambiado nada. Mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto. **En ese momento se enciende Gestión.**

## 4 · La web

1. Abre `estook.com/precios` y recarga.
   - **Debe salir:** en el carrusel, Gestión a 14,99 € con «Empezar con Gestión», y su columna en la tabla.
2. Mírala también en el móvil.

## 5 · Una cuenta nueva de Gestión

Con un correo que no hayas usado, y con Stripe en modo prueba. La tarjeta es la de mentira: `4242 4242 4242 4242`, una fecha futura y tres números cualquiera.

1. Pulsa **Empezar con Gestión** y crea la cuenta. No pongas el NIF.
   - **Debe salir:** la página de Stripe, con 14,99 € más IVA: **18,14 €**.
2. Paga y vuelve.
   - **Debe salir:** el Panel, con «Para empezar» y sus cuatro pasos.
3. Haz la foto de un albarán, con el móvil.
   - **Debe salir:** sus productos y precios, para revisarlos.
4. Vuelve al Panel y pon el total de ayer.
   - **Debe salir:** cuánto se fue en género y en personal, y el paso marcado.
5. Entra en **Cuentas**.
   - **Debe salir:** ese día, con lo vendido sin IVA y tu nombre.
6. Mira el menú.
   - **No debe salir:** Servicio ni Negocio.

## 6 · Pasar a Pro, y volver

1. **Ajustes › Plan y locales › Ver qué cambia con Pro.**
   - **Debe salir:** lo que se cobra hoy, y las casillas del NIF, el nombre y la dirección. Sin ellas no deja seguir.
2. Escríbelas y confirma.
   - **Debe salir:** Pro, con Servicio y Negocio en el menú, y todo lo que habías puesto.
3. Vuelve a Plan y locales, **Cambiar de plan**, y pide **Gestión**.
   - **Debe salir:** el día en que entra, que hoy no se cobra nada, y el aviso de que Estook TPV sigue ese día hasta que acabe el servicio.
4. Quítalo.
   - **Debe salir:** que sigues en Pro, como antes.

## 7 · Que IKATZ sigue igual

1. Abre una mesa, cóbrala y cierra la caja.
   - **Debe salir:** como siempre.
2. En el horario, mira los días fuertes.
   - **Debe salir:** los de siempre.

**Si algo de esto no sale**, mándame una foto y dime en qué paso.
