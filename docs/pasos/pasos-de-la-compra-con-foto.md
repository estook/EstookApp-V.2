# Pasos de la compra con foto

> **Para qué es esto:** comprobar que una compra se registra con la foto o el PDF del albarán, sin elegir antes el proveedor, revisándola
> fila a fila, y que solo la registran el jefe de cocina y el gerente ([la decisión](../decisiones/0199-la-lista-del-19-dic.md), apartado 21).
> **Con migración (la 0176) y desplegando la API. Sin caja nueva.** Cada lectura gasta 3 créditos de Fogón.

---

## 1 · Fusionar

- **Dónde:** en GitHub, la PR **«Compras · 3 · 2 · La compra con foto (0199)»**.
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Migrar

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que se ha aplicado la **0176**.
- **Si falla:** copia el mensaje entero y pégamelo. No hace falta tocar nada más.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** al cabo de unos minutos, en verde.
- **Si falla:** mándame una foto de lo que sale en rojo.

## 4 · Las hojas

- **Dónde:** en IKATZ, entrando tú (como gerente), **Almacén** → **Compras** → **«Registrar compra»** → **«Con una foto o un PDF»**.
- **Qué hacer:** añade la foto de un albarán de verdad con **«Una foto»**. Después, con **«Otro PDF o fotos»**, añade un PDF. Quita una
  hoja con su **✕**.
- **Qué debe salir:** cada hoja en pequeño, con su número; abajo, cuántas hay. **Todavía no se ha leído nada**: no gasta hasta **«Enviar»**.
- **Si sale «Fogón no está disponible»:** dime qué pone debajo.

## 5 · De quién es

- **Qué hacer:** pulsa **«Enviar»** y espera a que lo lea.
- **Qué debe salir:** si el proveedor ya está en Estook, pasa solo a la revisión. Si se parece, pregunta **«¿Es …?»**. Si es nuevo, lo
  propone **ya relleno** con su nombre, NIF, teléfono y correo, y lo creas con **«Crearlo y seguir»**.
- **Si se equivoca de proveedor:** pulsa **«Es otro»** y dime cuál ha dicho y cuál era.

## 6 · La revisión, fila a fila

- **Qué debe salir:** una fila por producto. A la izquierda, lo que pone el papel; en medio, **«En Estook»**; a la derecha, cuánto llega y
  el precio sin IVA. **«Siguiente» está apagado** hasta que todas estén listas.
- **Qué hacer:**
  1. Pulsa **«Dar por buenas las … correctas»**.
  2. En una fila con **«Es correcto»**, mira que sea ese producto y púlsalo.
  3. En una vacía, abre **«En Estook»**, busca uno tuyo o pulsa **«Crear …»**: la ventana de siempre, con el nombre ya puesto.
  4. **Cambia a mano un precio** por otro que no cuadre.
- **Qué debe salir con el precio:** la cuenta en naranja («… no da los … que pone el papel»), con **«Usar …»** para dejarlo como el papel.
- **Mira también:** que ningún producto entre en algo que no sea (dime cuál, si pasa), y que **«Había … → …»** diga bien cuánto tendrás.

## 7 · Registrarla

- **Qué hacer:** **«Siguiente»**.
- **Qué debe salir:** **«¿Lo registro?»**, con cuántos entran, el total sin IVA y cuántos han subido. Con **«Cambiar»** puedes corregir si
  es albarán, factura o tique, el número y la fecha. Abajo: **«La foto del albarán se guarda 3 meses»**.
- **Pulsa «Registrar la compra»:** **«Compra registrada»**. En Productos ha entrado lo que pusiste.

## 8 · La foto, en la compra

- **Dónde:** **Compras** → **«Ver todo»** → la compra que acabas de registrar.
- **Qué debe salir:** **«La foto»**, con **«Ver la foto del albarán»** (o **«Hoja 1»**, **«Hoja 2»**…) y hasta cuándo se guarda. Al pulsarla,
  se abre la foto.

## 9 · El mismo papel otra vez

- **Qué hacer:** repite del 4 al 7 con el mismo albarán.
- **Qué debe salir:** **«Esta compra ya está registrada»**, y seguir lo decides tú.

## 10 · Un cocinero

- **Dónde:** entrando como un cocinero de IKATZ, en **Almacén** → **Compras**.
- **Qué debe salir:** **no le sale «Registrar compra» ni «Recibir»**, ni **«Devolver algo de esta compra»** en una compra. Sí puede rellenar
  un pedido al que le inviten.
- **Si le sale alguno:** mándame una foto.
