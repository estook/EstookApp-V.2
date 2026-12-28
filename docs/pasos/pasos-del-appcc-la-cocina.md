# Pasos del APPCC, la cocina

> **Para qué es esto:** poner en marcha la [0238](../decisiones/0238-el-appcc-la-cocina.md): enfriar, el aceite, las etiquetas, los alérgenos y la tablet. Lleva **una migración (0201), la API y la caja para Windows 1.18.0**. Antes tiene que estar [el día a día](pasos-del-appcc-el-dia-a-dia.md) (la 0200).

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «APPCC, la cocina (0238)».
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

- **Qué debe salir:** que se ha aplicado la **0201** y que está todo al día, con 201.
- **Si falla:** no se ha cambiado nada. Mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Publicar la caja 1.18.0

Solo hace falta para la impresora de pegatinas. Lo demás va sin ella.

- **Dónde:** en GitHub, **Actions** → **La caja para Windows** → **Run workflow**, en `main`, y en el hueco escribe **publicar**.
- **Qué debe salir:** en verde.

## 5 · Enfriar algo, en IKATZ y con el móvil

1. En **Servicio** → **APPCC**, toca **+** → **Enfriar**, escribe «Fondo» y **Empezar a contar**.
   - **Debe salir:** el Fondo en Hoy, con las dos horas bajando.
2. Tócalo y pon **40**.
   - **Debe salir:** «Todavía no», y lo que le queda.
3. Borra, pon **8** y toca **Guardar y etiquetar**.
   - **Debe salir:** la etiqueta, preguntando cuánto dura.
4. Elige **3 días** y guarda.
   - **Debe salir:** la etiqueta en grande, para copiarla.

## 6 · El aceite

1. **+** → **Cambiar el plan** y pon una freidora, si no la tenía.
2. **+** → **Aceite** → **Medido con tira** y pon **27**.
   - **Debe salir:** que hay que cambiarlo. Al darle a **Cambiado**, se cierra solo.

## 7 · Los alérgenos

1. Abre la vista **Alérgenos**.
   - **Debe salir:** los platos de tu carta con lo que lleva cada uno. **Si a un plato le falta un alérgeno, es que falta en su ficha.**
2. Toca **Revisar** y ve uno a uno.
   - **Debe salir:** «al día», con tu nombre y la hora.
3. Toca **Cartel** y **Hoja en PDF**.
   - **Debe salir:** los dos listos para imprimir.

## 8 · La tablet

1. En una tablet (vale un ordenador en una ventana aparte), entra con tu cuenta y ve a **APPCC** → **Apuntar** → **Tablet de cocina** → **Usar esta tablet**.
   - **Debe salir:** el día en tres columnas. Tu cuenta se cierra en ella.
2. Toca **Limpieza**, tu cara y un **Hecho**.
   - **Debe salir:** en tu móvil, esa zona hecha con tu nombre.
3. Si tienes la pantalla de cocina de Estook TPV, mira que arriba salga **APPCC**.
4. **Para quitarla:** en tu móvil, **+** → **Tablet de cocina** → **Quitar**.

## 9 · La impresora de pegatinas, si tienes una

**No la he podido probar con ninguna de verdad.** Vale una Brother QL o una TSC. No compres una solo para esto.

1. En la caja: **Ajustes** → **Impresoras y cajón** → **Añadir**, elígela y pon el tamaño del rollo.
2. **Imprimir una de prueba.**
   - **Debe salir:** una pegatina entera y centrada. Si sale cortada, el tamaño es otro. **Hazle una foto y mándamela, salga como salga.**

## Qué decirme

«La 122, bien», o en qué paso falla y qué sale.
