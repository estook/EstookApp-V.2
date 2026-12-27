# Pasos del APPCC, el día a día

> **Para qué es esto:** poner en marcha la [0237](../decisiones/0237-el-appcc-el-dia-a-dia.md), los controles de la cocina de cada día. Lleva **una migración (0200) y la API**.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «APPCC, el día a día (0237)».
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

- **Qué debe salir:** que se ha aplicado la **0200** y que está todo al día, con 200.
- **Si falla:** no se ha cambiado nada. Mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto. Hasta que estén la migración y la API, el APPCC no sale y lo demás va igual.

## 4 · Prepararlo, en IKATZ y con el móvil

1. En Estook, **Servicio** → **APPCC**.
   - **Debe salir:** «Prepara el control de tu cocina».
2. Toca **Revisar y empezar** y sigue los cinco pasos.
   - **Debe salir:** qué se hace en el local, las neveras, la limpieza, Sencillo o Completo, y quién se encarga. Ya viene propuesto: solo hay que mirarlo.
3. Toca **Aprobar y empezar**.
   - **Debe salir:** «Toca abrir la cocina».

## 5 · Abrir la cocina

1. Toca **Empezar** y, si todo está bien, **Todo bien** dos veces. **Cuenta los segundos.**
   - **Debe salir:** «Cocina abierta», con tu nombre y la hora.

## 6 · Algo va mal

1. Toca **+** (en el ordenador, **Apuntar**) y elige **Una temperatura**.
2. Elige una nevera, pon **9**, di qué ha pasado y qué haces con la comida.
   - **Debe salir:** arriba, la nevera «sin confirmar» y a qué hora se vuelve a medir.
3. Toca **Medir ahora** y pon **3**.
   - **Debe salir:** en verde, con lo que ha durado. Con un 9 otra vez, seguiría abierta.

## 7 · Un pedido

1. En **Almacén** → **Compras**, registra una compra con carne o pescado.
   - **Debe salir:** en «Compra registrada», la «Revisión del género» con **Revisar ahora**, **Más tarde** y **No revisar**.
2. Toca **Más tarde** y vuelve al APPCC.
   - **Debe salir:** en «Pedidos de hoy», con su botón **Revisar**.
3. Registra otra compra solo con bebidas.
   - **Debe salir:** «Compra registrada», sin preguntar nada.

## 8 · Lo que ve un trabajador

1. Entra con un camarero que no tenga nada asignado.
   - **Debe salir:** Servicio sin APPCC.
2. Con tu cuenta, **+** → **Cambiar el plan**, y en el último paso dale **Abrir** a ese camarero.
   - **Debe salir:** al volver a entrar él, solo eso.

## 9 · Sin internet

1. Con el móvil en modo avión, marca una zona de limpieza como hecha.
   - **Debe salir:** hecha, y «Por subir».
2. Quita el modo avión.
   - **Debe salir:** en unos segundos, «Por subir» desaparece.

## 10 · Cerrar, y el historial

1. En el APPCC, **Cerrar el día**. Si dejas algo sin hacer, lo dice.
   - **Debe salir:** el día cerrado, con tu nombre.
2. Abre **Historial** y toca el día de hoy.
   - **Debe salir:** todo lo que has apuntado, con su hora.

## Qué decirme

«La 121, bien», o en qué paso falla y qué sale. Y **cuántos segundos tardaste en el paso 5**: hasta ahora es un cálculo.
