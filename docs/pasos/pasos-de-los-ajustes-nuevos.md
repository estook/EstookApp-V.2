# Pasos de los Ajustes nuevos

> **Para qué es esto:** los Ajustes, ordenados y con lo que falta a la vista ([0272](../decisiones/0272-los-ajustes-nuevos.md)). Lleva **migración (la 0217)** y **la API**. **En este orden.**

## 1 · Ponerlo

1. En GitHub, fusiona el pull request [«Los Ajustes nuevos», el #392](https://github.com/estook/EstookApp-V.2/pull/392).
   - **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. Si alguna está en rojo, no fusiones y dime cuál.
2. En PowerShell, en la carpeta del proyecto, uno cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir en el último:** la **0217** aplicada, y **217** en total.
- **Si falla:** no sigas. Hazle una foto y dímelo.

3. En GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**. Debe quedar en verde.
4. Cierra Estook y ábrelo otra vez.

**Hasta que acabes el 3**, los Ajustes se abren y funcionan, pero todavía no dicen qué falta.

## 2 · La Puesta en marcha, en el ordenador

1. Entra en IKATZ con tu cuenta. Mira **Ajustes**, abajo a la izquierda.
   - **Debe salir:** un punto con un número, del color de tu marca, si te falta algo.
2. Toca **Ajustes**.
   - **Debe salir:** a la izquierda, las secciones en tres grupos (**Tú**, **IKATZ** y **Tu empresa**); a la derecha, **Puesta en marcha**, con lo que te toca, lo que está en marcha y lo que está listo.
3. Toca el primer paso que falte.
   - **Debe salir:** su hoja, encima. Al cerrarla, vuelves a la Puesta en marcha.
4. Si te sale la ficha de Google, el logo o la carta online, toca **Ahora no**.
   - **Debe salir:** el número baja en uno.

## 3 · En el móvil

1. Entra en Estook y toca **Ajustes**, en la barra de abajo.
   - **Debe salir la primera vez:** la Puesta en marcha. Las siguientes, la lista, con ella arriba.
2. Entra en dos o tres secciones y vuelve con la flecha.
   - **Debe salir:** vuelves a la lista, y nada se sale de la pantalla.

## 4 · Lo que pediste

1. **El idioma:** Ajustes → **Tu cuenta** → **Idioma**.
   - **Debe salir:** los cinco idiomas, y que de momento la app sigue en castellano.
2. **Estook TPV:** Ajustes → **Ventas y canales**.
   - **Debe salir:** arriba, **Estook TPV**, con la descarga para **Windows** y la de **Android**, que dice «Próximamente».
3. **Glovo:** en la misma sección, toca **Glovo**.
   - **Debe salir:** cómo conectarlo, igual que en la caja. **No hace falta que lo conectes.**
4. **El logo, a los empleados:** entra con la cuenta de un camarero → **Ajustes**.
   - **Debe salir:** solo **Tu cuenta**, **Pantalla** y **Avisos**. Ni el logo, ni el color, ni la Puesta en marcha.

## 5 · El buscador

1. En Ajustes, escribe **impresora**.
   - **Debe salir:** «Impresoras y cajón», y que está en Estook TPV.
2. Escribe **logo**.
   - **Debe salir:** «Logo y color», en Datos y marca.
3. Escribe algo que no exista, como **zapatos**.
   - **Debe salir:** que no hay nada con esa palabra.

## 6 · Que lo de siempre sigue igual

1. Cambia el teléfono del local en **Datos y marca**, guarda y vuelve a entrar.
   - **Debe salir:** el nuevo. Déjalo como estaba.
2. Mira **Plan y locales** y **Facturación**.
   - **Debe salir:** lo mismo que tenías antes: tu plan, y por dónde va el alta.

## Qué decirme

«La 146, bien», o en qué paso falla, con una foto. Y si echas de menos algún ajuste que antes veías, dime cuál.
