# El logo en el ticket · tus pasos

> La [0280](../decisiones/0280-el-logo-en-el-ticket.md). **Con la migración 0220, con la API y con la caja 1.20.0.** Es la prueba 150.

## 1 · Ponerlo

1. **Fusiona el pull request** en GitHub, cuando esté en verde. Antes tiene que estar fusionado el de «Lo que se informa».
2. En PowerShell, en la carpeta del proyecto, uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

Tiene que salir la **0220** aplicada, y **220** en total.

3. **Despliega la API**: GitHub → **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**. Tiene que acabar en verde.
4. **Publica la caja, la última**: GitHub → **Actions** → **La caja para Windows** → **Run workflow**, en `main`, y escribe **publicar**. Tarda unos diez minutos.
5. En la caja de IKATZ, cuando salga en la campana, toca **«Actualizar ahora»**. Se cierra y se vuelve a abrir sola.

**Si falla la migración o la API**: no publiques la caja, y pégame lo que diga.

## 2 · Ponerlo en el ticket de IKATZ

1. En Estook, **Ajustes › Datos y marca › Logo en el ticket**.
   - **Si pone «Primero sube tu logo»**: ábrelo, pulsa **«Subir mi logo»**, súbelo y vuelve.
2. Sale un ticket de ejemplo con tu logo. Prueba los tres tamaños, «Arriba» y «Al final», y «58 mm».
3. **Si sale un aviso de que no sabemos si tu impresora imprime imágenes**: en la caja, **Impresoras y cajón**, quítala y vuelve a añadirla. Vuelve a entrar aquí.
4. Con la caja encendida, pulsa **«Probarlo»**. Sale un papel con el logo que dice que no es un ticket.
5. Pulsa **«Guardar»**. La fila dice el tamaño y el sitio.

## 3 · Un ticket de verdad

1. Espera un minuto y cobra algo en la caja. El QR va el primero, luego tu logo y luego tus datos. **Tiene que salir igual de rápido que siempre.**
2. Saca la cuenta de una mesa sin cobrar: va **sin** logo.
3. Quita el cable de internet, cobra otra cosa y mira que también sale. Vuelve a ponerlo.
4. Vuelve a **Logo en el ticket**, quita la marca y guarda. Al minuto, los tickets salen sin él.

**Si el logo sale con símbolos raros, cortado o muy claro**: hazle una foto al papel y dime la marca y el modelo de la impresora. Quita la marca mientras tanto: el ticket sigue saliendo bien.

## 4 · Dímelo

«La 150, bien», o qué ha fallado y en qué paso.
