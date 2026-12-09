# Pasos de la web nueva (0174)

> **Para qué es esto:** poner en `estook.com` la web nueva, la de la maqueta aprobada
> ([0174](../decisiones/0174-la-web-nueva.md)), y mirarla. **No hay migración ni API que desplegar**:
> al fusionar, GitHub la publica sola en unos minutos.

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR «La web nueva de estook.com, la maqueta aprobada tal cual (0174)».
- **Qué debe salir antes:** las comprobaciones obligatorias en verde (`Calidad`,
  `Construccion y presupuestos` y `Migraciones reversibles`).
- Pulsa **Merge pull request** → **Confirm merge**.
- **Qué debe salir después:** en la pestaña **Actions**, «Publicar» en verde (tarda unos minutos).

## 2 · Traer `main` a tu ordenador

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

## 3 · Mirarla en el móvil

1. Abre **`estook.com`** en el móvil, mejor en una pestaña de incógnito.
   **Debe salir:** la pantalla **negra del todo**, con «Desliza para encender».
2. Desliza hacia abajo. **Debe salir:** el fuego que se enciende, el logo y «Todo tu restaurante, en una
   sola app.». Al terminar, la portada se queda quieta.
3. Desliza hacia arriba. **Debe salir:** la portada, **no el fuego otra vez**.
4. Toca **«Ver la intro otra vez»**, bajo los botones. **Debe salir:** la intro desde el principio.
5. Baja hasta el final. **Debe salir:** «Estook las junta en una», la flor de seis partes, la mesa 3 con su
   ticket saliendo de la impresora, los aparatos, la suite con Fogón, los precios y las preguntas, sin
   tener que deslizar tanto como en la maqueta de antes.

## 4 · Mirarla en el ordenador

1. Abre **`estook.com`** y repite lo de arriba con la rueda del ratón.
2. En el menú, entra en **Precios**, **Descargas** y **Contacto**. **Debe salir:** cada página con su
   aspecto, y Descargas con todo «Próximamente».
3. En el pie, **Privacidad** y **Condiciones**. **Debe salir:** el texto legal con el aspecto nuevo y
   tus datos de titular.
4. Arriba, **Crear cuenta** y **Entrar**. **Debe salir:** las pantallas de la app de siempre (su aspecto
   nuevo llega en la entrega siguiente).
5. En **Contacto**, rellena el formulario y pulsa enviar. **Debe salir:** tu programa de correo con el
   mensaje listo para `info@estook.com`. No hace falta que lo envíes.

## 5 · Si algo no sale

Dime en qué paso, en qué aparato y qué ves en su lugar (una captura ayuda mucho).
