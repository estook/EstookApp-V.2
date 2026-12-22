# Pasos de Equipo

> **Para qué es esto:** comprobar que las incidencias están dentro de Fichajes, que unas vacaciones aprobadas se pueden cambiar o anular, que se sube una nómina a
> quien sea y que sale el resumen de horas del mes ([la decisión](../decisiones/0204-equipo-fichajes-vacaciones-y-nominas.md)). **Con migración (la 0180) y desplegando la API.**

---

## 1 · Fusionar

- **Antes:** la [#319](https://github.com/estook/EstookApp-V.2/pull/319) y la [#320](https://github.com/estook/EstookApp-V.2/pull/320) tienen que estar fusionadas, en ese orden.
- **Dónde:** en GitHub, la PR **«Equipo: incidencias en Fichajes, vacaciones, nóminas y horas del mes (0204)»** ([#321](https://github.com/estook/EstookApp-V.2/pull/321)).
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde. **Merge pull request** → **Confirm merge**.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Migrar

En PowerShell, en la carpeta de Estook, de uno en uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** la `0180` aplicada, y **180 migraciones**.
- **Si falla:** no sigas y mándame lo que sale. No se queda a medias.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** al cabo de unos minutos, en verde.
- **Si falla:** mándame una foto.

## 4 · Fichajes e Incidencias

- **Dónde:** en Estook, **Equipo** → **Fichajes**.
- **Qué debe salir:** el cuadro rojo con las incidencias sin resolver (o en verde, «Ninguna incidencia sin resolver»), tres cifras y tu equipo.
- **Pulsa el cuadro:** la lista por días. Prueba **Faltas**, **Retrasos** y **Fichajes**, y justifica una.
- **Con la flecha** se vuelve a Fichajes. En Equipo ya no hay pestaña de Incidencias.

## 5 · Las horas del mes

- **Dónde:** en Fichajes, abajo, **Las horas del mes** → **Ver las de noviembre**.
- **Qué debe salir:** una barra por persona; en naranja, lo que pasa de su contrato.
- **Toca a una persona:** sale su papel. **Descargar** te da el PDF. **Las de todos, en PDF**, uno detrás de otro.
- **Comprueba uno a mano:** suma sus fichajes de una semana y mira que coincide.
- **Si alguien sale «sin contrato puesto»:** pulsa **Ponerlo** y escribe sus horas a la semana en su ficha.

## 6 · Subir una nómina

- **Dónde:** **Equipo** → **Nóminas** → **Subir una nómina**. Usa un PDF de prueba.
- **Qué hacer:** elige a alguien, el mes y el PDF, y guarda. Después **Subir otra** → **La mía**.
- **Qué debe salir:** las dos en **Ya la tienen**. A esa persona le llega el aviso y la ve en **Mi ficha**.
- **En los tres puntos (⋯):** prueba **Es de otra persona** y **Quitarla**. Al acabar, quita las de prueba.

## 7 · Las vacaciones

Hacen falta dos usuarios: el tuyo y uno de tu equipo, en otro móvil.

1. **El empleado** pide una semana: **Calendario** → **Personal** → **Pedir vacaciones**.
2. **Tú:** **Calendario** → **Propuestas**. Sale en **Abiertas**. Pulsa **Otras fechas** y propón otra semana.
3. **Mira «En negociación»** (en el móvil, «Negociando»): sale lo que pidió, lo que propusiste y «Esperando a…».
4. **El empleado** pulsa **Aceptar** en la tarjeta azul de Personal.
5. **Tú:** en **Cerradas**, pulsa **Cambiar** → **Cambiar las fechas**, sin marcar «Ya lo hemos hablado». Él recibe la propuesta y puede decir **Seguir con las mías**.
6. **Tú:** otra vez **Cambiar** → **Anularlas**, marcando «Ya lo hemos hablado».

- **Qué debe salir al final:** pasan a **Anteriores** como «Anuladas», el empleado recupera los días y en **Turnos** ya no sale de vacaciones.
- **Si algo no cuadra:** dime en qué paso y mándame una foto.
