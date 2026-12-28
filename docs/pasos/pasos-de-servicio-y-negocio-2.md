# Pasos de Servicio y Negocio, entrega 2

> **Para qué es esto:** poner en marcha la [0242](../decisiones/0242-el-resumen-el-dinero-y-los-platos.md): Negocio con su Resumen, el Dinero con los gastos fijos, y los Platos. Lleva **una migración (0204) y la API**.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «Servicio y Negocio, entrega 2 (0242)».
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

- **Qué debe salir:** que se ha aplicado la **0204** y que está todo al día, con 204.
- **Si falla:** no se ha cambiado nada. Mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · El Resumen, en IKATZ

1. Abre **Negocio**.
   - **Debe salir:** el **Resumen** del mes, con lo que te queda arriba y, al lado, a dónde va cada euro. Debajo, lo que necesita atención, los objetivos, las ventas de cada día y ocho cuadros.
2. Cambia de **Mes** a **Día**, a **Semana** y a **Año**, y usa las flechas.
   - **Debe salir:** todo cambia a la vez, y arriba dice con qué se compara.
3. Toca **Sumando**, en las ventas día a día.
   - **Debe salir:** cómo se van juntando este mes y el anterior.
4. Toca **Descargar en PDF**.
   - **Debe salir:** las mismas cifras, con el logo del restaurante.

## 5 · El Dinero

1. En **Negocio** → **Dinero** → **Lo que queda**, toca **Género**.
   - **Debe salir:** por dentro, en qué familias se va, y cuánto subió o bajó.
2. Toca **Poner los gastos fijos**, elige **Alquiler** y **Luz**, escribe lo que pagas al mes y **Guardar**. Pueden ser cifras inventadas: IKATZ es de prueba.
   - **Debe salir:** la línea **Gastos fijos** con su parte, y lo que queda baja justo eso.
3. En **Ventas**, mira las horas fuertes y por dónde entra.
   - **Debe salir:** más oscuro, donde más se vende.
4. En **Cobros**, busca una mesa o un importe.
   - **Debe salir:** solo esos cobros. Aquí las cifras van **con IVA**.

## 6 · Los Platos

1. En **Negocio** → **Platos**, toca un plato del cuadro o de la lista.
   - **Debe salir:** al lado, cuántos se han vendido, lo que deja cada uno y en qué se va su género. Si se lleva demasiado, dice a cuánto habría que ponerlo.

## Si algo no sale

Dime en qué paso estás y mándame una foto de la pantalla.
