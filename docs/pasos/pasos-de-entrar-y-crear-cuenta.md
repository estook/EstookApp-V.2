# Pasos de Entrar y Crear cuenta con el aspecto de la web (0175)

> **Para qué es esto:** poner en producción las pantallas nuevas de Entrar y Crear cuenta
> ([0175](../decisiones/0175-entrar-y-crear-cuenta-con-el-aspecto-de-la-web.md)) y mirarlas. **No hay
> migración ni API que desplegar**: al fusionar, GitHub publica la app sola en unos minutos.

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR «Entrar y Crear cuenta, con el aspecto de la web (0175)».
- **Qué debe salir antes:** las comprobaciones obligatorias en verde. Si lo único en rojo eran las
  fotos de la pantalla de entrar, GitHub las rehace solo y vuelve a probar: espera a que salga verde.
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

## 3 · Mirarla en el ordenador

1. Abre **`estook.com/app/`** en una ventana de incógnito (así no estás dentro).
   **Debe salir:** a la izquierda, el panel negro con «En directo», tarjetas que suben despacio
   («Mesa 3 · cobrada», «Ane ha fichado»…) y «Tu restaurante, en marcha.»; a la derecha, «Entra en
   Estook», el botón blanco de Google, tu correo, tu contraseña y el botón naranja «Entrar».
2. Pulsa el **ojo** de la contraseña. **Debe salir:** la contraseña a la vista; otra vez, escondida.
3. Arriba a la derecha, pulsa **«Crear cuenta»**. **Debe salir:** «Crea tu cuenta», con tres rayas
   arriba (la primera naranja) y a la izquierda «Monta tu negocio en minutos.».
4. Pulsa **«Entrar»**, arriba a la derecha. **Debe salir:** otra vez «Entra en Estook».
5. Entra con tu cuenta de siempre. **Debe salir:** tu Panel, como siempre.

## 4 · Mirarla en el móvil

1. Abre **`estook.com/app/`** en incógnito.
   **Debe salir:** el panel con las tarjetas arriba y el formulario debajo, sin nada cortado a lo
   ancho.
2. Toca **«Crear cuenta»** y baja hasta el final. **Debe salir:** «¿Tienes un código de vendedor?»
   al final; al tocarlo, se abre la casilla.

**Si algo no sale como dice aquí**, haz una captura y pásamela.
