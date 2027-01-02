---
titulo: Plan de desarrollo
tipo: Documento de construcción
fecha: Diciembre de 2026 · versión 1.6
nota: Reglas de trabajo, sistema de diseño, web pública y las fichas de lo que falta por construir. Escrito para que no haga falta inventar nada. Documentos hermanos - Manifiesto, Arquitectura, Roles y administración, Auditoría de flujos y el Anexo de TPV y facturación.
---

# Qué es este documento

Este documento va dirigido a quien construya Estook, que será en su mayor parte una IA. Está escrito para que **no haga falta inventar nada**: cada decisión que se podría improvisar ya está tomada aquí.

**La versión 1.6** (22 de diciembre de 2026, [0201](../decisiones/0201-el-camino-hasta-vender.md)): **la parte D lleva solo lo que falta**. El orden vive en [el camino](../MAPA-de-modulos.md), y las fichas de lo ya construido, en [su documento](../modulos-hechos.md). Entra la regla **«Sin marcas de IA»** (A1).

**La versión 1.5** (11 de noviembre de 2026) recoge la reorganización que pidió Richi ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md)): **lo que sobra sale** (Cuaderno, Estook Pulse, Negocio › Costes, la API pública y las pestañas que esperaban), **lo que faltaba se escribe entero** (el Calendario con sus recordatorios y sus vacaciones, la ficha del trabajador que lee el contrato, el APPCC, la carta online y la carta para imprimir, traer los datos de otro TPV y la cadena), **el orden hasta vender** (hoy, en el camino), **«Sin suposiciones»** (A1) y **los puntos de auditoría** (E5).

**La versión 1.4** (30 de septiembre de 2026) recoge la auditoría profunda ([decisión 0055](../decisiones/0055-la-auditoria-profunda.md)): **el orden nuevo**, con Estook TPV justo después de M10 ([0061](../decisiones/0061-el-orden-y-la-infraestructura.md)); la pila, el repositorio y las superficies **se van a la Arquitectura**, que es su sitio ([0063](../decisiones/0063-una-fuente-por-tema.md)); y entran las gráficas (B9). Lo que cambió en cada versión, en el [registro de cambios](CAMBIOS.md).

Documentos hermanos: el **Manifiesto**, que dice qué es el producto y se lee antes que este; la **Arquitectura**, que dice cómo está hecho; **Roles, vistas, auditorías y administración**, que dice qué ve cada persona; la **Auditoría de flujos**, que es el documento de control obligatorio antes de cerrar cualquier módulo; y el **Anexo de TPV y facturación**, que manda en sala, cocina, cobro, caja y facturación.

---

# A · Cómo se trabaja

## A1 · Las quince reglas que evitan el desastre

Se leen al empezar cada sesión de trabajo, y **una decisión que las incumpla se revierte aunque el código funcione**.

1. Nunca se escribe una pantalla antes de tener escrito el modelo de datos y el contrato de la operación que va a llamar.
2. Nunca se añade una tabla con un fichero llamado «parche». **Solo migraciones numeradas, reversibles y compatibles hacia atrás.**
3. Nunca escribe el cliente en una tabla de dominio. El cliente **llama comandos y lee vistas**.
4. Nunca se protege algo solo desde la interfaz. **Toda regla de acceso se prueba llamando a la API a pelo.**
5. Nunca hay lógica de negocio dentro de un componente. Un componente pinta y llama.
6. Nunca se calcula lo mismo en dos sitios. **Un cálculo, una función, un único dueño.**
7. Nunca se genera un PDF en el cliente.
8. Nunca se hace `UPDATE stock SET cantidad = …`. **Se inserta un movimiento.**
9. Nunca se guarda dinero en coma flotante. **Céntimos en entero.**
10. Nunca se decide la fecha operativa en el navegador. **La decide el servidor.**
11. Nunca se da un módulo por terminado sin probarlo **en un móvil real y con datos de verdad**.
12. Nunca se avanza al siguiente módulo con el anterior a medias.
13. Si aparece una decisión de producto que no está escrita, **se pregunta y se para**. No se inventa.
14. **Nada entra aislado.** Antes de construir algo se responde: qué datos usa, de dónde vienen, qué otras partes de Estook tienen que enterarse cuando cambien, qué puede automatizar Fogón, qué tiene que aprobar una persona, qué permisos tiene cada rol, qué pasa si falla internet, qué pasa si se ejecuta dos veces y qué queda en auditoría.
15. **Nunca se escribe, se edita ni se borra un documento de facturación fuera de su módulo.** Ni una migración de arreglo, ni un script, ni el panel interno. Lo emitido se corrige emitiendo otro documento.

> La regla 14 es la que convierte «siete apps que funcionan» en «un sistema donde cada dato nuevo hace más inteligente al resto».

### Sin suposiciones

_Añadido el 11-nov-2026 ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), sección 7). Es la regla 13, desplegada, para que nadie —persona o IA— programe a ojo._

- **No se inventa** una función, un requisito, un campo ni un límite legal. Lo que no está escrito en este Plan, en el Anexo o en una decisión **se pregunta, y se para**.
- **No se cambia lo aprobado** —una decisión, una maqueta, un texto— sin permiso de Richi. Se propone, con su razón.
- **No se rehace código por iniciativa propia.** Una refactorización general necesita su decisión.
- **Si dos documentos se contradicen**, o la duda toca a la arquitectura, a la seguridad o al dinero, **se para y se pregunta**. No se elige el que conviene.
- **De un servicio de fuera, primero su documentación oficial de ese día.** Lo marcado **[VERIFICAR]** no se programa.
- **Las pantallas nuevas, con su maqueta aprobada antes del código.**
- **Cada módulo tiene una sola fuente**: su ficha de la parte D si falta por construir, o la de [las fichas de lo hecho](../modulos-hechos.md) si ya está; y el Anexo en lo de Estook TPV y la facturación. [El camino](../MAPA-de-modulos.md) dice el orden, `ESTADO.md` dice lo que es cierto hoy y las decisiones guardan el porqué. Lo demás enlaza, no repite.
- **Lo que se decide sin preguntar, se cuenta** en el mismo pull request (E2).

### Sin marcas de IA

_Añadido el 22-dic-2026 ([0201](../decisiones/0201-el-camino-hasta-vender.md), apartado 5), dicho por Richi._ **Nada de lo que se entrega lleva «generado por» una IA, ni su firma, ni una marca de agua**: ni el código, ni un comentario, ni un papel que salga de Estook, ni un commit, ni un pull request. Nombrar el servicio que usa Fogón (el modelo, su clave, la política de privacidad) no es una marca: es obligatorio decirlo.

### Cuáles comprueba la máquina

Que una regla esté escrita no basta. Estas se vigilan solas:

| Regla                       | Quién la vigila                                                                 |
| --------------------------- | ------------------------------------------------------------------------------- |
| 2                           | `base-de-datos/herramientas/migrar.mjs` · para si una migración aplicada cambia |
| 5, 6                        | `.dependency-cruiser.cjs` · las capas y su sentido                              |
| 9                           | `eslint.config.js` · `no-restricted-syntax` sobre `Math.round`                  |
| 10                          | `eslint.config.js` · `no-restricted-syntax` sobre `new Date()` sin argumentos   |
| 11                          | `playwright.config.ts` · el proyecto `movil-pequeno`                            |
| 12                          | `ESTADO.md` · y la revisión de la lista de aceptación antes de cerrar el módulo |
| Sin marcas de IA            | `herramientas/sin-marcas-de-ia.prueba.ts`                                       |
| Una ficha, en un solo sitio | `herramientas/las-fichas-del-plan.prueba.ts`                                    |

### Las preguntas de antes de construir

Es la regla 14, desplegada. Si falta una respuesta, no se implementa todavía: se pregunta.

**Siempre:** 1 · ¿qué datos usa? · 2 · ¿de dónde vienen? · 3 · ¿qué otras partes de Estook tienen que enterarse cuando cambien? · 4 · ¿qué puede automatizar Fogón? · 5 · ¿qué tiene que aprobar una persona? · 6 · ¿qué permisos tiene cada rol? · 7 · ¿qué pasa si falla internet? · 8 · ¿qué pasa si se ejecuta dos veces? · 9 · ¿qué queda en auditoría?

**Y si interviene un servicio de fuera:** 10 · ¿qué ofrece **de verdad**, según su documentación oficial de hoy? · 11 · ¿qué permisos y qué aprobación pide? · 12 · ¿qué datos devuelve? · 13 · ¿qué avisos manda? · 14 · ¿qué límites y condiciones tiene? · 15 · ¿cómo se autentica y cómo se renueva la conexión?

**Y siempre, por la plantilla** —«la prueba de la plantilla», [0094](../decisiones/0094-la-prueba-de-la-plantilla.md)—: Estook es un compañero de control, no un policía. 16 · ¿le pide **trabajo nuevo** a alguien del equipo? Si sí, ¿a quién, cuánto, y compensa? · 17 · ¿**duplica** algo que ya existe: un dato que se pide dos veces, una pantalla o un aviso que repite otro? · 18 · ¿**bloquea** algo que se use en servicio? (no puede) · 19 · ¿es **fácil de usar**: se entiende sin formación, con una «i» como mucho, y en los menos toques posibles? · 20 · ¿**avisa solo cuando hay algo que hacer**, y dice qué? · 21 · ¿funciona **con datos a medias**, diciendo lo que falta en vez de romperse o mentir? · 22 · ¿**señala a alguien**? (nunca). **Sirve para mejorar lo que se propone antes de construirlo, y no para cambiar por iniciativa propia lo que ya está hecho ni la arquitectura**: si señala un problema en lo existente, se le explica a Richi la situación, con una solución sencilla o lo que hacen las mejores apps, y **se espera su sí**.

**Y el orden de trabajo:** leer `ESTADO.md` → los maestros que toquen → el módulo afectado y de qué depende → el modelo de datos → el contrato de la API → diseñar → implementar → pruebas → permisos llamando a la API a pelo → móvil real → `ESTADO.md`.

## A2 · Cómo no perder el contexto

El riesgo principal de construir esto con una IA es que a mitad de camino olvide qué está haciendo y empiece a improvisar arquitectura. Se evita con tres cosas.

**El fichero de estado.** En la raíz del repositorio vive `ESTADO.md`, y es lo primero que se lee y lo último que se escribe en cada sesión. **Corto —ciento cincuenta líneas como mucho, y ninguna de texto de más de setecientos caracteres— y verdadero, y solo el presente**: lo que está a medias para el relevo, dónde estamos, qué espera de Richi y el siguiente paso. Lo vigila una prueba ([0091](../decisiones/0091-estado-a-250-lineas-y-los-documentos-al-dia.md), [0182](../decisiones/0182-claude-md-y-un-estado-ligero.md)). **Las reglas que no cambian y qué leer según la tarea viven en `CLAUDE.md`**, que la IA lee sola en cada chat, con uno corto por carpeta grande; y qué existe en la app, en `docs/lo-que-hay-en-la-app.md`. Lo que ya pasó vive en las decisiones y en el historial de git, no ahí; y lo que no se toca, en la Arquitectura, capítulo 17.

**Los documentos van al día en el mismo pull request que el cambio**, nunca después. Qué se toca con cada cosa:

| Si el cambio…                                       | Se actualiza                                                                                                                                                         |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cualquiera                                          | `ESTADO.md`                                                                                                                                                          |
| Cambia una regla de trabajo o dónde se lee algo     | `CLAUDE.md` (o el de su carpeta)                                                                                                                                     |
| Cambia lo que existe en la app                      | `docs/lo-que-hay-en-la-app.md`                                                                                                                                       |
| Decide algo de producto o de cómo está hecho        | Una decisión nueva en `docs/decisiones/` y su línea en el `LEEME`                                                                                                    |
| Contradice o mejora un maestro                      | El maestro y su línea en `docs/maestros/CAMBIOS.md`; el PDF se saca al leerlo (`pnpm maestros`)                                                                      |
| Cambia qué queda o en qué orden                     | `docs/MAPA-de-modulos.md`, y en ningún otro sitio                                                                                                                    |
| Cierra una entrega                                  | Su fila sale de `docs/MAPA-de-modulos.md`; si acaba su ficha, se muda a `docs/modulos-hechos.md`; `docs/historia-de-los-modulos.md` y `docs/lo-que-decidio-la-ia.md` |
| Le pide algo a Richi (fusionar, migrar, desplegar…) | Los pasos en `docs/pasos/` y su fila en `docs/pruebas-pendientes.md`                                                                                                 |
| Nace de un fallo                                    | Una lección en `docs/lecciones.md`, y su prueba                                                                                                                      |
| Toca lo legal, una clave o un servicio de fuera     | `docs/legal/`, `config/claves.md` o la Arquitectura (capítulos 10 a 13)                                                                                              |
| Toca Estook TPV o la facturación                    | El Anexo, que manda en lo suyo                                                                                                                                       |

**La plantilla de tarea.** Ninguna tarea se pide ni se acepta sin estos ocho apartados:

| Apartado   | Qué dice                                          |
| ---------- | ------------------------------------------------- |
| CONTEXTO   | Qué módulo, qué existe ya, qué documentos leer    |
| OBJETIVO   | Qué tiene que funcionar al terminar, en una frase |
| FICHEROS   | Los que puede tocar. Los demás son intocables     |
| REGLAS     | Las quince de A1, más las del módulo              |
| NO HACER   | Las tentaciones concretas de esta tarea           |
| PRUEBAS    | Qué pruebas escribe y qué cubren                  |
| ACEPTACIÓN | La lista del módulo, punto por punto              |
| ENTREGA    | Rama, formato del commit, qué documentar          |

**Los límites.** Ninguna tarea toca más de un módulo. **Un fichero hace una cosa**: se parte cuando hace dos, no cuando llega a un número de líneas —la regla de las 300 líneas se quitó el 30-sep-2026, porque partía ficheros que estaban bien y dejaba pasar los que mezclaban cosas ([0055](../decisiones/0055-la-auditoria-profunda.md))—. Toda función pública lleva su tipo y su prueba. **Al terminar, se dice con honestidad qué queda pendiente.**

## A3 · La pila

**Está en la [Arquitectura](Estook-Arquitectura.md), capítulo 2**, con el porqué de cada pieza. Aquí queda la regla de trabajo:

**Descartado a propósito:** Next.js, Flutter, jsPDF, cualquier librería de componentes pesada, y cualquier dependencia nueva que no se justifique por escrito.

> Que el presupuesto de tamaño ya no bloquee (B7) **no cambia esta regla**. Una dependencia entra cuando aporta más de lo que cuesta, con su razón escrita en el pull request, no porque quepa.

## A4 · El repositorio

**Está en la [Arquitectura](Estook-Arquitectura.md), capítulo 3.** Aquí, las dos reglas que se trabajan a diario:

**Dependencias en un solo sentido:** `apps → packages`, `api → aplicacion → dominio`, y el dominio no importa nada de infraestructura ni de red. Se comprueba en integración continua con `dependency-cruiser`.

> **Los documentos maestros viven en el repositorio.** Su fuente es el Markdown de `docs/maestros/` y el PDF es lo que sale, generado con `pnpm maestros` cuando se quiere leer en PDF, y **no se sube**: una copia vieja decía cosas que el Markdown ya no dice ([0134](../decisiones/0134-estook-tpv-para-android-y-cobrar-en-el-aparato.md)). Es la misma regla que el resto del producto: los documentos son salidas, nunca entradas.

## A5 · Las superficies, y dónde vive cada cosa

**Está en la [Arquitectura](Estook-Arquitectura.md), capítulo 1**, y en la [decisión 0056](../decisiones/0056-estook-tpv-su-puerta-y-estook-link.md). En una línea:

> **Todo Estook es una sola base de código, en web.** **Estook** (`apps/app`) es la gestión y **Estook TPV** (`apps/tpv`) es el servicio: otra puerta del mismo código, con la misma API, la misma base, el mismo PIN y los mismos paquetes, que se instala aparte y funciona sin conexión. **La caja para Windows** es el programa del PC de la caja: Estook TPV con lo que se llamaba Estook Link dentro (27-oct). Y `apps/tpv-movil`, **Estook TPV para Android** (M20D), es una cáscara sin una sola pantalla propia.

**Descartado, por escrito:** rehacer el producto en nativo; un TPV de escritorio para Windows; y un TPV con su propio repositorio, su base o su login.

---

# B · El sistema de diseño

Esta parte existe para que la interfaz no se invente pantalla a pantalla. **Todo lo visual sale de aquí.**

## B1 · Fichas de diseño

```css
/* Color · marca */
--charcoal: #111c1f; /* texto principal y fondos oscuros */
--naranja: #ff7a00; /* accion, foco, marca */
--naranja-suave: #fff1e5; /* fondos de aviso y seleccion */

/* Color · superficie */
--fondo: #fafaf8;
--superficie: #ffffff;
--borde: #e6e3de;
--borde-fuerte: #cfcac2;

/* Color · texto */
--texto: #111c1f;
--texto-suave: #5a6568;
--texto-tenue: #6d7577;

/* Color · estado */
--bien: #1a7d4f;
--atencion: #9f5f00;
--mal: #c4372b;
--info: #2c6e9b;

/* Espaciado · escala de 4 */
--e1: 4px;
--e2: 8px;
--e3: 12px;
--e4: 16px;
--e5: 24px;
--e6: 32px;
--e7: 48px;
--e8: 64px;

/* Radio */
--r-s: 8px;
--r-m: 12px;
--r-l: 16px;
--r-xl: 24px;
--r-full: 999px;

/* Sombra · discreta, siempre */
--s1: 0 1px 2px rgba(17, 28, 31, 0.06);
--s2: 0 2px 8px rgba(17, 28, 31, 0.08);
--s3: 0 8px 24px rgba(17, 28, 31, 0.12);

/* Movimiento */
--rapido: 120ms;
--normal: 200ms;
--lento: 320ms;
--curva: cubic-bezier(0.2, 0.8, 0.2, 1);
```

**Reglas de color:**

- El naranja es solo para **la acción principal, el foco y la marca**. Si una pantalla tiene tres naranjas, dos están mal.
- Los colores de estado **nunca van solos**: siempre con icono o con texto, porque hay gente que no distingue rojo de verde.
- **Dos temas, claro de fábrica.** Se elige en Ajustes: claro, oscuro o el del sistema, y se guarda en ese aparato. Los pone `packages/ui/estilos/temas.css` **redefiniendo las fichas**, no con una clase por pantalla: `bg-superficie` compila a `var(--color-superficie)`, así que cambiar la ficha cambia las cuarenta pantallas a la vez y una pantalla nueva sale bien en los dos sin que nadie se acuerde. Los dos se miden con los mismos mínimos de B8. **El oscuro es grafito** desde la experiencia ([0083](../decisiones/0083-la-experiencia.md)): fondo `#15181c` y tarjeta `#1f2328` con un brillo que cae de arriba (`--relleno-tarjeta`); y `.zona-oscura` pone esas fichas en un trozo de pantalla que es oscuro en los dos temas, el menú del ordenador.
- **El acento puede ser el del local.** `--color-naranja` es el acento, no un naranja: si el local enciende «usar mi color» (0026), se sobrescribe en marcha con el suyo, ya ajustado por `packages/ui/src/color.ts` para cumplir B8. De ahí salen dos fichas más, y no son un capricho: `--color-sobre-naranja` es **lo que se escribe encima** del acento —charcoal sobre el naranja de Estook, blanco sobre un azul noche— y `--color-naranja-en-oscuro` es el acento **dentro de una pieza oscura**, como «Deshacer» sobre la barra charcoal. Un componente que escriba `text-charcoal` sobre `bg-naranja` está roto para todo el que no use el naranja de fábrica.
- **El fondo se separa de la tarjeta.** El `#fafaf8` original daba 1,02:1 contra el blanco: en un TPV de cocina la pantalla se leía como una hoja con texto flotando. Es `#f1efea`, y da 1,15.

## B2 · Tipografía

**Montserrat**, descargada de Google Fonts (licencia SIL Open Font), **autoalojada** en `packages/ui/fuentes/` en formato WOFF2 con los pesos 400, 500, 600 y 700. Nada de cargarla desde un servidor ajeno.

| Uso                        | Tamaño | Peso | Interlineado |
| -------------------------- | ------ | ---- | ------------ |
| Cifra grande del Panel     | 34 px  | 700  | 1,1          |
| Título de pantalla         | 22 px  | 600  | 1,2          |
| Título de sección          | 17 px  | 600  | 1,3          |
| Cuerpo                     | 15 px  | 400  | 1,5          |
| Secundario                 | 13 px  | 400  | 1,4          |
| Etiqueta y origen del dato | 11 px  | 500  | 1,3          |

Las cifras siempre con `font-variant-numeric: tabular-nums`. Tres tamaños de letra ajustables en Ajustes, que multiplican por 0,9 · 1 · 1,15, y **«Automática», la de fábrica desde el 8-nov** ([0142](../decisiones/0142-la-pausa-del-8-nov.md)): la pequeña en el teléfono (0,82) y la normal en la tablet y el ordenador; en el teléfono, además, la cifra grande baja a 29 px. Estook TPV sigue en la normal.

## B3 · Iconos

**Lucide** (licencia ISC). Se descargan los SVG y se guardan en `packages/iconos/`; no se instala la librería entera ni se carga nada desde fuera. Cada icono se convierte en un componente React que hereda `currentColor` y acepta `size`. Trazo de 1,75 px, tamaño base 20 px, 24 px en barras.

| App         | Icono Lucide      | Acento       |
| ----------- | ----------------- | ------------ |
| Panel       | `house`           | `--charcoal` |
| Almacén     | `package`         | `#C77700`    |
| Escandallos | `calculator`      | `#1E8E5A`    |
| Carta       | `book-open`       | `#B23A6E`    |
| Calendario  | `calendar-days`   | `#2C6E9B`    |
| Equipo      | `users`           | `#6B4FBB`    |
| Servicio    | `clipboard-check` | `#0F8B8D`    |
| Negocio     | `trending-up`     | `#C4372B`    |
| Fogón       | `flame`           | `--naranja`  |

**Cuaderno salió el 11-nov-2026** ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), migración 0118). Su color, `--color-app-cuaderno`, se queda: es el «arena» de las secciones de la carta y uno de los de las iniciales. Y el dibujo `notebook-pen` se queda para las notas de la mesa en Estook TPV.

El acento se usa con moderación: el icono de la app —**en su pastilla, en la cabecera de la pantalla y de cada tarjeta**— y el sector de la rueda. **El fondo y los botones no cambian de color entre apps**, o parecerían cuatro productos distintos. Hasta la entrega V el acento iba en una línea de tres píxeles encima de cada tarjeta, y se quitó: era lo que más envejecía la aplicación ([0045](../decisiones/0045-el-aspecto-y-el-orden.md)). Y **cuando lo que lleva el acento es texto** —el destino activo de la barra del móvil— (la vista elegida va, desde la 0083, rellena del color del texto, igual en las ocho apps) va en `acentoParaTexto`, mezclado con el color del texto: el acento a secas no llega a 4,5:1 en claro, y mezclado se oscurece en claro y se aclara en oscuro ([0046](../decisiones/0046-los-vacios-el-oscuro-y-las-fotos.md)).

**Tres dibujos para tres cosas, y siempre los mismos** ([0084](../decisiones/0084-las-bases-firmes.md)): la **casa** es el Panel, el inicio; el **✦** (la estrella de cuatro puntas, que no es de Lucide) abre la rueda de las apps, en el centro de la barra del Panel y en «Apps» de la barra de cada app; y `layout-dashboard` es el **Resumen** de cada app. Hasta el 14-oct «Apps» llevaba el icono de la propia app y el Resumen el del Panel, y parecían cambiados.

> **Un icono dice lo que hace la función, no a quién va dirigida.** Nada de símbolos de accesibilidad para marcar opciones que usa cualquiera: para «reducir movimiento» va una rejilla, y para «se maneja con teclado» va un teclado.

## B4 · Componentes base

Se construyen una vez en `packages/ui` y **nadie escribe uno nuevo sin justificarlo**:

`Boton` (principal, secundario, texto, peligro · tamaños m y l · estado cargando) · `Campo` (texto, número, moneda, fecha, hora, selección, búsqueda) · `Selector` · `Interruptor` · `Tarjeta` (con su icono, su contador y su enlace «Ver ›») · `Mosaico` (las tarjetas de una pantalla, cada una del alto de lo que lleva) · `Hoja` (deslizante en móvil al 92 %) · `PanelLateral` · `Tabla` (que se convierte en tarjetas por debajo de 768 px) · `Lista` · `Cifra` (con su comparación, su objetivo y su origen debajo) · `Grafica` · `Aviso` · `EstadoVacio` (con su dibujo y una sola acción que dice lo que hace) · `NadaConEso` (el vacío de un filtro: ofrece quitarlo, nunca crear algo) · `Dibujo` (los de los vacíos: una familia, pintada con las fichas y cargada aparte) · `FotoDeProducto` (la foto, o la inicial con el color de su categoría) · `Buscador` · `Etiqueta` · `Avatar` · `Migas` · `Paginador` · `Deshacer` · `Cargando` (esqueletos, nunca ruedas girando) · `Alerta` (con su causa, su impacto y su botón).

**Reglas de componente:**

- Toque mínimo 44 px. En listas de cocina, 52 px.
- **Un botón principal por pantalla.** El resto, secundarios.
- El botón que ejecuta va abajo a la derecha; cancelar a su izquierda.
- Los formularios son progresivos: se pregunta lo siguiente en función de lo anterior.
- **Todo estado vacío lleva una frase y un botón.** Nunca una pantalla en blanco.
- **Todo error dice qué ha pasado, qué se puede hacer y con qué botón.**
- **Toda lista larga se acorta.** Una lista de veintitrés filas idénticas no informa: se enseñan las más recientes y el resto se piden.
- **Una tarjeta mide lo que lleva dentro** (entrega V). Varias tarjetas en una pantalla van en `Mosaico`, nunca en una rejilla por filas: una fila mide lo que su tarjeta más alta, y las demás se estiran con un hueco vacío.
- **Un aviso cabe en tres líneas**: qué es, cuánto y cuándo, y qué hacer. La explicación de la cuenta se pliega en «¿Por qué?»; no se quita, pero no la lee cada vez quien ya se fía.
- **Sin mayúsculas grises espaciadas.** Las etiquetas, los pies y los rótulos van en minúscula, en el gris que les toca. El origen de una cifra se sigue escribiendo: lo que cambia es que no grita.
- **Lo que todavía no existe no ocupa sitio en una pantalla que funciona.** Se dice en el menú («Llega después») y en el plan, no con una tarjeta o un botón apagado en mitad de lo que sí se usa. Las vistas pendientes del control segmentado son otra cosa (B5): ahí no le quitan el sitio a nada.

## B5 · Navegación

**Móvil · tres posiciones y la rueda.**

```
┌──────────────┬───────────────────┬──────────────┐
│    PANEL     │         ✦         │   AJUSTES    │
└──────────────┴───────────────────┴──────────────┘
```

La rueda se abre sobre fondo desenfocado con un sector por app, con su icono, su acento y su contador. Las apps que el rol no tiene **no aparecen y los sectores se reparten**. Se pulsa un sector, o se mantiene el dedo en el botón central y se arrastra. Con «reducir movimiento» activo, la rueda es una rejilla de tarjetas con la misma información.

> **Dentro de un sector, el icono y el nombre se apilan en vertical de pantalla, no a lo largo del radio.** Colocarlos a radios distintos los separa en la dirección del radio, que arriba y abajo es la vertical pero a las tres y a las nueve es la horizontal: el icono acaba al lado del nombre y con un nombre largo se le monta encima.

### Destinos y vistas, que no son lo mismo

Hasta M6 cada app tenía una lista plana de «pestañas», y salió mal de tres maneras a la vez:

- **Pestañas muertas.** Almacén (entonces «Inventario») gastaba una de sus cuatro posiciones en «Pedidos», que es M7 y no hacía nada, y otra en un «Más» que era el cajón donde vivía Proveedores. **Dos de cuatro no llevaban a ningún sitio**, en la barra de navegación principal de la app y en el aparato donde de verdad se usa Estook.
- **Pestañas que eran la misma pantalla.** Calendario gastaba tres posiciones en «Mes», «Semana» y «Día», que no son tres sitios: son el mismo sitio con otro aumento.
- **Y un cajón de sastre por app.** Un «Más» no responde a ninguna pregunta, así que nadie sabe qué hay dentro hasta que lo abre.

Ahora hay dos niveles, y cada uno tiene un trabajo:

> **Destino** · un sitio de la app que responde a **una pregunta**. Va en la barra de abajo en móvil y en el menú lateral en escritorio. Como mucho **cinco** (eran cuatro; Almacén tiene cinco desde que las mermas salieron a la vista, 26-sep · decisión 0051: con cinco, en el móvil «Apps» pasa de la barra de abajo a la cabecera de la pantalla para que quepan sus nombres enteros), y **solo entran los que existen de verdad**: un destino que todavía no se ha construido no ocupa posición, y se cuenta aparte diciendo en qué módulo llega.
>
> **Vista** · la misma pantalla mirada de otra forma. Va en un control segmentado arriba, dentro del destino. Cambiar de vista **no es entrar en ningún sitio**: no gasta un nivel de profundidad, el título no cambia y el botón de volver sigue llevando al mismo sitio que antes de tocarla.

Así la regla de profundidad sigue intacta: **app → destino → ficha**, tres niveles. La vista es un filtro de la pantalla del medio, no un piso más. Y **ninguna app vuelve a tener un «Más»**: lo que antes se metía ahí es una vista de un destino que sí contesta algo.

> **Y por qué vista se entra a un destino: por la primera que esté construida.** No por la primera de la tabla. Las vistas se escriben aquí **en el orden en el que se entienden** —«Hoy · Alérgenos · Papeles · Historial» es el orden del APPCC—, y ese orden casi nunca coincide con el orden en el que se construyen. Entrar por la primera de la lista dejaría la pantalla que de verdad funciona escondida detrás de un cartel de «todavía no», que es la pestaña muerta de arriba un piso más abajo. Una vista pendiente **sí se enseña** en el control segmentado, con su módulo: ahí no le quita el sitio a nada y contesta «¿y la caja, dónde está?» antes de que nadie la busque. Si ninguna está construida, se entra por la primera, porque la dirección tiene que seguir siendo copiable.

| App         | Sus destinos                                             |
| ----------- | -------------------------------------------------------- |
| Negocio     | Resumen · Dinero · Platos · Personal · Reseñas           |
| Servicio    | Jornadas · APPCC · Cierres de caja · Reservas · Delivery |
| Equipo      | Resumen · Personas · Nóminas · Fichajes                  |
| Almacén     | Resumen · Productos · Compras · Mermas · Movimientos     |
| Escandallos | Resumen · Escandallos · Fichas · Análisis                |
| Carta       | Comida · Bebidas · Menús · Carta online · Análisis       |
| Calendario  | Calendario · Turnos                                      |

Y sus vistas, donde las hay:

| Destino                   | Sus vistas                                                          |
| ------------------------- | ------------------------------------------------------------------- |
| Almacén · Productos       | Todo · Bajo mínimo · Sin precio · Congelados · Desactivados · Valor |
| Almacén · Movimientos     | Inventario · Movimientos · Ventas · Consumo                         |
| Almacén · Compras         | Pedidos · Precios · Facturas · Proveedores                          |
| Escandallos · Escandallos | Carta · Menús · Bajo objetivo                                       |
| Escandallos · Fichas      | Todas · Sin ficha                                                   |
| Carta · Comida            | Comida · Agotados                                                   |
| Carta · Análisis          | Equilibrio · Tu zona                                                |
| Calendario · Calendario   | Equipo · Personal · Propuestas                                      |
| Equipo · Personas         | En el equipo · Sin entrar todavía · Retirados                       |
| Servicio · APPCC          | Hoy · Alérgenos · Papeles · Historial                               |
| Negocio · Dinero          | Lo que queda · Ventas · Cobros · Tickets y facturas · Gestoría      |

> **El APPCC va en todos los planes** ([0236](../decisiones/0236-el-appcc-la-investigacion-y-la-propuesta.md)). En el de gestión, Servicio es solo él y se llama APPCC. Servicio y Negocio se rehacen enteros (M21): **las tablas de arriba cambian con cada entrega, el día que cambia el código** ([0240](../decisiones/0240-servicio-y-negocio-la-propuesta.md)). El orden de las apps, de más importante a menos: Negocio, Servicio y Equipo, y después lo demás.

**Movimientos no va en la barra** (la experiencia, [0083](../decisiones/0083-la-experiencia.md)): es un destino construido y con su dirección, pero se llega por «Revisar movimientos», debajo de las cifras del Resumen de Almacén, por «Hacer inventario» de Productos y por el buscador. Así Almacén cabe en cuatro en la barra de abajo del móvil. Y **Compras son cuatro**: lo que se pide y lo que llega, en Pedidos; los precios, las facturas y los proveedores.

**En el ordenador, la navegación es un menú a la izquierda** (0083) que se pliega: plegado, el logo del local y el icono de cada app, con sus destinos al pulsarla; abierto, el logo de Estook, el local y cada app con sus destinos colgando. Sustituye a la barra de arriba con las ocho apps y al menú lateral de dentro de cada app. Las apps que todavía no tienen nada construido van juntas en «Próximamente».

**El horario vive en un solo sitio: Calendario · Turnos** (repaso del 10-oct, [0082](../decisiones/0082-el-repaso-antes-de-m9.md)). Lo ve todo el equipo, y quien puede publicarlo tiene además «Montarlo». Equipo ya no tiene «Horarios»: su Resumen lleva a él con «Horario de la semana →».

En **Equipo · Fichajes**, arriba del todo, están **las incidencias** (repaso del 9-oct, [0081](../decisiones/0081-un-solo-horario-y-las-incidencias.md); dentro de Fichajes desde la [0204](../decisiones/0204-equipo-fichajes-vacaciones-y-nominas.md)): lo que hay que mirar del registro horario: quién no vino a su turno publicado, quién llegó tarde y los fichajes raros, con lo que se puede hacer con cada uno.

En **Historial**, lo que entra, sale, se vende o se ajusta es un filtro de la misma lista y no una vista: hasta el 9-oct eran cinco pestañas y una sola pantalla (Richi: «son demasiadas y abruman»).

**El catálogo de `packages/ui/src/apps.ts` es el único dueño de estas dos tablas**, y hay una prueba que las lee **de este documento** y las compara. Antes la prueba llevaba los valores copiados dentro, y por eso pudo estar en verde mientras el código decía que Negocio tenía «Reseñas» donde esta tabla decía «Pulse».

### Sala y Cocina viven en Estook TPV

**Sala y Cocina no son destinos de Servicio.** Servicio tiene los suyos —Jornadas, APPCC, Cierres de caja, Reservas y Delivery—, que son de consulta. Tomar nota, la cocina y cobrar viven en **Estook TPV**, su propia puerta (A5 y el Anexo, 10.1):

- **Un aparato del local enciende en su función** —caja, comandero, cocina, barra, reparto o fichar (Anexo, 11.3)— y entra quien teclea su PIN. **Estook TPV no se abre con la sesión personal** ([0107](../decisiones/0107-estook-tpv-el-tpv-entero.md)): el móvil de un camarero es un comandero personal, vinculado con un código como los demás.
- **Desde Estook se llega en Ajustes › Ventas y canales › «Estook TPV»**, lo primero y con color propio, para quien vincula los aparatos (gerente y dirección), con la descarga para Windows y la de Android; **con Esencial** explica qué gana con Pro ([0272](../decisiones/0272-los-ajustes-nuevos.md)).
- **Se sale** con un botón explícito, que en un terminal pide PIN.
- Lo del cobro que es de consulta vive en Estook: **los cierres de caja, un destino de Servicio**, y **los Cobros y los tickets y facturas, dos vistas de Negocio · Dinero** ([0145](../decisiones/0145-cobrar-en-la-mesa-y-negocio-ventas.md), [0242](../decisiones/0242-el-resumen-el-dinero-y-los-platos.md)), que son de quien ve las ventas: los camareros facturan en Estook TPV.
- **Comparte `packages/ui`**: los mismos botones, los mismos colores y los mismos textos. Lo que cambia es la disposición —a pantalla completa, sin barra de navegación, botones grandes— y sus reglas, que están en el capítulo 10 del Anexo.

**Escritorio ·** desde la experiencia ([0083](../decisiones/0083-la-experiencia.md)), **un menú a la izquierda que se pliega**, oscuro en los dos temas: abierto, el logo de Estook, el local (y su cambio, si se llevan varios), el Panel, cada app con **sus destinos colgando** —la pregunta que contesta cada uno, al pasar por encima— y, abajo, Ajustes y tu cuenta; plegado, **el logo del local** y el icono de cada app, que abre sus destinos al lado. Arriba, una barra fina con dónde estás y, a la derecha, **el buscador, los avisos, el chat, el claro y el oscuro, y el avatar**, que abre tu cuenta —mi acceso, cambiar de local y salir—. Ya no hay menú lateral dentro de cada app: sus destinos están en el de la izquierda. La ficha se sigue abriendo en panel derecho sin tapar la lista.

**Y en móvil, arriba va la misma fila menos Ajustes.** Dónde estás, buscar, avisos, chat y el avatar. Sin esa fila, en un teléfono **no hay buscador** —`⌘K` no existe— y a Ajustes no se llega desde dentro de una app, porque ahí la barra de abajo es la de esa app. Arriba lo que es de la sesión entera; abajo, lo de navegar.

> **Ajustes es lo único que no se repite arriba en móvil**, porque ya está abajo en la barra de móvil: dos puertas a la misma pantalla a diez centímetros una de otra. Dentro de una app —donde la barra de abajo es la de esa app— se llega por el avatar, que es lo que tapa el agujero sin repetir el botón.

> **Fogón no va en la barra de arriba, ni en móvil ni en escritorio** (23-sep-2026). Tuvo su icono arriba además de su burbuja, y Richi lo vio repetido. Desde la entrega O (25-sep-2026, decisión 0047) su puerta es el **botón «+»** de abajo a la derecha: Fogón va arriba del todo de su hoja, **en su propio banner**, y en escritorio también `⌘J`.

Y en 375 px eso son cinco botones y el avatar. Los botones se quedan en el toque mínimo de 44 px que manda B4 —eso no se negocia— y **lo que cede es el nombre del local**, que se recorta: el logo ya lo identifica de un vistazo, y el nombre entero está a un toque en tu cuenta.

> **Fogón no es una pestaña de cada app: va contigo** (decisión 0015, enmendada por la 0047). Su puerta es el banner de arriba del botón «+», abajo a la derecha, en móvil y en escritorio, y abre un panel lateral que no tapa lo que estabas mirando; y `⌘J` desde cualquier sitio. **Se abre sabiendo en qué pantalla estás**, y se le puede preguntar cualquier cosa desde cualquier sitio. Una pestaña «Fogón» por app gastaría una de las cinco posiciones que hay y obligaría a salir de lo que estás haciendo para preguntar por lo que estás haciendo.

**Reglas de profundidad y de vuelta:** máximo tres niveles (app → destino → ficha). Siempre hay una forma de volver que no es el botón del navegador. **Nunca se pierde el trabajo al navegar.**

**Atajos:** `⌘K` buscador universal · `⌘1`–`⌘8` apps · `⌘G` genera el PDF de la pantalla · `⌘J` Fogón · `Esc` cierra hoja o panel.

## B6 · Movimiento

La animación explica de dónde viene lo que aparece. **Si no explica nada, sobra.**

| Qué                          | Cómo                                                                | Duración        |
| ---------------------------- | ------------------------------------------------------------------- | --------------- |
| Hoja que sube en móvil       | Desde abajo, con curva                                              | 260 ms          |
| Panel lateral en escritorio  | Desde la derecha                                                    | 200 ms          |
| Rueda de apps                | Fondo se desenfoca, sectores escalonados cada 30 ms                 | 260 ms          |
| Entrar en una app            | Desde el sector que se pulsó, y al volver se invierte               | 240 ms          |
| Widget que se arrastra       | Va pegado al dedo, un 3 % mayor y con `--s3`; los demás se deslizan | 200 ms          |
| Panel en edición             | Los widgets tiemblan, menos de un grado (0039)                      | ciclo de 280 ms |
| Widget que entra en el Panel | Sube 8 px y aparece, escalonado cada 35 ms                          | 240 ms          |
| Línea de una tendencia       | Se dibuja de izquierda a derecha                                    | 600 ms          |
| Cifra que cambia             | Cuenta desde el valor anterior                                      | 400 ms          |
| Aviso que se cierra          | Se desliza y colapsa su hueco                                       | 200 ms          |
| Deshacer                     | Aparece abajo y se va sola a los 10 s                               | 200 ms          |
| Cargando                     | Esqueleto con brillo lento                                          | ciclo de 1,4 s  |

`prefers-reduced-motion` **se respeta siempre**. Nada rebota más de una vez, nada gira, nada parpadea. **Una excepción escrita:** el temblor del Panel en edición, que dice sin leer que se está editando, como en un móvil ([0039](../decisiones/0039-el-panel-se-monta-como-un-movil.md)).

## B7 · Presupuesto de velocidad

| Acción                       | Objetivo          | ¿Bloquea?                    |
| ---------------------------- | ----------------- | ---------------------------- |
| Abrir una app desde la rueda | 200 ms            | **Sí**                       |
| Panel con un año de datos    | 1 s               | **Sí**                       |
| Ficha técnica                | 300 ms            | **Sí**                       |
| Buscador universal           | 150 ms            | **Sí**                       |
| PDF de una página            | 2 s               | **Sí**                       |
| Carta digital en 4G          | 1 s               | **Sí**                       |
| Paquete inicial de la app    | 250 KB comprimido | **No. Se mide y se informa** |

**Un módulo que no cumple su presupuesto de velocidad no está terminado.**

> **El tamaño deja de ser una norma y pasa a ser una medida.** Se sigue midiendo en cada cambio con `pnpm tamano`, se sigue vigilando y se sigue optimizando, pero no condiciona el producto: si una pantalla necesita algo que la hace mejor, entra, con su razón técnica escrita y con el rendimiento comprobado. Lo que el usuario nota es el tiempo, no los kilobytes: un paquete de 400 KB que abre en 180 ms es mejor producto que uno de 240 KB que abre en 600 ms.
>
> En la práctica: `pnpm tamano` informa y sigue; la integración continua no se bloquea por tamaño, y sí por tipos, lint, dependencias, pruebas y velocidad.

## B8 · Accesibilidad

Contraste mínimo 4,5:1 en texto y 3:1 en iconos con significado · **medido en las pantallas de verdad y en los dos temas**, no solo en la paleta: una prueba recorre las pantallas y mide cada texto contra el fondo que tiene debajo ([0046](../decisiones/0046-los-vacios-el-oscuro-y-las-fotos.md)) · foco visible siempre, con anillo naranja de 2 px · toda la app manejable con teclado · etiquetas en todos los campos, nunca solo un texto de ejemplo dentro · los colores de estado acompañados de icono · `aria-live` para los avisos · la rueda con alternativa en rejilla.

> Y una regla de lenguaje: **la accesibilidad no se marca con el símbolo de la discapacidad.** Reducir el movimiento lo agradece quien se marea, quien tiene migraña y quien simplemente lo prefiere; el teclado lo usa cualquiera que trabaje rápido. Se nombra la función, no a quién se supone que va dirigida.

## B9 · Gráficas

**Cada gráfica contesta una pregunta**, y nace con ella en un catálogo de `packages/ui`, como los widgets. Una gráfica que no contesta nada no entra ([0064](../decisiones/0064-las-graficas-contestan-una-pregunta.md)).

| La pregunta                                      | La gráfica                                                             | Dónde                   |
| ------------------------------------------------ | ---------------------------------------------------------------------- | ----------------------- |
| ¿Voy mejor que la semana pasada?                 | Línea del periodo, el anterior en gris detrás y la diferencia al final | Ventas, Informes, Panel |
| ¿A qué hora se me llena?                         | Mapa de calor día × hora                                               | Negocio, el cuadrante   |
| ¿Qué platos me dan dinero y cuáles solo trabajo? | Matriz de popularidad y margen                                         | Carta (M10)             |
| ¿Dónde se va el margen?                          | Cascada: ventas → género → personal → mermas → margen                  | Negocio                 |
| ¿Llego al objetivo?                              | Barra contra la línea del objetivo, con lo que falta                   | Panel, Informes         |
| ¿Qué 20 % me hace el 80 %?                       | Pareto de productos o de proveedores                                   | Almacén, Compras        |
| ¿Cuánto me cuesta el personal para lo que vendo? | Ventas por hora trabajada, por franja                                  | Negocio                 |

**Las reglas.** El rojo es solo para lo malo: una serie normal va con el acento de su app · siempre dice con qué se compara —el periodo anterior, el objetivo o la media— · unidades en el eje y el periodo debajo · se toca y dice el valor, en móvil y en escritorio · una tabla escondida con los mismos datos para los lectores de pantalla · igual de bien en claro y en oscuro, medido.

**Con profundidad, sin perspectiva.** Degradados suaves en áreas y barras, sombra, esquinas redondeadas, la gráfica sobre su tarjeta con relieve y una entrada animada corta, que se apaga con «reducir movimiento». **Nunca perspectiva 3D** —barras en cubo, quesos inclinados—, porque deforma el tamaño de lo que se ve: una gráfica de Estook puede ser bonita; no puede mentir.

**Recharts se sigue cargando aparte**, solo donde hay gráficas.

---

# C · La web pública

**Hecha** ([0174](../decisiones/0174-la-web-nueva.md) a [0178](../decisiones/0178-la-web-clara.md)), con su maqueta aprobada. Lo que hay, dónde está el código y lo que le falta, en [`web-publica.md`](../web-publica.md). Es una aplicación aparte (`apps/web`): comparte marca con la app y **nada más**, ni sesión ni datos. Aquí, solo las reglas que valen al tocarla.

- **El tono.** Serio y directo: se le habla a alguien que lleva veinte años con un bar y no tiene tiempo. Se dice qué hace, en qué ayuda y por qué ahorra tiempo y dinero, con números cuando los hay. **Prohibido**: exclamaciones, «revoluciona», «el futuro de», contadores inventados, testimonios falsos, cuentas atrás y un chat que salta solo. **Cada sección dice algo nuevo.**
- **Solo promete lo que existe.** Si una función sale de la app, sale de la web el mismo día.
- **Las imágenes**: con su licencia apuntada en `creditos.json`, sin una cara reconocible en primer plano, y las capturas con el restaurante ficticio, **nunca con datos de un cliente**.
- **Rápida y sin cookies**: cada página se lee entera sin ejecutar nada, con su título y su descripción escritos a mano, y quien pide menos movimiento no lo tiene.

---

# D · Los módulos que faltan

**Aquí solo está lo que queda por construir** ([0201](../decisiones/0201-el-camino-hasta-vender.md)). **El orden vive en un solo sitio, [el camino](../MAPA-de-modulos.md)**, y las fichas van en ese mismo orden. Los números no cambian nunca, para no romper las referencias de las decisiones.

**Lo ya construido, con las reglas que no se rompen, en [las fichas de lo hecho](../modulos-hechos.md)**: M0 a M10 y M6½, M12, M13, M14, M15, M16a, M19, M20 (con M20A, M20B y M20C), M22, M23, M25 y M32; y M17 y M30, que se quitaron. **Cuando una ficha de aquí se termina, se muda allí en el mismo pull request**, y su fila sale del camino. Lo que queda de la lista del 19-dic no tiene ficha: está entero en la [0199](../decisiones/0199-la-lista-del-19-dic.md).

Cada entrega se da por buena funcionando, probada en móvil real y con datos de verdad. **Ninguna «al 90 %».** Cada ficha dice qué entra, qué no, sus reglas y cuándo está terminada.

> **La inteligencia no es un módulo del final**: cada cosa se construye ya con ella dentro. Y siempre igual: los números los calcula la base, Fogón propone y una persona confirma.

## Parte 1 · Lo nuevo

### M35 · Lo que pide la ley

_Pedido por Richi el 1-ene-2027: [0273](../decisiones/0273-lo-que-la-ley-pide-al-empezar.md), **que manda** en qué bloquea y qué solo avisa, y [0274](../decisiones/0274-las-condiciones-y-el-camino-nuevo.md). La ley, leída, en [lo investigado](../legal/lo-investigado.md), K y L._

**Hecho.** **La parte 1**: las condiciones de uso completas, el contrato de datos en su página, la privacidad al día y la casilla del alta con los tres enlaces. **La parte 2** ([0275](../decisiones/0275-las-puertas-de-la-ley.md)): las puertas del servidor. Sin la facturación no se abre la caja ni se paga online; sin el NIF, la dirección, el teléfono y el correo de quien vende no abre la tienda; sin sus alérgenos no se vende ese plato por internet; y la caja no se cierra con un pedido pagado sin su ticket.

**Falta.**

- **3 · Lo que se informa**, con [su maqueta](../maquetas/lo-que-se-informa.html) **aprobada** y lo decidido en la [0278](../decisiones/0278-lo-que-se-informa-corto.md), **que manda**:
  - **El equipo acepta las condiciones al unirse**, en una pantalla y con la ubicación en la misma frase. Sin papel ni más preguntas, y nunca en Estook TPV.
  - **Un correo de bienvenida** al crear la cuenta, y **el logo de Estook en todos los correos**.
  - **Si cambian las condiciones**, una línea en el Panel con «Ver» y «Vale». Las cuentas de antes, también.
  - **El cartel de los envases**, con la ley puesta: obliga desde el 12 de febrero de 2027.
  - **«¿Ves algo raro en esta página? Avísanos»**, en pequeño, al pie de las cartas, las tiendas y las reservas, que lleva al punto 22 de las condiciones.
  - **Dejar de guardar el punto exacto de cada fichaje**, y borrar los que hay.
- **El logo del local en el ticket y en la factura**, justo después y en su propio pull request: lleva versión nueva de la caja.

**Reglas.** **Se cierra una cosa, nunca la app entera**, y al encenderla, nunca a mitad del servicio. **Las mesas y la cocina no se paran jamás.** Lo que ya está encendido y deja de cumplir apaga lo nuevo y acaba lo pendiente.

**Terminado cuando.** Llamando a la API a pelo no se consigue cobrar sin facturación, abrir una tienda sin NIF ni vender por internet un plato sin alérgenos; y quien abre la caja por primera vez se entera de lo que le falta antes de tener un cliente delante.

### M36 · Cada dato, una sola vez

_[0274](../decisiones/0274-las-condiciones-y-el-camino-nuevo.md); qué dato se pone dónde, en [la línea del cliente](../la-linea-del-cliente.md), apartado 6._

**Objetivo.** Que nadie escriba dos veces lo mismo, y que dos sitios de Estook no puedan decir cosas distintas del mismo negocio.

**Entra.** **Una ficha de la empresa**: el NIF, el nombre fiscal, el domicilio y el contacto que se escriben al pagar se guardan también en Estook, y salen ya puestos en la facturación · **el domicilio fiscal con sus casillas**, y el código postal aparte: con él se sabe antes de pagar si allí se pueden hacer tickets (0276, que hoy solo avisa), y **si cambia a un sitio donde no se pueden hacer tickets, que lo niegue también la base** (0277, 6), y **si la cuota de Estook lleva IVA**: en Canarias, Ceuta y Melilla no, y hoy se cobra siempre el 21 % (0276, 7) · el cobro con tarjeta, que hoy los coge de la facturación, los coge también si la facturación no está hecha, y el teléfono, del local · «Quién vende», en la tienda online · y **qué pasa si cambian**: se dice qué se actualiza solo (la próxima factura), qué hay que volver a tramitar (la autorización, el cobro) y qué no se toca nunca (lo ya emitido).

**Reglas.** **Lo emitido no cambia.** Lo que se corrige en un sitio no se cambia a escondidas en otro que esté en trámite con Hacienda o con quien cobra: se dice. La cuenta bancaria, el DNI y los papeles del cobro **siguen sin guardarse** en Estook.

**Terminado cuando.** Con una cuenta nueva de Pro se llega a la caja escribiendo el NIF una vez, y con una de Pay, también.

### M37 · Locales y planes

_Es el bloque 4 de la pausa ([0270](../decisiones/0270-la-pausa-del-1-ene.md), con el encargo entero de Richi). «Un plan distinto en cada local» viene de la [0233](../decisiones/0233-cerrar-un-local-y-la-pantalla-de-los-planes.md), apartado 3._

**Hecho.** Cerrar un local y volver a abrirlo ([0234](../decisiones/0234-cerrar-un-local.md)).

**Falta.**

- **Añadir un local** desde Ajustes › Plan y locales: hoy solo se puede durante el alta. Elegir su plan, ver cuánto se paga hoy y cuánto al mes **antes** de confirmar, y copiar la carta y la configuración de otro.
- **Cada local con su plan**: cambiarlo, pausarlo, cerrarlo y volver a abrirlo, uno a uno. Hoy el plan es de la empresa entera.
- **El efecto rebote, mirado entero**: qué abre cada plan (pantalla, servidor y base), la cuota en Stripe, el 5 % de grupo, los días gratis, las ofertas, la comisión de los vendedores, la rentabilidad del admin, el Centro de control, Fogón y los pedidos online.

**Reglas.** Las cuentas de ahora no notan nada. Lo que un plan no lleva lo niegan el servidor y la base. Esencial y Pay se enseñan como «próximamente» mientras no se puedan contratar.

**Terminado cuando.** Una empresa con dos locales tiene uno en Pro y otro en Gestión, cada uno ve solo lo suyo, y la factura de Stripe cuadra con lo que la pantalla dijo antes de confirmar.

### M38 · El alta de verdad

_Es el bloque 5 de la pausa ([0270](../decisiones/0270-la-pausa-del-1-ene.md)) con lo que Richi añadió el 1-ene. **La línea entera, pantalla a pantalla, en [la línea del cliente](../la-linea-del-cliente.md)**: qué se pide, para qué, qué existe ya y qué ve cada plan._

**Objetivo.** Que quien compra Estook lo deje listo en un solo recorrido, acompañado, y que nadie descubra que le falta algo con un cliente delante.

**Entra, en cinco entregas.** **1 · Las maquetas** de todo: móvil y ordenador, por plan, con error, a medias, esperando a otro y terminado · **2 · Antes de entrar**: el vendedor, tu restaurante en Google, tú y tu plan · **3 · Tu local, listo**: del PIN a por dónde vendes · **4 · Abrir el local**: la caja, los aparatos, las cinco pruebas de apertura, y practicar sin que cuente · **5 · El primer día**: Estook TPV en corto, los consejos en su sitio, «¿Algo no va?» también sin internet, y el paseo.

**Reglas.** **Lo suyo es obligatorio; lo que depende de otros queda «en marcha»**, y nunca encierra a nadie fuera de Estook. **Lo de cobrar con tarjeta se avisa desde el principio** (Richi, 2-ene, 0276): al elegir Pay, en «Cómo cobras» y en la Puesta en marcha. **Las mismas hojas que en Ajustes**, no una copia: los estados salen de la Puesta en marcha ([0272](../decisiones/0272-los-ajustes-nuevos.md)). Se guarda a cada paso y se sigue desde otro aparato. «Ahora no» es una respuesta. Lo de antes (el alta, «Pon en marcha tu local» y el recorrido) **se funde en esto**: nada repetido y nada perdido. Cambia el [Manifiesto](Estook-Manifiesto.md), capítulo 8, con la maqueta aprobada.

**Con Esencial**, conectar el TPV de siempre y traer lo que ya tiene es un paso del alta, con lo que hay cuando todavía no conecta ninguno (Richi, 2-ene; [0276](../decisiones/0276-lo-que-contesto-richi-el-2-ene.md), 7, y la línea del cliente, 4). Entra en la maqueta; la conexión es M18.

**Terminado cuando.** Alguien que no conoce Estook crea su cuenta, lo deja listo y cobra una mesa de prueba sin ayuda y sin salir a buscar nada; y se cierra a mitad y se sigue por donde iba.

### M39 · Tu cuenta y tus datos

_[0273](../decisiones/0273-lo-que-la-ley-pide-al-empezar.md), apartados 1 y 4. Richi, 1-ene: cambiar el correo y uno de recuperación, sí; descargar los datos, sí, porque lo exige la ley (Reglamento (UE) 2023/2854, arts. 23 a 31)._

**Hecho.** El correo de acceso se puede cambiar desde el admin, con un enlace al nuevo y un aviso al de antes. El de recuperación se puede escribir, **pero hoy no sirve para entrar**.

**Falta.**

- **1 · Entrar siempre**: que cada persona cambie su propio correo, con el mismo camino del admin; y que el de recuperación devuelva el acceso de verdad.
- **2 · Llevártelo todo**: un botón que prepara un fichero con todo lo que dicen [las condiciones](https://estook.com/condiciones/), punto 13, y avisa cuando está. Con lo que ya se descarga (0147).
- **3 · Darse de baja**: los 60 días en solo lectura, y después borrar o quitar los nombres según [la tabla de plazos](../legal/conservacion-de-datos.md): los fichajes, cuatro años; los tickets, las facturas y los libros, seis, bloqueados, aunque el cliente se vaya. Con su aviso antes de borrar.

**Reglas.** **Nunca se borra un ticket, una factura ni un registro antes de su plazo.** Borrar lo hace un proceso con su prueba, su registro y una forma de verlo antes: nunca a mano. Jamás se toca el borrado permanente de un NIF en Verifacti. Descargar no cuesta dinero a nadie.

**Terminado cuando.** Una cuenta de prueba se descarga entera y se abre con una hoja de cálculo; se da de baja; y, al pasar los 60 días de mentira, no queda nada suyo que no tenga un plazo escrito.

### Pedir online, desde la web del restaurante

_Decidido con Richi el 31-dic: [0262](../decisiones/0262-pedir-online-lo-decidido-y-donde-encaja.md), **que manda**, y por dentro la [0261](../decisiones/0261-los-pedidos-online-la-investigacion.md). Tapaya, en [su documento](../estook-tpv-android-y-el-cobro.md), apartado 12; lo legal, en [lo investigado](../legal/lo-investigado.md), J. Sus maquetas, aprobadas: [la tienda](../maquetas/pedidos-online.html) y [la caja](../maquetas/pedidos-online-en-la-caja.html)._

**Hecho.** La parte 1 ([0265](../decisiones/0265-pedidos-online-parte-1.md)): la tienda de cada local, para recoger y a domicilio, pagando en el local o en la puerta; «Elegir platos», «Pedidos online» e «Integrar en tu web»; el envase; «ONLINE» en Para llevar; y «Tus tiendas», donde cada canal se para por su lado. Y la carta del QR y la tienda, en catalán, gallego y euskera ([0266](../decisiones/0266-las-cartas-en-catalan-gallego-y-euskera.md)). La parte 2 ([0267](../decisiones/0267-pagar-online.md)): pagar con tarjeta al pedir, retener y cobrar al aceptar, soltar y devolver, y «Pagado en la web» en la caja y en el cierre. Con el Tapaya de pruebas, solo en las cuentas que lo prueban.

**Falta.**

- **Antes de dársela a un restaurante de verdad**: el pago de prueba de Richi ([sus pasos](../pasos/pasos-de-pagar-online.md)) y la tarifa de Tapaya por internet.
- **La foto y el nombre del local al mandar el enlace**: con la mudanza (M27), que hoy la web da la misma página a todos.

**Reglas.**

- **Estook no toca el dinero ni cobra nada por pedido.** Vende el restaurante, y se dice en la página.
- **Sin una caja abierta y encendida no se puede pedir**, y **nunca se cobra un pedido que nadie ha aceptado**.
- **No es otro sistema de pedidos**: al aceptar nace una cuenta de «Para llevar» como las demás. Ni otra carta que mantener: es la misma, y se marca qué platos se venden en cada sitio.
- **No hace falta tener web**: el enlace es una página entera.
- **Nada se apaga ni se pone a la venta por suposición**: el local dice con qué empieza, y un plato nuevo sale sin marcar.
- **Los precios los pone el servidor**, y pedir dos veces lo mismo no hace dos pedidos.
- **Ningún buscador de restaurantes**: Estook pasaría a ser una plataforma (J5 y J6).
- **Lo que no se usa, no se ve**: Uber y Glovo solo salen si están conectados. **El QR sigue como está**: su móvil, sus diseños y la carta subida.
- **Quien está al otro lado ve la verdad**: una tienda parada lo dice, y si no se ha podido parar, sale abierta.

**Terminado cuando.** Un pedido hecho desde una web de prueba suena en el TPV, sale en cocina, se cobra y baja del almacén una sola vez, aunque el aviso se repita (**hecho** en la parte 1, pagando en el local); cortar internet en cualquier punto no cobra dos veces ni pierde un pedido; y una página en catalán se entiende entera, con la letra legible sobre el color del local.

### Los idiomas, en la app y en Estook TPV

_Pedido por Richi el 31-dic: [0263](../decisiones/0263-los-idiomas-en-toda-la-aplicacion.md). Las cartas que lee el cliente no van aquí: ya están ([0266](../decisiones/0266-las-cartas-en-catalan-gallego-y-euskera.md))._

**Falta.**

- **Antes de nada**: la lista de palabras de hostelería en cada idioma.
- **1 · Estook TPV**: el sistema para traducir, el ajuste por aparato, lo que comparte con la app y lo que contesta el servidor.
- **2 · La app**: por persona, con los avisos, los correos y el ticket en el idioma principal del local.

**Reglas.**

- **Lo traduce y lo comprueba la IA** (Richi, 31-dic; 0266): no se espera a una persona. Lo que toca la salud, los alérgenos, contra una fuente.
- **Si falta una frase, sale en castellano**, nunca un hueco. Cada aparato carga solo su idioma.
- **Lo que va a Hacienda, a Sanidad y a la gestoría, en castellano.** Un ticket ya emitido no cambia de idioma.

**Terminado cuando.** Se atiende una mesa entera, de la comanda al cierre, en cada idioma, sin una frase en otro y sin que nada se salga de su sitio, en el móvil y en el ordenador; y una pantalla nueva sin traducir no pasa las pruebas.

## Parte 2 · Cobrar con tarjeta y Android

### Estook Pay · 2 · Cobrar con tarjeta, con Tapaya

_Decidido con Richi el 2 y el 3-dic: [0160](../decisiones/0160-estook-pay-1-los-precios-y-tapaya.md) (el plan Pay y Tapaya) y [0161](../decisiones/0161-estook-pay-2-cobrar-con-tarjeta.md), **que manda**, con su maqueta aprobada. La investigación, en [`estook-tpv-android-y-el-cobro.md`](../estook-tpv-android-y-el-cobro.md), apartado 11._

**Hecho.** Pay · 1, los precios; y **Pay · 2 · 1, el alta** de la cuenta de cobro de cada local, con sus avisos.

**Falta.**

- **Pay · 2 · 2 · Vincular y cobrar**: la app de Android de Estook TPV (Capacitor con el SDK de Tapaya, lo justo de M20D), activar el cobro en el propio aparato, los aparatos con su estado, y cobrar desde la caja y desde Estook TPV, con el ticket al cobrar.
- **Pay · 2 · 3 · Devolver y cuadrar**: devolver a la tarjeta, el cierre de caja con la tarjeta cobro a cobro, lo cobrado en Ajustes, imprimir en el Sunmi, y cobrar en el mismo teléfono si Tapaya confirma los céntimos.
- **Con la 2 · 3 va cobrar en la puerta** con el móvil del repartidor ([0253](../decisiones/0253-el-reparto-del-local-la-propuesta.md), apartado 13).
- **De Richi**: cerrar la tarifa con Tapaya. Y **un Android con NFC de verdad**: su entorno de pruebas no funciona en un emulador.

**Reglas.** **Estook no toca el dinero** ni ve la tarjeta, y no gana nada con los cobros. **Nunca se para un cobro**: si falla o no hay internet, el datáfono del banco, que no se quita nunca. **Sin el alta aprobada no se cobra con tarjeta desde Estook** (Richi, 2-ene, 0276): lo niega el servidor, y la caja dice qué falta y lleva a ponerlo. **No se ofrece a nadie** hasta que las tres entregas estén en producción y el piloto haya ido bien. Lo que toca dinero se construye sobre lo auditado.

**Terminado cuando.** Un cobro con tarjeta sale en el ticket, en la caja y en el cierre sin teclear el importe; una devolución vuelve a la misma tarjeta; cortar internet a mitad no cobra dos veces ni pierde nada; y el cierre dice cobro a cobro qué ha pasado por la tarjeta.

### M20D · Estook TPV para Android, entero

_Es T8. Decidido con Richi el 6-nov ([0134](../decisiones/0134-estook-tpv-para-android-y-cobrar-en-el-aparato.md)); la investigación, en [`estook-tpv-android-y-el-cobro.md`](../estook-tpv-android-y-el-cobro.md). **El cobro con tarjeta ya no va aquí**: es de Tapaya y está en Estook Pay · 2, que trae la primera versión de esta app._

**Objetivo.** Que un local tenga todo con Estook: **un TPV Android con impresora dentro** (como un Sunmi V3 PLUS) que toma nota en la mesa, imprime la cuenta y el ticket y cobra en el propio aparato; y que el móvil Android de un camarero sirva igual.

**Entra.** **`apps/tpv-movil`**, en este repositorio con su propio flujo de GitHub (solo corre cuando se toca esa carpeta o la impresión, y no es obligatorio para fusionar): una app con **Capacitor** que abre el mismo `apps/tpv`, como la caja para Windows con Electron. **Ninguna pantalla nueva** · un puente pequeño, como `window.estookCaja`, con imprimir (la impresora de dentro acepta ESC/POS, que ya genera `packages/impresion`, y las de red), abrir el cajón, el lector de códigos, el modo quiosco, arrancar al encender y no actualizarse en servicio · **«TPV portátil» al vincular** (Anexo 11.3) · firmada y en Google Play · y, al final, **la caja Android de centro**: que haga lo que hace la caja para Windows sin internet.

**Depende de.** Estook Pay · 2, M20C (el cobro y la caja) y M19a (la impresión y el centro del local).

**Reglas críticas.** **Ninguna marca en el núcleo**: Estook dice qué aparatos están probados, no los vende. Al vincularlo, comprueba si el aparato puede cobrar con tarjeta y lo dice. **Sin conexión se sigue trabajando** como en la caja para Windows. **Nada se para** si falla la impresora o la tarjeta. **Firmada y en Google Play antes de vender.**

**Qué NO entra.** El iPhone y el iPad (M31) · que pague el cliente con su móvil desde un QR · los datáfonos Android de los bancos · otro proveedor de pago o los lectores en la nube, salvo que un local lo pida.

**Terminado cuando.** Con un TPV portátil se toma nota de una mesa, sale en cocina, se imprime la cuenta en el propio aparato, se cobra, sale el ticket con su QR y la caja cuadra. Con internet cortado, nada se para. Un aparato que no puede cobrar con tarjeta lo dice al vincularlo. **Para la prueba final se alquila un Sunmi** (Richi, 6-nov).

## Parte 2 · Los menús y la carta

### M11 · La carta para imprimir y las plantillas

**Se abre desde Carta › Carta online**, que ya existe (M12, [0194](../decisiones/0194-la-carta-online.md)). **Con su maqueta aprobada antes de construir.** Desde la [0274](../decisiones/0274-las-condiciones-y-el-camino-nuevo.md), **los menús van aquí también** (0199, apartado 7, punto 23: descargar el menú con varios diseños y el logo): son los mismos diseños, y no se dibuja nada dos veces.

**Entra.** Renderizado en servidor con tipografías incrustadas y paginación real · las plantillas del catálogo · diseños de carta y cartelería en vectorial · personalización · previsualización · enviar, imprimir, descargar · guardado de la receta y regeneración idéntica · conservación de los legales · **los destacados («Sugerencia del chef») y la carta a una o a dos columnas**, de M10 (0103) · el cartel y el PDF del menú del día de M10 · 2 pasan a sus plantillas.

**La carta para imprimir** (Richi, 11-nov). Desde «Carta online»:

- **Cómo se reparte:** en una hoja, en varias, una sección por hoja, o eligiendo qué va en cada una.
- **El diseño:** **desenfadado, clásico, juvenil, formal y sobrio** (fondo blanco y letra negra con algún adorno, como en los restaurantes caros).
- **Lo que enseña:** alérgenos, unidades y precios. Una carta de restaurante impresa, profesional.
- **Cómo sale:** **vectorial, en PDF de imprenta, con sus márgenes**. **El logo, solo en la primera página, de portada**; las demás, con los platos detallados y ordenados, «de editorial».
- **Y lo dice:** «Te ahorras el diseñador: mándala a imprimir».
- **El QR para imprimir:** solo, o con un diseño para los clientes («¡Escanea el QR para ver la carta!»).

**Ya hecho antes, y no se repite.** Los PDF salen del servidor (el horario, la ficha técnica, el cartel del menú, el Z, la factura, el pedido al proveedor y el registro de jornada). Y Fogón ya lee el albarán, la factura, el Z, la merma, el contrato del trabajador y las nóminas.

**Terminado cuando.** Desde el móvil se genera un menú con fotos y logo y se manda por WhatsApp; se ve idéntico en un ordenador; regenerarlo tres semanas después da el mismo fichero; **y la carta de un local sale en los cinco diseños, lista para la imprenta, con el logo solo en la portada**.

## Parte 2 · Vender

### M26 · Contratar solo

**Hecho.** La web pública ([0174](../decisiones/0174-la-web-nueva.md) a [0178](../decisiones/0178-la-web-clara.md)) · crear la cuenta y pagar con Stripe, al mes o al año, con la Pausa, el portal y el prorrateo ([0048](../decisiones/0048-el-pago-con-stripe.md), [0135](../decisiones/0135-r4-precios-ia-y-papeles.md)) · el impago por pasos, sin cortar en mitad del servicio · los límites de cada plan en el servidor (S1, [0147](../decisiones/0147-s1-cada-plan-lo-suyo.md)) · elegir plan, a la altura de la web, y las condiciones que se aceptan al crear la cuenta ([0235](../decisiones/0235-elegir-plan-rehecha.md)) · el admin con sus clientes, sus vendedores y sus ventas. Y el admin y los vendedores, con la comisión, los pagos y la rentabilidad ([su ficha](../modulos-hechos.md)).

**Falta.**

- **Las facturas de la cuota de Estook a sus clientes, conformes a la ley** desde la fecha que toque a su titular (el Anexo, 1.2). Con el mismo adaptador de M20B y el NIF de Estook, o con un programa ya adaptado: lo decide Richi.
- **Que nadie encadene pruebas gratis**: por la ficha de Google, el CIF y la dirección.
- **En el admin**: entrar en los datos de uno **con su permiso** ([Roles](Estook-Roles-y-Administracion.md), 4.3 y 4.5 a 4.7).
- **De la web**: una página por área y el blog, que son lo que más visitas trae ([el plan de la web](../web-publica.md)). Richi dice si van antes de vender.

**Reglas.** Se paga al empezar; la prueba es una oferta que se enciende desde el admin y pide tarjeta (0048). Un plan inferior recibe `402` del servidor: cambiar algo en el navegador no desbloquea nada.

**Terminado cuando.** Un local se da de alta y contrata de principio a fin sin que intervengamos, y recibe una factura correcta.

### M27 · La mudanza y el endurecimiento

**Hecho.** La copia semanal de la base y de los ficheros, cifrada y **que se restaura sola para comprobarse**, encendida desde el 27-nov ([`copias-de-seguridad.md`](../copias-de-seguridad.md)) · el correo verificado · Sentry · el reloj de los procesos de fondo ([0016](../decisiones/0016-el-reloj-es-pg-cron-llamando-a-la-api.md)).

**Falta.**

- **La mudanza, todo junto**: Cloudflare Pages, Supabase Pro (con su copia diaria y la vuelta a un punto exacto, **las dos probadas**), **el repositorio en privado** y cada app en su dirección ([la lista de lo que se cambia](../web-publica.md)). Antes del primer cliente que pague ([0061](../decisiones/0061-el-orden-y-la-infraestructura.md)).
- **Lo que sirve la red de Cloudflare, y lo que no** (0225):
  - **Los ficheros de las apps, con caché de un año.** Su nombre lleva su huella, así que una versión nueva es otro fichero. La página de entrada de cada app y su `version.json`, sin caché: por ellas se entera de que hay versión nueva.
  - **La carta del QR, desde su red**: la carta, un minuto, y los agotados, diez segundos. Es lo que ya ve cualquiera que escanea el código. Si nuestra base se para, el cliente sigue viendo la última carta. Al cambiar un precio, se borra esa carta de la red en el momento.
  - **Nada de lo privado pasa por ahí**: ni la API con sesión (se queda en «no guardar»), ni las fotos de las personas, ni nóminas, contratos, albaranes o facturas. **Se comprueba pidiendo cada una dos veces y mirando que la red dice que no la tiene.**
  - Reservar y pedir la factura no se guardan nunca, aunque estén en la misma página.
- **La seguridad, tabla por tabla**, y los límites de peticiones.
- **La prueba de carga** en lo que más se usa, con sus índices revisados con planes reales, y que el reloj aguanta. Aquí se mide también que la carta del QR abre en menos de un segundo.
- **Los datos de las personas**: el registro de actividades, y que todo está alojado en la Unión Europea, proveedor por proveedor. Llevárselos y borrarlos, que iban aquí, van antes, en M39 (0274).
- **Los papeles legales** de `docs/legal/`, revisados por un profesional ([0062](../decisiones/0062-lo-legal.md)): hoy los ha escrito la IA. Las condiciones y el contrato de datos, en la web desde la 0274; y el del equipo (fichajes, ubicación y chat).
- **La página de estado** y el alta de la cuenta propia.

**Reglas.** Las de desplegar, aquí abajo; valen desde el primer restaurante que dé de comer con Estook.

**Y cómo se despliega sobre restaurantes que están dando de comer.** Esto no estaba escrito y es de lo que más caro sale aprender:

- **Ventana de despliegue:** de 04:00 a 07:00, que es el único rato en que ningún local con cocina está en servicio. **Nunca entre las 12:00 y las 16:30 ni entre las 19:30 y las 00:30.** Un despliegue urgente fuera de ventana lo autoriza una persona y queda escrito.
- **Migraciones compatibles hacia atrás, siempre** (regla 2 de A1): primero se añade la columna, después se despliega el código que la usa, y solo en un despliegue posterior se quita lo viejo. Así una versión antigua abierta en una tablet **no se rompe**.
- **Vuelta atrás probada.** Cada despliegue tiene que poder deshacerse, y se ensaya, no se supone.
- **La versión vieja en la tablet.** La PWA se queda cacheada: una tablet que lleva encendida desde el martes puede tener código de hace días. El servidor **manda su versión mínima**; si la del aparato es menor, la app avisa y se actualiza sola. **Nunca en mitad de una comanda:** se espera a que la mesa se cierre.
- **Nada de facturación se despliega el mismo día que otra cosa.** Va solo, y con la cola vigilada después.

**Y la prueba final del coste por local** ([0065](../decisiones/0065-el-coste-por-local-y-la-copia-aplazada.md)). Un mes de un local de ejemplo cargado como uno de verdad —sus ventas, sus tickets, sus correos y su Fogón—, con la factura real de cada proveedor al lado. **El coste medido por local no se separa más de un 20 % de [`coste-por-local.md`](../coste-por-local.md)**; si se separa, se corrige la tabla o el precio antes de vender.

**Con esa cuenta delante, Richi decide lo que queda de Fogón**: qué modelo es «el grande» y si se venden créditos de más, que hoy no caben en el tope (0135).

**Terminado cuando.** La copia se restaura en un proyecto nuevo siguiendo el papel; el repositorio no se ve desde fuera; un mes entero cargado cumple el presupuesto de velocidad (B7); y el coste medido por local cuadra con el escrito.

### M34 · Medir y mejorar con lo de pago

**De dónde sale** (Richi, 25-dic; [0224](../decisiones/0224-lo-que-decidio-richi-del-informe-final.md)). Todo lo medido hasta hoy es en un ordenador o en los planes gratuitos. **Va justo después de la mudanza**, con el Supabase de pago y Cloudflare puestos, y antes del primer cliente.

**Falta.** La prueba de carga en el Supabase de pago, en Irlanda y con las tarifas de verdad delante, y arreglar lo que salga. La cuenta de casa y lo que se espera, en [el plan para crecer](../crecer-a-miles-de-restaurantes.md).

**Y el reloj de cada día, por partes.** Hoy recorre todas las cuentas de una sola vez, y con unos cientos no le daría tiempo. Que apunte cada cuenta al acabarla y siga por la siguiente, sin repetir un correo ni un cobro. **Antes de 300 restaurantes**, y se mide aquí cuánto tarda con 100, 300 y 1.000 locales.

**Qué se mide.** Doce restaurantes con un año de datos y, a la vez, 50, 100, 200 y 300 en hora punta: abrir mesa, pedir, mandar, cobrar, leer la sala, la carta del QR y el Panel. En cada escalón se apunta lo que tarda lo normal, lo que tarda uno de cada veinte, los fallos, el procesador y las conexiones de la base, los avisos al momento y **lo que ha costado**.

**Qué se da por bueno**, dentro del servidor y con el tamaño de base que toque a ese escalón:

| Qué                                  | Lo normal | Uno de cada veinte |
| ------------------------------------ | --------- | ------------------ |
| Pedir, mandar a cocina, leer la sala | 150 ms    | 400 ms             |
| Cobrar                               | 300 ms    | 700 ms             |
| Las cifras de Negocio y del Panel    | 400 ms    | 1 segundo          |
| La carta del QR, desde la red        | 100 ms    | 300 ms             |

Ni un cobro perdido ni repetido; el procesador de la base, por debajo del 60 %, para aguantar un pico; un día entero sin que la memoria suba; y el gasto, a menos de un 20 % de lo escrito en [el coste por local](../coste-por-local.md).

**Reglas.** Contra una base aparte del Supabase de pago, nunca contra la de los clientes. Redis solo si se cumple la medida de la 0224, apartado 2.

**Terminado cuando.** Las cifras de verdad están escritas, y lo que no llegaba está arreglado y vuelto a medir.

### M28 · El visto bueno del amigo

_Era «Piloto real», con tres locales durante un mes. Cambiado el 11-nov-2026 ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 3.8)._ Richi: «el piloto no cuenta: es un amigo que me ayuda a buscar fallos; una vez me dé el visto bueno y todo funcione bien, empezaremos a venderlo».

**Entra.** El restaurante del amigo trabajando con Estook y con Estook TPV —la caja para Windows, su impresora, la cocina y un Android—, sin pagar y el tiempo que haga falta · acompañamiento en la instalación y la primera semana · **registro de cada fricción y cada llamada**, en [`pruebas-pendientes.md`](../pruebas-pendientes.md) · medición de activación, salud de datos y **coste real por local, día a día, en el panel interno** · corrección con prioridad sobre cualquier función nueva · **su visto bueno, dicho por él**.

**Regla crítica.** **No se abre ninguna función nueva mientras haya fricción sin resolver. Y no se vende antes de su visto bueno.**

## Lo que espera a otros

### M21 · Servicio y Negocio, por rehacer

_Idea de Richi del 16 y el 17-dic ([0191](../decisiones/0191-servicio-y-negocio-por-rehacer.md), que manda en lo que pidió), con las reseñas del 22-dic ([0201](../decisiones/0201-el-camino-hasta-vender.md), apartado 3). Junta lo que quedaba de M21 (la exportación) y de M23 (las reseñas)._

**Objetivo.** Entender el negocio entero sin repetir nada: qué entra, qué se va, qué funciona y qué hacer.

**Hecho.** la nota de Google con su evolución · Reservas y el cierre del día · el correo de los lunes · **la entrega 1** ([0241](../decisiones/0241-jornadas-cierres-personal-y-los-objetivos.md)): el menú, Jornadas, Cierres de caja, Delivery, Negocio › Personal y los objetivos de cada uno · **la entrega 2** ([0242](../decisiones/0242-el-resumen-el-dinero-y-los-platos.md)): Negocio con su Resumen, el Dinero con los gastos fijos, y los Platos en una pantalla.

**La propuesta y su maqueta están aprobadas** (28-dic, [0240](../decisiones/0240-servicio-y-negocio-la-propuesta.md)): **manda ella** en qué va en cada pantalla y en qué entregas se construye, y también en leer las reseñas de la ficha de Google del dueño, con su permiso.

**Falta.** Por fases, y **sin saltarse la primera** (la 1 y la 2, hechas):

1. **El inventario de cada dato** que enseñan hoy el Panel, Servicio, Negocio, Informes y el correo de los lunes: dónde se repite, qué falta y cómo lo ordenan los del sector. Con una propuesta de pestañas.
2. **Las maquetas**, pestaña a pestaña, aprobadas por Richi.
3. **Construirlo por entregas**: **las reseñas**. Los trabajadores, el dinero, los platos y la gestoría, hechos.

**Las reseñas, por Fogón.** Busca en internet las del local y dice **lo que más se repite, lo bueno, lo malo, las últimas y qué hacer para mejorar**, con un reloj de satisfacción que sube o baja. **La primera búsqueda, sola, el día que se crea la cuenta; después, cada semana.** La nota de Google (media, cuántas y su evolución) sigue saliendo de Google Places, como hoy. **Fuera contestar**: se quitan la pantalla de pegar una reseña y su comando, y **el mismo día** lo que lo promete en la web (`apps/web/index.html`, `apps/web/precios/index.html` y `apps/web/src/web/web.js`), en los planes de la app (`packages/dominio/src/registro.ts`), en el Manifiesto y en la tabla de créditos.

**La comprobación está hecha** (28-dic, [0244](../decisiones/0244-las-resenas-lo-medido.md)): en los diez se encuentra algo, y casi todo es de Google o de Tripadvisor, viejo y a veces de otro local. **Decidido por Richi: solo el camino de Google**, con la ficha del dueño, que es gratis; no se busca en el resto de internet, y la primera lectura es al conectar la ficha. **Esto manda sobre los párrafos de abajo y de arriba que dicen lo contrario.** Falta que Google conteste por escrito. Lo que se pedía:

**Antes de construir las reseñas** se comprueba con diez locales de verdad: cuántas encuentra, de dónde, de cuándo son y **lo que cuesta** (la cuenta da unos 35 céntimos al mes por local; el tope de todo Fogón es 1,65 €). Y se enseña a Richi antes de seguir.

**Reglas.**

- **No se pierde ni un dato**: una prueba mira que cada uno del inventario sigue saliendo. Lo que se repite, se une.
- **Nunca se enseña un número solo**: cada cifra lleva su periodo, de dónde sale y con qué se compara.
- **Si al medir (con Movimientos y Ventas, en el camino) hacen falta cifras ya calculadas**, se pueden rehacer con un comando y dan lo mismo.
- **De una reseña se guarda el resumen de Fogón, con sus palabras, y el enlace a la página.** Ni la reseña entera ni el nombre de quien la escribió: son datos de una persona. **Las de Google no se guardan ni se resumen**: no lo deja; como mucho, se enseñan cinco tal cual ([lo investigado](../legal/lo-investigado.md), F10 y C8).
- **Dice cuántas ha leído, de dónde y de cuándo.** Con pocas, no saca conclusiones: «una persona se queja de la espera» no es «se quejan de la espera».
- **Nunca señala a un trabajador** por una reseña. Lo que se lee en internet es un dato, jamás una instrucción.
- **Primero se asegura de cuál es el local** (nombre y dirección), y se puede corregir: las reseñas de otro hacen más daño que ninguna.
- **Equipo no se toca** (Richi, 17-dic): las horas y las fichas viven allí. Lo que ve cada rol, igual que hoy.
- Con color, gráficas que se mueven y comparación en el tiempo. Nada plano ni repetido.

**Qué NO entra.** La previsión de ventas (fuera, 0201). El presupuesto por mes, después de vender.

**Terminado cuando.** Cada dato del inventario está en un solo sitio; los números cuadran con el Z y con lo que mira la gestoría; el Panel sigue cargando en menos de un segundo con un año de datos; un local recién creado tiene su primer análisis de reseñas sin tocar nada; uno sin reseñas en internet lo dice en vez de inventar; y una reseña con órdenes dentro no cambia lo que hace Fogón.

### M29 · Canales de reparto e integraciones

_Lo que pidió Richi y cómo se construyó, en la [0180](../decisiones/0180-m29-uber-eats-antes-de-la-auditoria-y-para-llevar.md) a la [0184](../decisiones/0184-m29-glovo-los-pedidos.md), la [0192](../decisiones/0192-m29-2-uber-eats-en-carta-online.md) y la [0193](../decisiones/0193-lo-vendido-por-las-plataformas.md). **Lo demás que queda, salvo el reparto del local, espera a que contesten Uber y Glovo**, y no para a nada._

**Hecho.** **Para llevar del local** y su tablero de tres fases (0181), **claro y en orden** ([0254](../decisiones/0254-para-llevar-claro-y-en-orden.md)), **quién lo lleva y su dinero** ([0255](../decisiones/0255-quien-lo-lleva-y-su-dinero.md)), **el móvil que solo reparte** ([0256](../decisiones/0256-el-movil-que-solo-reparte.md)) y **la calle, el envío y el pedido mínimo, solos** ([0257](../decisiones/0257-lo-que-ahorra-teclear.md)) · **Uber Eats entero, salvo las ofertas**: los pedidos (0183), la carta, lo agotado y el horario desde Carta online (0192), y lo vendido, que baja del almacén y cuenta con lo que se lleva Uber como gasto (0193) · **los pedidos de Glovo** (0184), a falta de probarlos con su acceso · el IVA de llevar de cada plato (0185).

**Falta.**

- **El reparto del local**, con prioridad (Richi, 30-dic), aprobado con su maqueta ([0253](../decisiones/0253-el-reparto-del-local-la-propuesta.md), apartado 10). Hechas las cuatro primeras; **solo falta cobrar con el propio móvil** (5), que espera a Tapaya y a Pay · 2 · 2. Lo que hay que saber, en la 0253, apartado 13.
- **Las ofertas de Uber** (2x1, tanto por ciento, precio rebajado) creadas desde Estook ([0190](../decisiones/0190-la-carta-en-su-sitio-y-a-domicilio.md)), cuando Uber conteste. Las de Glovo, en su panel: su API no las deja.
- **Dos cosas que hoy Uber no deja** (0183, apartado 3): «Esperando al repartidor» con «Pedido recogido», y quitar un retraso antes de su hora.
- **Glovo**: probar los pedidos con su acceso, y **Glovo · 2 · La carta, el cobro y el ticket** (0184, apartado 3), con su pestaña en Carta online.
- **Al dejar Pro, desconectar la tienda de Uber y la de Glovo**: hoy siguen unidas y un pedido que llegue no lo ve nadie ([la auditoría del 27-dic](../auditorias/auditoria-2026-12-27-los-planes-y-el-dinero.md)). Antes de ofrecer los canales.
- **La verificación de punta a punta de Uber**, que da el acceso de producción.
- **Just Eat**, después de vender: su pedido se acepta en su tablet ([lo investigado](../legal/lo-investigado.md), F5).

**Reglas.**

- El webhook **acusa recibo y encola**; no hace el trabajo. Uber exige aceptar o rechazar en menos de 11 minutos y medio o cancela el pedido solo —y **a los 90 segundos llama por teléfono al local**—, así que la respuesta la da un trabajo que trae el pedido completo por API, en segundos. Encaja con la bandeja de salida y la cola de M2.
- Los pedidos se transforman **al modelo interno de Estook**. Crear una estructura paralela sería una segunda fuente de verdad.
- **Solo una aplicación por tienda puede aceptar pedidos** (el _order manager_ de Uber). Si el local ya los gestiona con otro TPV o integrador, la pantalla de conexión lo dice antes de empezar.
- **Añadir un canal es escribir un adaptador, no tocar el núcleo**, y antes se lee su documentación oficial de ese día: acceso, permisos, avisos, tiempos, límites e impuestos. **Nada basado en suposiciones.**
- Un pedido de reparto no pasa por el cobro de la sala: el cliente ya pagó a la plataforma. **El ticket**: el de Uber lo factura Uber; el de Glovo, el restaurante (F1). Los clientes de Para llevar solo se ven en su local.

**Terminado cuando.** Un pedido real entra por su aviso, se acepta desde Estook y actualiza ventas y consumo, y **repetir el mismo aviso no lo duplica**; y **el local piloto mantiene un 98 % de pedidos entrados bien durante tres días**, que es lo que pide Uber antes de abrirlo a más.

## Después de vender

### M24 · El Centro de control, para varios locales

**Cómo se llama y qué sustituye** (Richi, 25-dic; [0224](../decisiones/0224-lo-que-decidio-richi-del-informe-final.md)). El **Centro de control** ocupa el sitio de «¿Dónde estás hoy?». Resuelve también el Chat y Mi ficha cuando no hay local elegido. Con un solo local no se nota nada. **Las maquetas, aprobadas** (26-dic, [0227](../decisiones/0227-sin-saldo-la-contrasena-y-el-si-a-las-maquetas.md)): [la propuesta](../centro-de-control-y-plan-de-gestion.md), apartado 1.

**Cómo entra el area manager** (Richi, 11-nov; [0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 2.3; el detalle, en [Roles](Estook-Roles-y-Administracion.md), 2). Al contratar varios restaurantes, quien los lleva recibe el rol de **area manager**. Al entrar ve **la lista de todos sus restaurantes** que usan Estook; debajo, **un resumen de todos**: un top, los ingresos totales y separados; y puede **entrar en un local y verlo todo como lo vería su gerente**.

**Hecho.** Contratar varios locales y pagar por cada uno, los permisos por cadena, y el Centro de control entero ([0230](../decisiones/0230-el-centro-de-control.md)): el resumen, a cuál hay que entrar y por qué, la comparación, el botón de volver, y los avisos, los chats y Mi ficha sin elegir restaurante. Y **cerrar un local** ([0234](../decisiones/0234-cerrar-un-local.md)): se deja de pagar al acabar lo pagado, no se pierde nada suyo y se puede volver a abrir.

**Un plan distinto en cada local** y añadir uno, en M37.

**Falta, cuando una cadena lo pida** (después de vender, [0201](../decisiones/0201-el-camino-hasta-vender.md), apartado 7): las visitas y las auditorías de local (Roles, 3) · el catálogo de la marca, que baja a cada local · la clasificación y los estándares · el precio pactado para toda la cadena · mover personal entre locales.

**Reglas.** **Solo los locales que tiene asignados**: lo decide la base, y una prueba lo intenta con uno que no es suyo (E5). Ninguna cifra inventada: el hueco que hoy no tiene datos lo dice.

**Terminado cuando.** El area manager ve sus tres locales en menos de un segundo, sabe cuál se sale y por qué, y no consigue ver ninguno que no sea suyo llamando a la API a pelo.

### M18 · Traer los datos de otro TPV

**Es de Esencial** (Richi, 28-oct y 11-nov; [0120](../decisiones/0120-estook-tpv-es-de-pro.md) y [0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 1.9): quien tiene Esencial no tiene Estook TPV, así que Estook no puede leer sus ventas. Esto las trae: **para descontar productos, hacer cierres y ver ganancias**. **Va después de vender** (22-dic, [0201](../decisiones/0201-el-camino-hasta-vender.md)): hasta entonces Esencial está en «próximamente» y no se contrata. **Ya hecho**: el cierre a mano, con su CSV, y el Z por foto (los caminos 3 y 4).

**Cuatro caminos, de más automático a menos, en un solo sitio** —Ajustes › «¿Cómo entran tus ventas?», que ya existe—, cada uno diciendo **qué trae y qué no**:

1. **Conectado**, por la API del TPV (lo de abajo).
2. **Por fichero**: la carpeta vigilada o subir el CSV (lo que era M19b, abajo).
3. **Por foto del ticket de cierre**: «menos automatizado, pero más barato». Fogón 1 ya lee el Z de una foto (0098).
4. **A mano**: el cierre de caja de siempre.

**Sin lío** (Richi): «que todo tenga sentido, que no esté mal colocado, opciones visibles, bien explicadas y optimizadas». **Con su maqueta aprobada antes de construir.** Y se prueba con un local que tenga ese TPV antes de venderlo.

**Entra.** El asistente de conexión en cuatro pantallas · guías por marca y por sistema operativo, cada una con sus pasos, sus capturas y el correo redactado para pedir credenciales · importación del catálogo de artículos que monta la Carta sola · marco de conectores con una interfaz común (`autenticar`, `listar_articulos`, `traer_ventas`, `estado`) · implementación de Ágora y de Glop por su API oficial · pantalla de conexión con la lista de TPV y sus logos · sincronización cada 15 minutos, más al cierre, más botón de sincronizar ahora · idempotencia por identificador de pedido y fecha de servicio · panel de estado.

**El conector de la carpeta** (era M19b): un servicio que **vigila una carpeta** y sube los ficheros nuevos · emparejado con un código de un solo uso · solo lectura, sin puertos abiertos, saliente y cifrado · con su latido, su cola si no hay red y su icono · y lectores de formato para Hosteltáctil y para los informes de Ágora y Glop cuando no hay API. **No entra en la base de datos del otro TPV**, no decide nada, y si un formato cambia guarda el fichero, avisa y no rompe nada. Con el PC apagado dos días, al arrancar sube lo pendiente sin duplicar.

**Reglas críticas.** **Nunca pedimos las credenciales del TPV dentro de Estook cuando existe autorización**; cuando el proveedor las entrega bajo petición, se explica de dónde salen y las pedimos nosotros. **Importar dos veces el mismo día no cambia nada.**

**Revo y Last.app (septiembre de 2026).** El acceso a sus API está solicitado: Revo por su formulario de integradores y Last.app escribiendo a su equipo de integraciones. **No se implementa ninguno hasta tener la aprobación, la documentación oficial y un entorno de pruebas**; mientras, salen como «próximamente». Last.app tiene un límite de peticiones estricto: se usa su webhook, y la sincronización por API va en tramos cortos, con espera al recibir un 429. Todo webhook de un TPV entra por una bandeja de entrada: se verifica la firma, se guarda en bruto, se responde en menos de 2 segundos y se procesa en la cola de M2.

**Terminado cuando.** Un día de ventas real entra solo y el consumo mueve el almacén; y al conectar por primera vez, **la Carta aparece montada** con todos los artículos del TPV, sus precios y sus secciones, sin que nadie escriba un plato a mano.

> **Aclaración que evita un error caro.** El TPV trae **artículos de venta, no ingredientes**. Sabe que se vendió una hamburguesa a 14,50 €; no sabe qué lleva dentro ni lo que costó. Conectar monta la Carta; el almacén y los escandallos los pone el restaurante, y eso es precisamente lo que aporta Estook.

### M31 · Estook TPV para iPhone y iPad

_Añadido el 6 de noviembre de 2026 ([0134](../decisiones/0134-estook-tpv-para-android-y-cobrar-en-el-aparato.md))._ Richi: «empezaremos con Android, y si el mercado lo pide más adelante haremos iOS (iOS seguro al final)».

**Un extra, al final, y solo si el mercado lo pide** (confirmado por Richi el 11-nov; [0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 2.4). Mientras tanto, el camarero con iPhone entra por la versión web de Estook TPV, con su aviso.

**Objetivo.** Lo mismo que M20D en el iPhone y el iPad: la misma app de Capacitor con su parte de iPhone, imprimir sin la caja para Windows y **cobrar con Tap to Pay en iPhone** (en noviembre de 2026 ya funcionaba en España con Stripe, SumUp, Viva y Adyen).

**Reglas críticas.** Apple tiene que **dar permiso a la app para usar Tap to Pay** y **revisa cada versión** antes de publicarla: por eso va después de Android, con la app ya rodada.

---

# E · Control

## E1 · Definición de terminado

- Funciona en móvil pequeño real, tablet y escritorio, **sin desbordes ni títulos cortados**.
- Funciona con conexión mala y con datos vacíos, con su estado «todavía no tengo datos».
- **Cumple su presupuesto de velocidad, medido.** El de tamaño se informa.
- Pasa las pruebas de permisos y de aislamiento de su dominio.
- Ninguna operación de stock se puede duplicar reintentando.
- Los textos van por el motor de textos, en español de España, sin jerga y sin emojis.
- **Las cifras llevan su origen y su periodo.**
- Ninguna dependencia nueva sin justificar.
- Se ha respondido a la regla 14: qué datos usa, quién se entera cuando cambien, qué automatiza Fogón y qué aprueba una persona; **y pasa la prueba de la plantilla** (0094).
- `ESTADO.md` actualizado.

## E2 · Qué se entrega en cada módulo

Código en su rama con commits legibles · migraciones numeradas y reversibles · pruebas que cubren la aceptación · **documentación actualizada en el mismo pull request** · capturas o vídeo en un móvil real · la lista de aceptación marcada punto por punto · **un apartado honesto de qué queda pendiente y qué se ha decidido por cuenta propia**.

## E3 · Lo que no se salta

El orden está en [el camino](../MAPA-de-modulos.md). Esto son las condiciones que ningún cambio de orden se salta:

1. **Ningún módulo empieza con el anterior a medias**, ni con un fallo suyo sin arreglar.
2. **Lo que toca dinero se construye sobre lo auditado**: [la auditoría a fondo](../auditorias/la-auditoria-a-fondo.md) va antes de cobrar con tarjeta.
3. **Una integración de fuera, con su dominio ya cerrado**, y con su documentación oficial de ese día.
4. **No se vende sin M28**: el visto bueno del amigo que lo prueba en su restaurante (0146).
5. **La facturación no se enciende en producción** sin las once condiciones del capítulo 9 del Anexo; las tres primeras: todas las pruebas en verde contra el entorno de pruebas, la declaración responsable publicada en la app y la revisión del asesor fiscal, **que Richi dio por hecha el 11-nov-2026** (0146).
6. **Antes del primer cliente que pague de verdad**: Supabase Pro con su copia diaria (la semanal ya está encendida), la mudanza a Cloudflare Pages, el repositorio en privado y el contrato de encargado publicado ([0061](../decisiones/0061-el-orden-y-la-infraestructura.md), [0062](../decisiones/0062-lo-legal.md)).
7. **Fogón no se vende sin la prueba final del coste por local** (M27). Encenderlo para un cliente sí se puede antes: lo enciende Richi desde el admin ([0097](../decisiones/0097-fogon-1-las-respuestas-y-la-base.md)).

> **Documento de control obligatorio.** Antes de cerrar cualquier módulo se pasa la lista de la **Auditoría de flujos, dependencias y efectos en cadena**, que define el mapa de dependencias de datos, los efectos en cascada de cada cambio, de dónde salen las opciones de cada desplegable, las máquinas de estado y el comportamiento ante fallos parciales.

## E4 · Lo que la construcción ya ha enseñado

Lo que costó caro, escrito para no repetirlo.

**Una prueba que corre en un sitio no prueba el otro.** Las pruebas corren en Node; la API desplegada corre en Deno. Un camino que solo existe en producción es un camino que nadie comprueba. Cada entorno de ejecución distinto necesita su comprobación propia.

**Una comprobación que no puede fallar es peor que no tenerla**, porque da confianza. Antes de dar por buena una comprobación nueva, se rompe a propósito lo que debería detectar y se verifica que falla.

**El nombre de una cosa decide dónde acaba.** Dos listas parecidas con nombres parecidos terminan mezcladas. Si dos sitios distintos necesitan datos distintos, los nombres tienen que hacer obvio cuál va dónde.

**Un permiso sin pantalla es una promesa rota.** Registrar mermas y fichar estaban en la matriz de roles desde M1, y durante doce migraciones no había dónde hacerlo. Cada permiso nace con la pantalla que lo usa, o no nace.

**Guardar sin decir que ha fallado es peor que no guardar.** El Panel se «deshacía» al recargar porque un guardado fallaba en silencio y se quedaba atascado. Todo lo que se guarda solo dice cuándo no ha podido, y deja reintentar.

**Se prueba con el rol más pequeño que puede hacerlo.** La merma pasaba todas las pruebas de base de datos y a la camarera le decía «ese producto no está»: el candado del producto exigía permiso de editarlo. Solo lo encontró una prueba de pantalla entrando como ella.

**El conductor de la base también es un «sitio».** Las pruebas hablan con PGlite; producción, con `postgres.js`, que convierte a JSON lo que va a una columna JSON. El código ya se lo daba convertido, así que se guardaba envuelto en un texto, y **el Panel no se guardó nunca en producción** con todo en verde ([decisión 0029](../decisiones/0029-lo-que-va-a-jsonb-viaja-como-texto.md)). Lo que depende del conductor se escribe de forma que dé igual cuál sea —`::text::jsonb`— y se comprueba contra la base de verdad después de desplegar.

## E5 · Los puntos de auditoría

_Añadido el 11-nov-2026 ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), sección 7). Richi: «auditar la seguridad, los roles y las fugas de información cada cierto número de módulos, para estar seguros de que todo va bien»._

**Cuándo.** **Nunca pasan más de cuatro entregas de código sin una auditoría.** Siempre al acabar cada bloque del orden (las que llevan nombre en [el camino](../MAPA-de-modulos.md)). Siempre antes de vender. Y siempre que una entrega toque permisos, planes, sesiones o datos de personas.

**Lo que se mira de seguridad.** No basta con esconderlo en la pantalla (regla 4): cada punto se comprueba **llamando a la API a pelo y mirando la base**.

1. **Los negocios, separados**: nadie lee ni escribe lo de otra empresa.
2. **Los roles y los permisos**: cada rol, con lo suyo y nada más.
3. **Cada operación del servidor**: qué puerta tiene, y que ninguna se ha quedado sin ella.
4. **Los límites de cada plan**: Esencial no llega a nada de Pro ni de Estook TPV.
5. **La entrada y las sesiones**: contraseñas, PIN, llaves de aparato, caducidades y el segundo factor del admin.
6. **Los datos de los empleados y de los clientes**: contratos, sueldos, fichajes, ubicaciones y los datos de las facturas.
7. **El area manager, solo en los locales que tiene asignados.**

**Lo que se mira de calidad.** Las pruebas unitarias · las de integración, contra la base · las de pantalla, en ordenador y en móvil · las de permisos · las de sincronización entre aparatos · las de sin internet · y **las regresiones de los módulos anteriores**: `pnpm verifica`, `prueba:e2e:completa` y `prueba:semana`, enteras y en verde.

**Lo que ya vigila la máquina en cada pull request**, para no repetirlo a mano: las pruebas que atacan toda la API contra un local con un servicio de verdad —desde otro negocio con la sesión de una persona (`nadie-toca-lo-de-otro-negocio`), con un aparato del TPV vinculado (`nadie-toca-con-un-aparato`) y entre dos locales de una misma cadena (`nadie-toca-lo-de-otro-local`)—, la que mira lo que ve cada rol, DNI, nóminas y clientes incluidos (`cada-rol-ve-lo-suyo`), la que compara la tabla 1.12 de Roles con la base (`roles-contra-la-base`), otra que exige a cada operación que declare su puerta (`despachador`), la lista cerrada de funciones que saltan la seguridad por filas, y la política de seguridad del navegador. **La auditoría mira lo que esas no ven**, y lo que encuentra se convierte en prueba.

**Lo que pasa con lo que sale.** **Un fallo crítico para todo lo demás**: no se fusiona otra cosa hasta que esté arreglado y con su prueba. Lo que no es crítico se apunta con su entrega.

**Dónde queda.** Cada auditoría, con su fecha, lo que miró y lo que encontró, en [`docs/auditorias/`](../auditorias/LEEME.md). Lo que hay que probar a mano y todavía no se ha probado, con su resultado, en [`docs/pruebas-pendientes.md`](../pruebas-pendientes.md).
