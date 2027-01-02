# Estook · lo primero de cada chat

> Este fichero **se lee solo** al empezar cada conversación de la IA, en las dos cuentas. Son las
> reglas que no cambian y dónde está cada cosa. **Es corto a propósito** (lo vigila una prueba): lo que
> pasa hoy está en [`ESTADO.md`](ESTADO.md), y cada carpeta grande tiene su `CLAUDE.md` con lo suyo
> (`apps/tpv`, `servidor`, `base-de-datos`). Por qué es así: [0182](docs/decisiones/0182-claude-md-y-un-estado-ligero.md).

## Al empezar

1. **Lee [`ESTADO.md`](ESTADO.md) entero**: qué está a medias, en qué rama, qué espera de Richi y lo siguiente.
2. **Mira el repositorio**: `git status`, `git branch --show-current`, `git fetch` y los pull requests abiertos. Si hay cambios sin guardar o una rama a medias, **no se borra, no se deshace y no se cambia de rama encima**: se pregunta a Richi. Lo que ESTADO da por pendiente de Richi puede estar ya hecho: se mira (`.\estook.cmd bd:comprobar`, `bd:comprobar-api`) antes de pedírselo.
3. **Dile a Richi dónde estamos y qué vas a hacer** antes de tocar código.
4. **Lee solo lo que pide la tarea** (los dos últimos apartados). No hace falta leerlo todo.

Trabajan **dos cuentas de la IA por turnos, nunca a la vez**, en el mismo ordenador y la misma carpeta. Comparten las notas de memoria de la IA, pero **una regla que sirve siempre va aquí, en el repositorio**: las notas no se revisan en un pull request, no viajan con el proyecto y de ellas solo se carga el índice.

## Richi y cómo hablarle

- Richi es el dueño de Estook y no es programador. **IKATZ** y **Pizzeriacazzo** son cuentas suyas de prueba.
- **Todo en castellano de España**: el chat, los pasos, los documentos, los commits y los textos del código.
- **Muy claro y sin dar nada por sabido.** Ante una duda de producto: qué es y de dónde sale, qué hay hecho, un ejemplo de restaurante, las opciones y una recomendación. **Lo lógico no se pregunta**: se hace como las empresas del sector y se explica.
- **Al cerrar, siempre**: un resumen corto, lo que necesitas de él y **sus pasos numerados** (qué hacer, dónde, qué debe salir y qué hacer si falla). Sus comandos, en PowerShell y **uno por bloque** (no entiende `&&`): `git checkout main`, `git pull` y `.\estook.cmd bd:migrar`. **Él fusiona y despliega** en GitHub.

## Lo que no se rompe

1. **Estook va a ser productor de un sistema de facturación**: nada de facturación llega a producción sin las once condiciones del Anexo (capítulo 9). **Un ticket o una factura emitidos no se tocan**: se corrigen con otro documento. **Jamás se toca el borrado permanente de un NIF en Verifacti.**
2. **Estook nunca tiene el dinero del local**, ni es entidad de pago, ni cobra comisión por cobro.
3. **Los datos de una empresa no los ve otra jamás**, y lo que un plan no lleva lo niegan el servidor y la base, no solo la pantalla.
4. **No se inventa** ni un campo ni un endpoint de fuera (primero su documentación oficial; lo marcado [VERIFICAR] no se programa), ni un límite legal: **sin asesor, la ley se busca en la fuente oficial**, se cita y lo dudoso se pregunta.
5. **El repositorio es público**: ni datos personales ni nada que abra una puerta. **Las claves nunca por el chat**: van a los secretos y aquí solo su nombre ([`config/claves.md`](config/claves.md)). El correo de los clientes es `info@estook.com`; no se inventan datos de contacto.
6. **Sin suposiciones** (Plan, A1): una pantalla nueva lleva **su maqueta aprobada antes del código** y se construye **igual que ella**; **no se cambia lo aprobado sin preguntar**; **rediseñar no cambia lo que hace**; **lo que falla se arregla, no se quita**; no se rehace código por iniciativa propia; lo decidido no se reabre.
7. **Lo más sencillo gana**: un botón principal y lo demás plegado, poco texto, aspecto moderno con color (nada gris ni plano), maquetas profesionales, igual que la maqueta y simétrico (se comparan lado a lado). **Los textos dicen qué es**, como una empresa seria («Pedido recogido», nunca «Ya lo recogió»), y **nada se sale de su sitio en ningún ancho**: se mide antes de enseñarlo. **La velocidad manda sobre el tamaño. No se generaliza el negocio**: lo de cada local no se supone.
8. **En servicio nada para a la cocina** (ni PIN ni pasos de más). Estook es **un compañero, no un policía**: sin trabajo nuevo para la plantilla, y **nadie espera a un servicio de fuera** con un cliente delante ([0214](docs/decisiones/0214-el-ticket-nada-mas-cobrar.md)).
9. **Cada tema vive en un solo documento** y los demás enlazan; **el orden, solo en [el camino](docs/MAPA-de-modulos.md)**; lo que falta de cada módulo, en su ficha del Plan (parte D), y lo hecho, en [las suyas](docs/modulos-hechos.md). Un maestro no frena el producto: se propone lo mejor y se cambia con su decisión.
10. **Nunca se da nada por hecho** (Richi, 1-ene): **se comprueba, se busca o se le pregunta**; «un mínimo detalle es una cagada enorme» ([0270](docs/decisiones/0270-la-pausa-del-1-ene.md)). Ni en el chat ni en un documento se dice algo que no se ha mirado, y **un paso para él se comprueba antes de dárselo**: que la pantalla y el botón existen, y que se puede hacer.
    **Y el efecto rebote** ([0186](docs/decisiones/0186-tres-fallos-ocultos-y-el-efecto-rebote.md)): al tocar algo, se busca **todo lo que lo lee o depende
    de ello** y se mira; no basta con que lo tocado funcione. Lo mirado va en el PR.
11. **Sin marcas de IA** (Richi, 22-dic): nada de «generado por», firmas ni marcas de agua de una IA, **ni en el código, ni en los comentarios, ni en los commits, ni en los pull requests** (sin `Co-Authored-By` ni pie). Lo vigila una prueba. Nombrar el servicio que usa Fogón no es una marca.
12. **Una auditoría cada cuatro entregas de código** (Plan, E5). **Hoy todo es de prueba y no hay ningún cliente.** Con todo listo, el piloto con su amigo en Giulietta (M28): impresoras, cajones, cortes de internet, pagos, todo. **No se vende nada** antes de que esté al 100 % y él dé su visto bueno.

## Cómo se trabaja

- **Una rama por entrega y un pull request.** `main` está protegida: **nada entra sin PR**, ni un `.md`.
- **`git branch --show-current` antes de cada commit**: Richi hace `checkout` y `pull` en esta misma carpeta.
- **`git add` fichero a fichero**, nunca una carpeta.
- **No se tocan** `.claude/`, las carpetas `capturas-*`, `pruebas/e2e/capturas-del-repaso-temporal.spec.ts`, `pruebas/capturas-movil-temporal.mjs` ni `C:\Users\rixy-\estook-repaso`.
- **Primero fusionar, después migrar, después desplegar.** La API puede desplegarse antes que la migración: lo de siempre no debe fallar sin la tabla nueva (lección 225).
- **Antes de abrir la PR**: `pnpm tipos`, `pnpm lint`, `pnpm dependencias`, `pnpm grafo`, Prettier de los ficheros de la rama, los textos (`node --experimental-strip-types herramientas/revisa-textos.mjs`) y **`npx vitest run` entero**. Si se toca una pantalla, **todas las e2e del escritorio** con las apps construidas contra la API de pruebas (`pnpm prueba:e2e:completa`, o `VITE_API_URL=http://localhost:5177/api` y `npx playwright test --project=escritorio`), y las suyas también en el móvil (`--project=movil-pequeno`). **Nunca vitest y las e2e a la vez**; una API vieja en el puerto 5177 se para antes. Solo pueden quedar en rojo las fotos de `capturas.spec.ts`: GitHub las sube solas (lección 265).
- **Al cambiar un texto de pantalla**, se busca en `pruebas/` por sus primeras palabras.
- **GitHub entero en verde**: `Calidad`, `Construccion y presupuestos` y `Migraciones reversibles`, las tres obligatorias. **Nunca se añade `Construir` ni `Publicar`** a las obligatorias. Las máquinas, fijas en Ubuntu 24.
- **Una lección se convierte en prueba**, y una prueba nueva se ve fallar con el arreglo quitado.
- **Cuidado con las herramientas**: escribir un fichero pisa sin avisar (mira antes si existe); en Git Bash, un heredoc sin comillas se come las barras invertidas.

**Los documentos, en el mismo pull request** (Plan, A2): `ESTADO.md` siempre; una decisión nueva en `docs/decisiones/` con su línea en el `LEEME`; el maestro y `docs/maestros/CAMBIOS.md`; [el camino](docs/MAPA-de-modulos.md) si cambia qué queda; al cerrar una entrega, **su fila sale del camino y su ficha pasa del Plan a [las hechas](docs/modulos-hechos.md)**, [la historia](docs/historia-de-los-modulos.md) y [lo que decidió la IA](docs/lo-que-decidio-la-ia.md); los pasos de Richi en `docs/pasos/` con su fila en [las pruebas pendientes](docs/pruebas-pendientes.md); [lo que hay en la app](docs/lo-que-hay-en-la-app.md) si cambia; y **este fichero, si cambia una regla**.

**Al salir, o con poco límite**: todo en un commit **subido a su rama, sin fusionar**, y ESTADO (apartado 0) dice exactamente qué falta y en qué fichero. **ESTADO no crece**: lo que pasa a ser pasado sale de él (a la historia de los módulos o a lo que hay en la app).

## Leer sin gastar

- **Los maestros no se leen enteros** (el Anexo pesa 234 KB, el Manifiesto 141 KB y el Plan 90 KB): se buscan sus títulos y se lee la sección que toca. Igual las lecciones, la historia, lo que decidió la IA y las pruebas pendientes: **se busca por tema**.
- **Las decisiones**: el [`LEEME`](docs/decisiones/LEEME.md) resume cada una en una fila; se abre entera solo la de lo que se toca.

## Según lo que toque hacer

- **Construir una entrega**: su fila del [camino](docs/MAPA-de-modulos.md) → su ficha del Plan (parte D) → su decisión y su maqueta aprobada → las secciones de la Arquitectura y del Anexo que toque → el `CLAUDE.md` de la carpeta → la [plantilla de tarea](docs/plantilla-tarea.md). Una pantalla sin maqueta aprobada no se programa: primero la maqueta.
- **Cambiar algo ya hecho**: [su ficha](docs/modulos-hechos.md) (las reglas que no se rompen), la decisión que lo hizo y [lo que decidió la IA](docs/lo-que-decidio-la-ia.md); lo aprobado no se cambia sin preguntar, y el cambio lleva su decisión.
- **Arreglar un fallo**: reproducirlo, buscar su tema en las lecciones, arreglarlo con una prueba que antes falle, y una lección si enseña algo.
- **Una auditoría**: el Plan, E5 (cuándo y qué mira), [la carpeta de auditorías](docs/auditorias/LEEME.md) (la última sirve de modelo) y la [Auditoría de flujos](docs/maestros/Estook-Auditoria-de-Flujos.md).
- **Los pasos para que Richi pruebe**: un fichero en `docs/pasos/` como los últimos, y su fila en las pruebas pendientes.
- **Algo legal o de un servicio de fuera**: primero [lo investigado](docs/legal/lo-investigado.md); si no está, la fuente oficial, y se apunta ahí.

## Dónde está cada cosa

| Para…                                   | Se lee                                                                                                                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Qué queda y en qué orden**            | **[El camino](docs/MAPA-de-modulos.md)**, y en ningún otro sitio                                                                                                         |
| Saber si algo existe ya en la app       | [Lo que hay en la app](docs/lo-que-hay-en-la-app.md)                                                                                                                     |
| **Qué entra en lo que falta**           | **Su ficha en la parte D del [Plan](docs/maestros/Estook-Plan-de-Desarrollo.md)**: la única fuente. Las reglas y «Sin suposiciones», en A1; qué documento se toca, en A2 |
| Las reglas de lo ya construido          | [Las fichas de lo hecho](docs/modulos-hechos.md)                                                                                                                         |
| Qué es Estook                           | [Manifiesto](docs/maestros/Estook-Manifiesto.md)                                                                                                                         |
| Cómo está hecho, y qué no se toca       | [Arquitectura](docs/maestros/Estook-Arquitectura.md) (lo que no se toca, capítulo 17)                                                                                    |
| Estook TPV y la facturación             | [Anexo](docs/maestros/Estook-Anexo-TPV-y-Facturacion.md), **que manda en lo suyo**                                                                                       |
| Quién ve qué                            | [Roles](docs/maestros/Estook-Roles-y-Administracion.md)                                                                                                                  |
| Qué desencadena cada cambio             | [Auditoría de flujos](docs/maestros/Estook-Auditoria-de-Flujos.md)                                                                                                       |
| Por qué está hecho así                  | [`docs/decisiones/`](docs/decisiones/LEEME.md) (282)                                                                                                                     |
| Lo que decidió la IA por su cuenta      | [`docs/lo-que-decidio-la-ia.md`](docs/lo-que-decidio-la-ia.md)                                                                                                           |
| Lo aprendido fallando (457)             | [`docs/lecciones.md`](docs/lecciones.md): se busca por tema, no se lee entero                                                                                            |
| Lo legal, y lo ya investigado           | [`docs/legal/`](docs/legal/cumplimiento.md) · [lo investigado](docs/legal/lo-investigado.md)                                                                             |
| Lo que Richi tiene que probar           | [`docs/pruebas-pendientes.md`](docs/pruebas-pendientes.md), con sus pasos en [`docs/pasos/`](docs/pasos/)                                                                |
| Lo que hizo cada entrega                | [`docs/historia-de-los-modulos.md`](docs/historia-de-los-modulos.md) · lo que decía ESTADO antes, en [`docs/historia/`](docs/historia/LEEME.md)                          |
| Las auditorías                          | [`docs/auditorias/`](docs/auditorias/LEEME.md)                                                                                                                           |
| Lo que cuesta cada local                | [`docs/coste-por-local.md`](docs/coste-por-local.md)                                                                                                                     |
| El cobro con tarjeta (Tapaya)           | [`docs/estook-tpv-android-y-el-cobro.md`](docs/estook-tpv-android-y-el-cobro.md), apartado 11                                                                            |
| Dónde vive cada pieza, servicio y clave | [Arquitectura](docs/maestros/Estook-Arquitectura.md), capítulos 10 a 13, y [`config/claves.md`](config/claves.md) (los nombres, nunca los valores)                       |
| Una pantalla nueva o cambiada           | Su maqueta en [`docs/maquetas/`](docs/maquetas/) y la decisión que la aprobó                                                                                             |
| La web y el admin                       | [La web](docs/web-publica.md) · [el panel de administración](docs/panel-de-administracion.md)                                                                            |
| Las copias y las caídas                 | [las copias de seguridad](docs/copias-de-seguridad.md) · [si algo se cae](docs/si-algo-se-cae.md)                                                                        |
| Impresoras, Verifacti y entornos        | [Impresoras y cajones](docs/impresoras-y-cajones.md) · [el precio de Verifacti](docs/el-precio-de-verifacti.md) · [los entornos](docs/entornos.md)                       |
