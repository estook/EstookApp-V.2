# Empezar un chat nuevo

**Para qué existe este papel.** Un chat nuevo no recuerda nada del anterior, y Richi
no tiene por qué llevar el estado del proyecto en la cabeza. Esto es lo que hay que
decir para arrancar, y **es corto a propósito**: todo lo demás ya está escrito. Vale
igual para las dos cuentas de la IA, que trabajan por turnos y nunca a la vez.

---

## Lo que lee el chat solo, sin que se lo pidas

**[`CLAUDE.md`](../CLAUDE.md)**, en la raíz: las reglas que no cambian, cómo hablarte, cómo se
trabaja y qué leer según la tarea. Claude Code lo lee al empezar cada conversación, y los de
`apps/tpv`, `servidor` y `base-de-datos` cuando trabaja en esas carpetas
([0182](decisiones/0182-claude-md-y-un-estado-ligero.md)).

## Lo que hay que escribir, tal cual

> Lee `ESTADO.md` y dime dónde estamos antes de tocar nada.

**Y ya está.** No hace falta más.

`ESTADO.md` dice qué está a medias, en qué rama, qué falta de Richi y cuál es la
siguiente entrega. Si alguna vez hace falta contarle algo de palabra al chat nuevo,
**es que `ESTADO.md` o `CLAUDE.md` se han quedado cortos**, y lo que toca es arreglar el
fichero, no repetirlo en el chat.

### Si vienes a seguir con algo concreto

Se añade una línea, y nada más:

> Lee `ESTADO.md` y dime dónde estamos antes de tocar nada.
> Quiero seguir con **la 1 del camino**.

O la que toque: los números son los de [el camino](MAPA-de-modulos.md). También vale «quiero
mirar un fallo que me sale en…».

### Si vienes con un fallo

> Lee `ESTADO.md`. Me sale este error: _(pegar la pantalla o el texto)_.

Con una captura basta. Lo que ayuda de verdad es decir **qué estabas haciendo** y
**qué esperabas que pasara**.

---

## Lo que NO hace falta decir

- Ni las reglas de trabajo: están en [`CLAUDE.md`](../CLAUDE.md) y, enteras, en el
  [Plan de desarrollo](maestros/Estook-Plan-de-Desarrollo.md), parte A1, con su porqué en
  [`lecciones.md`](lecciones.md).
- Ni el historial de lo hecho: está en
  [`historia-de-los-modulos.md`](historia-de-los-modulos.md) y lo que decía ESTADO antes,
  en [`historia/`](historia/LEEME.md).
- Ni qué queda ni en qué orden: está en [el camino](MAPA-de-modulos.md).
- Ni qué existe en la app: está en [lo que hay en la app](lo-que-hay-en-la-app.md).
- Ni por qué algo está hecho así: está en [`decisiones/`](decisiones/).

---

## Al acabar un chat, o con poco límite

El chat deja **todo subido a su rama, sin fusionar**, y escribe en `ESTADO.md` (apartado 0,
«El relevo») qué falta exactamente y en qué fichero. Así el siguiente, de esta cuenta o de
la otra, sigue con la frase de arriba. **Una regla nueva que se aprende de Richi va a
`CLAUDE.md`**, no solo a las notas de memoria de la IA, que no viajan con el proyecto.

---

## Las tres reglas que evitan perderse

Están en el Plan y en `CLAUDE.md`, y se repiten aquí porque son las que más se notan cuando fallan:

1. **`ESTADO.md` se lee al empezar y se escribe al terminar.** Si dice algo que no es
   cierto, eso es un fallo y se arregla antes de seguir.
2. **Una entrega, una rama, un pull request.** Y no se fusiona sin que Richi lo mire
   en el ordenador y en el móvil.
3. **Si aparece una decisión de producto que no está escrita, se para y se pregunta.**
   No se inventa.
   Es «Sin suposiciones», en la parte A1 del Plan: tampoco se cambia lo aprobado ni se
   rehace código por iniciativa propia, y cada pantalla nueva lleva su maqueta aprobada.

---

## Cómo se sabe que un chat nuevo ha arrancado bien

Porque lo primero que hace es **decirte dónde estamos** y **preguntarte si sigue por
ahí**, en vez de empezar a escribir código. Si se pone a construir sin decirte antes
qué ha entendido, córtalo: no ha leído `ESTADO.md`.
