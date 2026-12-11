# 0182 · `CLAUDE.md` y un ESTADO ligero

**Fecha:** 11 de diciembre de 2026
**Estado:** hecha, en la rama `claude-md-y-estado` y su PR. Solo documentos y sus pruebas.
**Sale de:** Richi, 11-dic: «ESTADO.md tiene muchísimas líneas y puede ser muy locura leyéndolo». Pidió un
`CLAUDE.md` principal, breve, con las reglas y el mapa de qué leer según la tarea; otros por zona si
hace falta; separar el estado actual del historial **sin perder absolutamente nada** («es nuestro pasado,
presente y futuro»); no leer lo que no hace falta; y un relevo mejor entre cuentas. Lo aprobó al
proponerlo: «hazlo ahora».
**Cambia:** la [0091](0091-estado-a-250-lineas-y-los-documentos-al-dia.md) (ESTADO a 250 líneas) y el
Plan, A2 y «El fichero de estado».

## 1 · El problema

`ESTADO.md` tenía 244 líneas, pero muchas eran párrafos de 700 caracteres: **76 KB que cada chat leía
enteros** antes de empezar, y la mayoría no hacía falta para la tarea. Y muchas reglas de trabajo que la
IA aprendió de Richi vivían solo en sus notas de memoria, fuera del repositorio: no se revisan en un
pull request, no viajan con el proyecto y de ellas solo se carga el índice; por eso el prompt para
empezar en la otra cuenta se alargaba.

## 2 · Lo que se hace

| Fichero                                                                                 | Qué lleva                                                                                                                                                                                                         | Cuándo se lee                             |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| [`CLAUDE.md`](../../CLAUDE.md)                                                          | Al empezar, Richi y cómo hablarle, lo que no se rompe, cómo se trabaja, leer sin gastar, **qué leer según la tarea** (construir, cambiar, arreglar, auditar, los pasos de Richi, lo legal) y dónde está cada cosa | **Solo, en cada chat** (Claude Code)      |
| `apps/tpv/CLAUDE.md`, `servidor/CLAUDE.md`, `base-de-datos/CLAUDE.md`                   | Lo de esa carpeta: cómo está hecha y qué no se olvida                                                                                                                                                             | Solo, al trabajar en esa carpeta          |
| [`ESTADO.md`](../../ESTADO.md)                                                          | **Solo el presente**: lo que está a medias (el relevo), dónde estamos, lo de Richi y el siguiente paso                                                                                                            | Lo primero de cada chat                   |
| [`lo-que-hay-en-la-app.md`](../lo-que-hay-en-la-app.md)                                 | El camino, lo que hay por partes, **lo que todavía no está**, lo que hay en producción y lo preparado para el TPV y Fogón                                                                                         | Cuando la tarea lo toca                   |
| [`historia/ESTADO-hasta-el-11-dic-2026.md`](../historia/ESTADO-hasta-el-11-dic-2026.md) | **El ESTADO de antes, entero y tal cual**: solo cambian los enlaces, para que funcionen desde su carpeta                                                                                                          | Para saber qué decía, nunca para trabajar |

**Nada se pierde**: el ESTADO de antes está entero en la historia (se comprobó línea a línea: solo
cambian los enlaces y el relleno de rayas de cuatro tablas, que pone Prettier), como se hizo el 30-sep con el anterior ([0063](0063-una-fuente-por-tema.md)). Lo que
sigue vigente se pasó a su sitio nuevo: las reglas (sus apartados 3 y 5, y lo de entrar y salir del
relevo) a `CLAUDE.md`; lo que describe la app (su apartado 1, lo preparado del 3 y lo que está vivo, el 4) a «Lo que hay en la
app»; y el presente se reescribió con lo de hoy (la #264 fusionada y la 0160 migrada).

**Las pruebas**: `el-estado-se-lee-bien.prueba.ts` vigila ahora ESTADO a **150 líneas** (y 700 caracteres
por línea), que `CLAUDE.md` no pase de **100 líneas ni 16.000 caracteres** y los de cada carpeta de
**40 líneas**, y lee de `CLAUDE.md` cuántas decisiones y lecciones hay. La del lanzador mira también los
`CLAUDE.md`. Y la de los enlaces mira también los documentos nuevos que aún no están en git: con
solo los de git, un enlace roto de `lo-que-hay-en-la-app.md` pasó en el ordenador y cayó en GitHub
(lección 315).

**El relevo**: el prompt para la otra cuenta se queda en una línea, porque `CLAUDE.md` y ESTADO ya lo
dicen todo: [empezar un chat nuevo](../empezar-un-chat-nuevo.md).

## 3 · Lo que decidió la IA

1. **El nombre, `CLAUDE.md`**: Claude Code lo lee solo al empezar cada conversación; otro nombre habría
   que pedirlo cada vez.
2. **Tres `CLAUDE.md` de carpeta, no más**: Estook TPV, la API y la base, donde están las reglas que más
   se olvidan. Las demás apps no lo necesitan todavía.
3. **El ESTADO de antes, entero en la historia**, en vez de repartirlo a trozos: así se puede comprobar
   que no falta nada, y es lo que ya se hizo con el del 30-sep.
4. **Los topes**: 150 líneas para ESTADO (cabe todo el presente) y 100 para `CLAUDE.md`, que se lee en
   cada chat y tiene que ser corto.
5. **Lo que ya era pasado no vuelve a ESTADO** (lo hecho entrega a entrega, ya en la historia de los
   módulos y en el mapa), y se quitó lo que ya no era cierto: «los descuentos, aplazados» (se hicieron en
   la 0173).
