# Pasos de «Subir y bajar de plan, sin saldo»

> **Para qué es esto:** poner en marcha la [0229](../decisiones/0229-subir-hoy-y-bajar-al-acabar-lo-pagado.md). Lleva **una migración (0195) y la API**. Va después de la 114.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «Subir y bajar de plan, sin saldo a favor (0229)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.
- **La app y la web se publican solas** al fusionar.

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

- **Qué debe salir:** que se ha aplicado la **0195** y que está todo al día, con 195.
- **Si falla:** no se ha cambiado nada. Mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Bajar: entra cuando acaba lo pagado

**Necesitas** la cuenta de prueba de la [111](pasos-de-stripe-de-verdad.md), que paga Pro al año con la tarjeta de mentira. IKATZ no vale, porque no paga.

1. En **Ajustes → Suscripción**, toca **Cambiar de plan** → **Cada mes** → en Pro, **Cambiar**.
   - **Debe salir:** «Hoy no se cobra nada», el día que acaba tu año, y que ese día pagas **83,49 € al mes, IVA incluido**.
2. Toca **Sí, cambiar**.
   - **Debe salir:** un aviso con la fecha: «El … pasas a pagar al mes». El plan de arriba sigue siendo **Pro · anual**.
3. Toca **Quitar el cambio**.
   - **Debe salir:** el aviso desaparece y vuelve a poner «Se renueva el …».

## 5 · La baja quita lo que hubieras pedido

1. Pide otra vez pagar al mes, como en el paso 4.
2. Toca **Cancelar la suscripción**.
   - **Debe salir:** hasta qué día sigues, que lo pagado no se devuelve, y que el cambio que tenías pedido se queda sin efecto.
3. Toca **Sí, cancelar**, y después **Seguir con la suscripción**.
   - **Debe salir:** «Se renueva el …», y ningún cambio pedido.

## 6 · Subir: se cobra hoy

1. En otra cuenta de prueba que pague **al mes**, pide pasar **a cada año**.
   - **Debe salir:** cuánto se cobra **hoy**, con el IVA, y cuándo es el siguiente cobro.
2. Confirma, y abre **Tarjeta y facturas**.
   - **Debe salir:** una factura pagada con esa misma cifra.

## 7 · Los textos

En `estook.com/condiciones/`, lee «Planes, precio y pago» y «Cancelar». Y en Precios, la pregunta «¿Hay permanencia?». **Tienen que decir lo mismo que la app.** Si algo no te suena bien, dime cuál.

**Si algo no sale así:** una foto y la hora.
