# Pasos de la caja 1.10.0: impresoras de todas las marcas y el cajón con su PIN (0179)

> **Para qué es esto:** poner en producción lo de la
> [0179](../decisiones/0179-la-caja-1-10-0-impresoras-de-todas-las-marcas.md) y probarlo con una
> impresora de verdad. Trae la migración 0159, la API, la caja para Windows 1.10.0 y Estook TPV.
> **En este orden**: la migración y la API antes que la caja.

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR **«La caja 1.10.0: impresoras de todas las marcas, el cajón con su PIN
  y el aviso de versión nueva (0179)»**.
- **Qué debe salir antes:** las comprobaciones obligatorias en verde (`Calidad`,
  `Construccion y presupuestos` y `Migraciones reversibles`).
- Pulsa **Merge pull request** → **Confirm merge**.

## 2 · Traer `main` a tu ordenador

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

## 3 · Migrar la base (la 0159)

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que aplica la **0159** (`las_impresoras_de_todas_las_marcas`), y nada en rojo.
  Las impresoras que ya tienes siguen igual: se quedan «por la red», en ESC/POS.

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, rama `main`, y en la
  casilla escribe **desplegar**.
- **Qué debe salir:** el **círculo verde**. Sin este paso, abrir el cajón con el PIN da un error.

## 5 · Publicar la caja para Windows 1.10.0

- **Dónde:** en GitHub, **Actions** → **La caja para Windows** → **Run workflow**, rama `main`, y en la
  casilla escribe **publicar**. Tarda unos 10 minutos.
- **Qué debe salir:** en **Releases**, «v1.10.0» marcada como **Latest**, con el `.exe`, su
  `.blockmap` y `latest.yml`.
- **En la caja que ya tienes instalada:** al rato sale en la campana **«Versión nueva de la caja ·
  1.10.0»** con **«Actualizar ahora»**. Tócalo: se cierra y se vuelve a abrir ya puesta. Si queda algo
  por imprimir o por subir, te dice qué y se pone al cerrar la caja.

## 6 · El botón del cajón

- **Dónde:** arriba, al lado de **«Caja abierta»**, el botón con el dibujo del cajón. Solo sale con la
  caja abierta y un cajón en ese aparato.
- Tócalo: elige **Cambio**, **Meter** o **Sacar**; si es meter o sacar, cuánto y para qué. Pulsa el
  botón naranja y **teclea tu PIN**.
- **Qué debe salir:** se abre el cajón, y «A nombre de (tú), a las (hora)». En **«Cómo va»** y en el
  cierre sale lo metido o sacado.
- **Con otro PIN:** si quien teclea no puede abrir el cajón, pide el PIN de un encargado.

## 7 · Añadir la Epson del local del amigo

- **Dónde:** en la caja, **Ajustes** → **Impresoras y cajón** → **Añadir**.
- **Qué debe salir:** busca a la vez por la red, por USB y por Bluetooth, y sale la Epson con su modelo
  y «por la red» (o «por USB»). Pulsa su **Añadir**.
- **La prueba:** sale un papel con dos líneas. Si **se leen bien las dos** (el €, la ñ y las tildes),
  pulsa ese botón. Si solo se lee la 2, **«Solo la línea 2»**. Si no sale nada, **«No ha salido
  nada»**: prueba sola otra forma de hablarle.
- **El nombre y qué imprime:** por ejemplo «Caja», con «Cuenta y ticket». Si el cable del cajón va a
  esta impresora, deja **«Tiene un cajón enchufado» en Sí** y pulsa **Seguir**.
- **El cajón:** ciérralo, pulsa **Abrir** y contesta **«¿Se ha abierto?»**. Si el cajón tiene sensor,
  la caja lo aprende sola.
- **Qué debe salir al final:** «Caja, lista», y en la lista la impresora con «por la red» y el
  **cajón** con su botón **Abrir** (y «Abierto» o «Cerrado» si tiene sensor).

## 8 · Que se vuelva a encontrar sola

- **Con una impresora de red:** apágala, cámbiale la dirección (o reinicia el router si la reparte él) y
  vuelve a encenderla. Cobra o pulsa **Prueba**.
- **Qué debe salir:** imprime igual, y en **Impresoras y cajón** pone «(nombre) cambió de dirección
  hoy a las (hora): la caja la reconoció y siguió imprimiendo».
- **Con una USB:** cámbiala de agujero USB y pulsa **Prueba**: imprime igual.

## 9 · El cajón abierto

- **Con un cajón que tenga sensor:** ábrelo y déjalo abierto. El botón de arriba se pone naranja,
  «Abierto · 0:12», y **al minuto** sale una franja: «El cajón lleva 1 min abierto · lo abrió (tú)».
- Ciérralo: el botón vuelve a ser el de siempre.

**Si algo falla:** dime en qué paso y qué sale (y la marca y el modelo de la impresora). No hace falta
deshacer nada.
