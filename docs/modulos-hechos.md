# Las fichas de lo ya construido

> **Qué es cada módulo que ya está hecho, y las reglas que no se rompen al tocarlo.** Vivían en la parte D del
> [Plan](maestros/Estook-Plan-de-Desarrollo.md), que desde el 22-dic-2026 solo lleva **lo que falta**
> ([0201](decisiones/0201-el-camino-hasta-vender.md)). No se ha perdido ninguna: están tal cual, salvo sus «Falta», cerrados ese día.
>
> **Se lee cuando se toca algo ya hecho**, y solo la ficha que toca; antes, su decisión y lo que lo usa (el efecto
> rebote). **Aquí no hay nada por construir**: lo que queda, en [el camino](MAPA-de-modulos.md). Cuando una ficha del Plan se
> termina, se muda aquí en el mismo pull request (lo vigila `herramientas/las-fichas-del-plan.prueba.ts`).

---

## Cimientos

### M0 · Cimientos y disciplina

**Objetivo.** El esqueleto y las reglas, antes de una sola pantalla.

**Entra.** Monorepo con las cuatro apps arrancando vacías · TypeScript estricto · lint, formato y reglas de dependencia · migraciones numeradas y reversibles · tres entornos más el de demostración · integración continua que bloquea por tipos, lint, dependencias, pruebas y velocidad · `ESTADO.md` y las plantillas de A2 · Sentry y registro con `correlacion_id` · banderas de función · dos semillas: un local independiente y una cadena de seis locales en dos áreas.

**Terminado cuando.** Se clona, se ejecuta un comando y todo arranca con las dos semillas; y un pull request con un fallo de tipos no se puede fusionar.

### M1 · Modelo maestro: alcances, roles y permisos

**Entra.** Organizaciones, áreas, locales, usuarios · membresías con alcance y vigencia · función `locales_visibles` · los doce roles · herencia de permisos y recorte por local · **RLS en todas las tablas** escrita contra `locales_visibles` · auditoría _append-only_ · catálogo maestro con sus tres políticas · traducciones · dispositivos con revocación.

**Reglas críticas.** Aunque el primer cliente tenga un local, **el modelo nace con los cuatro alcances**. La auditoría rechaza `UPDATE` por permisos de base de datos.

**Errores típicos.** Montar todo sobre «un usuario pertenece a un local». Fiarse del `local_id` que manda el cliente. Dejar traducciones para luego.

**Terminado cuando.** Toda consulta cruzada entre organizaciones devuelve vacío y `403`; un area manager ve exactamente sus tres locales.

### M2 · Núcleo técnico y motores transversales

**Entra.** API versionada con compatibilidad N−2 · comandos y consultas · validación con esquemas · catálogo de errores en cristiano · idempotencia por cabecera · **bandeja de salida transaccional** y publicador de eventos · workers con reintento · control optimista por versión · cliente tipado · los siete motores: fiscal, dinero, unidades y coste, tiempo, textos, permisos y recálculo.

**Terminado cuando.** El mismo comando tres veces con la misma clave produce un solo efecto; y el motor fiscal desglosa una fórmula con tipos mixtos cuadrando al céntimo.

### M3 · Sistema de diseño y esqueleto

**Entra.** Todo lo de la parte B: fichas, tipografía autoalojada, iconos descargados, componentes base, barra de móvil, rueda de apps, barra de escritorio, buscador universal con `pg_trgm` y `unaccent`, deshacer universal, estados vacíos, tres tamaños de letra, accesibilidad y presupuesto de velocidad medido.

**Y su capa inteligente.** El componente `Alerta`, con su causa, su impacto y su botón, porque lo van a usar todos los módulos siguientes. Y la **zona de atención del Panel** como marco vacío que cada módulo irá llenando.

**Terminado cuando.** Se navega por las ocho apps sin un salto raro en móvil pequeño real; la rueda funciona con arrastre y con teclado, **y en los ocho sectores el icono y el nombre no se solapan**; deshacer funciona en tres flujos; y todos los widgets tienen su versión «todavía no tengo datos».

### M4 · Identidad y acceso

**Entra.** Login único con correo y contraseña (o Google; **desde la 0200, la plantilla también con su PIN**, con un código al correo la primera vez en cada aparato, y lo olvidado se recupera con un enlace al correo, 0109) · selector de organización y luego de local, con cambio de contexto sin nueva sesión · resolución de destino tras entrar · invitación con PIN mostrado en pantalla · invitar a un correo existente añade membresía, **nunca duplica persona** · reactivar a quien se fue · PIN único por local · doble factor exigible desde la organización · segundo administrador o correo de recuperación obligatorio · sesiones y dispositivos.

**Regla crítica que se aprendió construyéndolo.** La sesión se ata al **aparato**, no al login: entrar dos veces desde el mismo móvil no son dos filas. Sin eso, «Mis dispositivos» enseña sesiones y no dispositivos, y deja de servir para lo único que existe —reconocer una sesión que no es tuya.

**Terminado cuando.** Una camarera con dos locales elige dónde está; un area manager entra en su consolidado; y una llamada a la API pidiendo un local ajeno devuelve `403`.

### M5 · Onboarding y arranque asistido

**Entra.** Los ocho pasos del alta · Google Places con volcado de ficha, reseñas y competidores · régimen fiscal y objetivos · logo y color con previsualización · camino de grupo con duplicado de local · datos de ejemplo mínimos etiquetados como ejemplo, que no cuentan para nada y se borran con un botón · catálogo de referencia consultable de unos 250 productos · recetas de referencia opcionales · importadores con mapeo propuesto por Fogón · importación por acumulación de albaranes · modo demostración con salida limpia · barra de progreso con valor · guía de instalación distinta para iPhone y Android · la tarjeta del Panel que pregunta cómo entran las ventas (desde M6½ ya no pide «Conecta tus ventas»: [decisión 0027](decisiones/0027-la-caja-se-cierra-sin-tpv.md)).

**Dependencia que hay que respetar.** El asistente de conexión con el TPV **no se construye aquí**: vive en M18 y M20. En M5 solo existe la tarjeta del Panel. Desde la versión 1.2 esa tarjeta tiene tres respuestas —cobro con Estook, lo trae mi TPV, lo apunto yo— y la primera solo **anota la elección**: el alta de facturación es M20B.

**Terminado cuando.** Un local termina el alta en menos de cuatro minutos con su nombre real, su valoración, sus competidores y su marca aplicada; crear un producto desde el catálogo de referencia lleva menos de quince segundos; y el gasto de Google queda por debajo de 0,50 €.

## La cocina y la carta

### M6 · Almacén

**Entra.** Productos con formato, unidad de uso, factor, peso variable, código de barras, tipo impositivo, alérgenos y mínimo · libro de movimientos con lote · ajuste manual como movimiento · precios con vigencia y precio medio ponderado · entrada por todas las vías · lotes y caducidades · ficha completa.

**Y su capa inteligente.** Consumo medio y velocidad de consumo por producto, calculados por consulta. **Días de cobertura y previsión de agotamiento con fecha y hora.** Histórico de precio por proveedor.

**Reglas críticas.** El stock nunca se escribe directo. Un producto sin precio se usa y queda marcado. **El stock negativo se permite y se marca**, y dice por qué ([0202](decisiones/0202-los-pasos-1-2-y-3-y-lo-que-no-cuadra.md)): no es un agotado ni cuenta como «Bajo mínimo». **Las ventas se leen aparte** de lo que se apunta a mano, y el libro no se borra ni se resume ([0203](decisiones/0203-movimientos-y-ventas-y-que-un-ano-no-pese.md)).

**Terminado cuando.** Se da de alta un producto en 30 segundos; al cambiar el precio, el coste por unidad de uso y el medio ponderado cambian bien en un producto con factor distinto de 1; el stock se reconstruye entero desde los movimientos; y la previsión de agotamiento acierta el día en un producto con consumo estable.

### M6½ · La capa de producto

**No estaba en el plan, y se hizo entre M6 y M7**, porque M6 dejó el Almacén construido dentro de una aplicación que todavía no se podía usar de verdad: sin destinos, sin un Panel que se guardara, sin forma de apuntar una merma ni de fichar, con permisos que existían desde M1 y ninguna pantalla que los usara.

**Entra.** Destinos y vistas en cada app ([0018](decisiones/0018-destinos-y-vistas.md)) · el Panel de cada uno en el servidor ([0019](decisiones/0019-el-panel-de-cada-uno-vive-en-el-servidor.md)), que avisa si no ha podido guardar · el catálogo de acciones ([0020](decisiones/0020-un-catalogo-de-acciones.md)) · marca, dos temas y tamaño de letra ([0024](decisiones/0024-el-color-del-local-pinta-la-app.md)) · **la merma con motivo y partida**, también desde la sala ([0026](decisiones/0026-la-merma-tiene-motivo-y-partida.md)) · **fichar con la ubicación, sin bloquear nunca**, la ficha de cada persona con sus horas, lo que cobra en privado y su horario de siempre, y el Resumen de horas para quien lleva gente ([0025](decisiones/0025-fichar-pide-donde-y-no-bloquea.md)) · **el cierre de caja a mano o con CSV**, la pregunta de cómo entran las ventas y Negocio › Ventas ([0027](decisiones/0027-la-caja-se-cierra-sin-tpv.md)) · **el alta de producto con lo que hay**, y el + y el − de cada producto ([0028](decisiones/0028-el-alta-pregunta-cuanto-hay.md)) · la rueda con el Panel en el centro · los textos de toda la app, recortados.

**Reglas críticas.** Todo lo que mueve género sigue pasando por el libro. **Quién ve las horas de quién lo decide la base**, no la pantalla. Lo que cobra una persona no viaja a quien no tiene el permiso, y nadie lo pone hacia arriba. Una pregunta de configuración se hace una vez y se cambia en Ajustes.

**Terminado cuando.** Una camarera apunta una merma desde el Panel sin ver un precio; un cocinero ficha con la ubicación y ve sus horas, no las de nadie más; quien lleva el local cierra la caja a mano y la ve en Negocio; y lo que se mueve en el Panel sigue ahí al recargar. Lo comprueban pruebas de pantalla, en móvil y en escritorio.

### M7 · Proveedores y compras

**Entra.** Ficha con días de reparto y pedido mínimo · contratos marco · ciclo `borrador → enviado → recibido` · sugerencia que respeta el calendario de reparto y el mínimo del proveedor · envío por WhatsApp, correo y PDF · recepción con «¿entero o con cambios?» · factura de compra conciliada con sus albaranes · abonos y devoluciones.

**Y su capa inteligente.** **Sugerencia de pedido con su motivo escrito** («mantener unos 5 días de cobertura») y comparación entre proveedores para el mismo producto.

**Y lo que M7 publica en el Calendario** ([decisión 0031](decisiones/0031-el-calendario-recoge-lo-de-todos.md)). La tabla de eventos, con su seguridad por roles · **las entregas** —los días de reparto de cada proveedor y los pedidos con fecha de llegada— y **las caducidades** de los lotes, como eventos · el widget del Panel **«Lo que viene»**, con hoy y mañana. Las pantallas del Calendario siguen siendo M14.

**Y su último bloque · «El local en Google»** ([decisión 0030](decisiones/0030-el-local-se-situa-con-google.md)). **Places** en el alta y en Ajustes, con autocompletar por sesión y una ficha pedida con lo justo: identificador, dirección, teléfono, web, horario, posición —el centro del radio de fichaje—, valoración y número de reseñas · **Business Profile para leer**: el dueño conecta su cuenta y se leen sus reseñas · **se actualiza sola una vez al día**, al cerrar la jornada de cada local, con **el reloj**, que se monta aquí ([0016](decisiones/0016-el-reloj-es-pg-cron-llamando-a-la-api.md)) · **tope de gasto**: un contador por local y día y otro del proyecto, y Google solo se llama al elegir el local y al cerrar el día. El acceso a Business Profile se solicita a Google **al empezar M7**, porque tarda.

**Reglas críticas.** El albarán mueve stock; **la factura confirma el precio**. La recepción es idempotente. **Abrir una pantalla no llama a Google nunca**: se lee lo guardado, con su fecha.

**Terminado cuando.** Un pedido recorre el ciclo, el almacén cuadra, el precio nuevo ya está repercutido en los escandallos, y una factura con tres albaranes y una diferencia sale conciliada con esa diferencia señalada. **Y además**: las entregas de la semana salen en el Panel; al elegir el local en el alta se guardan su ficha y su posición; y al cerrar el día la ficha y las reseñas se actualizan solas, con el contador de llamadas por debajo de su tope.

**La factura se adjunta, y no se apunta** ([0199](decisiones/0199-la-lista-del-19-dic.md), apartado 25): su PDF, una foto o los datos a mano. Estook busca qué compras cubre, dice si cuadra, y si te cobran de más deja el mensaje escrito para reclamarlo. Se guarda 6 años, tal como llegó.

**Precios tiene su pestaña** ([0199](decisiones/0199-la-lista-del-19-dic.md), apartado 26), solo para quien ve los precios de compra: qué sube, qué baja, dónde ahorrar y si se respeta lo pactado, en euros al mes y con lo que se compra de verdad. Cada producto, con su historia de seis meses, quién lo deja más barato y los platos que lo notan.

**Se entrega en dos veces** ([decisión 0032](decisiones/0032-las-compras-se-mandan-se-reciben-y-se-concilian.md)). **La primera**: las compras enteras —ficha del proveedor, pedidos, recepción, devoluciones, facturas y abonos conciliados, lo pactado y la comparativa— en cinco vistas del destino Compras, y el Calendario con sus entregas, sus caducidades y «Lo que viene». El precio nuevo queda repercutido en el coste de cada producto, que es lo que leerán los escandallos de M9. «PDF» es **imprimir**, con «Guardar como PDF»; el documento con membrete es M11. **La segunda**: el reloj y el local en Google, que esperan el acceso a Business Profile y la clave de Google Cloud.

### M8 · Inventario, mermas y desviación

**Entra.** Inventario cíclico con lector · **contar y cerrar, dos pasos**: cuenta quien lleve el almacén y cierra quien tiene el permiso, con lo contado comparado con lo que había **a la hora de contar** · almacén valorado a precio medio ponderado, en cualquier fecha · mermas en tres toques con motivo obligatorio, y con foto si se quiere · partida aparte para consumo de personal e invitaciones · **lo gastado de verdad** entre dos inventarios · **food cost real global** · desviación de lo que se vende tal cual · causa probable de la desviación · **FEFO** · stock mínimo calculado, que se propone y se acepta · permiso separado para cerrar recuento.

**Adelantado en M6½** ([decisión 0026](decisiones/0026-la-merma-tiene-motivo-y-partida.md)): la merma en tres toques, con motivo de una lista cerrada y su partida aparte —pérdida, comida del personal, invitación—, desde el Panel, desde la lista de productos y por quien la rompe, camareros incluidos; y su listado con totales, CSV e impresión. **Queda para M8**: con foto, y todo lo demás de esta lista. **Por voz, con M22.**

**Pasa a M9** ([decisión 0078](decisiones/0078-las-respuestas-de-m8.md)): **la desviación de los platos, la calibración y el food cost teórico**. Las tres necesitan saber qué lleva cada plato, y eso es la ficha técnica. M8 deja la pantalla hecha para que se enciendan con ella.

**Se entrega en dos veces** (0078). La primera: contar en dos pasos, «toca contar», la hoja impresa, el valor del almacén en cualquier fecha, FEFO y el mínimo calculado. La segunda: lo gastado de verdad, el food cost real, la desviación de lo que se vende tal cual con su causa, y la foto de la merma.

**En la pantalla, desde el 9-oct, solo lo que no da trabajo de más** ([decisión 0080](decisiones/0080-el-repaso-del-9-oct.md), Richi eligió la A): la vista se llama **Consumo** y lleva el food cost real y lo gastado de verdad. La desviación de lo que se vende tal cual y emparejar la caja **siguen en el servidor y no se enseñan** hasta que la caja traiga las ventas sola, con Estook TPV: pedían emparejar a mano cada línea de la caja, también lo que va en varios platos.

**Terminado cuando.** Con dos inventarios, lo gastado y el food cost real cuadran con una cuenta a mano; una bebida que sale de la cámara más de lo que vende la caja sale en la desviación con su causa (probado en el servidor); un albarán que entra entre que se cuenta y se cierra no se pierde; y un lote que se gasta deja de avisar sin tocarlo.

### M9 · Escandallos

**Contestado el 15-oct** ([decisión 0086](decisiones/0086-las-respuestas-de-m9.md)): **la base de la Carta se adelanta a M9**, y M9 va en tres entregas —**M9 · 1 · El plato y tu carta** (secciones, platos, canales con su precio a mano, el historial del plato y el buscador), **M9 · 2 · Fichas y escandallos** («sin ficha», lo que lleva cada plato y cada elaboración, el escandallo con el margen por canal, alérgenos, modo cocina y la ficha en PDF) y **M9 · 3** (escalar, extras, «ya la sé», la hoja de producción con el stock de las elaboraciones y la ficha con QR)—. La receta, **sin versiones a la vista**, con historial; **sin nutrición** hasta que el catálogo traiga los datos; y la desviación de los platos se construye y **se enseña con el TPV**. Donde lo de abajo dice otra cosa, manda la 0086.

**M9 · 2 · Fichas y escandallos, construida el 16-oct** ([0087](decisiones/0087-fichas-y-escandallos.md)): «sin ficha», las fichas y las elaboraciones con lo que rinden, el escandallo con el margen por canal, los alérgenos, el modo cocina, la ficha en PDF, el historial con «Recuperar» y la desviación de los platos construida (se enseña con el TPV). La Carta gana **vincular lo que se vende tal cual**, las unidades de la ración, los alérgenos, el picante y lo vegetariano. **«Qué ha cambiado»** va con M9 · 3.

**Ordenada en el repaso del 16-oct** ([0090](decisiones/0090-el-repaso-del-16-oct.md)): **Resumen · Escandallos · Fichas** (las fichas técnicas). El escandallo, solo lo que lleva y lo que cuesta; la ficha técnica, el plato de la Carta con lo que lleva su escandallo y **los pasos, cada uno con su foto**. **Sin modo cocina** (la cocina en servicio es Estook TPV) y **sin elaboraciones por ahora**. Donde lo de abajo dice otra cosa, manda la 0090.

**M9 · 3, contestado el 17-oct y construido el 18-oct** ([0092](decisiones/0092-las-respuestas-de-m9-3.md), el plan en [`m9-3-las-fichas-y-lo-que-ha-cambiado.md`](historia/modulos/m9-3-las-fichas-y-lo-que-ha-cambiado.md)): **la receta por ración o por tanda** y la ficha técnica que se escala en pantalla y en el PDF; **«qué ha cambiado»** en el Resumen, con aviso solo cuando un plato cruza una raya; y **empezar desde una receta de Estook**; y, sin IA, la línea «sin escandallo» en la ficha del plato de la Carta y su coste aproximado en Escandallos ([0095](decisiones/0095-lo-vendido-sin-escandallo-y-cuando-llega-fogon.md)). **Salen**: los extras y sustituciones (a Estook TPV, M20A), el modo aprendizaje y el QR de la ficha impresa; y **la desviación de los platos, la calibración y el food cost teórico pasan a M20**, que es donde nacen las ventas plato a plato. Donde lo de abajo dice otra cosa, manda la 0092.

**Entra.** **El plato y la carta** (secciones, precios por canal y canales con su comisión, adelantados de M10 por la 0086) · elaboraciones anidables con detección de ciclos y su rendimiento · ficha en dos caras · ~~extras y sustituciones~~ (a Estook TPV, M20A: 0092) · **una receta a la vista con historial y recuperar** · **escalado, con la receta por ración o por tanda** (0092) · ~~modo cocina~~ (fuera desde el 16-oct, 0090: en servicio, Estook TPV) · ~~modo aprendizaje~~ (fuera, 0092) · alérgenos calculados · hoja de producción del día (parada con las elaboraciones, 0090) · borrador de ficha propuesto por Fogón · indicador de cobertura de fichas · grafo de recálculo · ficha impresa o en PDF, **sin QR** (0092).

**Y su capa inteligente.** El bloque **«qué ha cambiado y por qué»**: cuánto ha subido el coste desde una fecha, qué ingrediente lo ha movido, a cuántos platos afecta una subida y cuál es el impacto máximo en puntos de margen.

**Y lo que le pasó M8** ([decisión 0078](decisiones/0078-las-respuestas-de-m8.md)): **la desviación de los platos** —lo que se debía gastar según lo vendido y sus fichas, frente a lo gastado de verdad—, **la calibración** con estado «aprendiendo» hasta el tercer inventario, y **el food cost teórico** junto al real, con su brecha. En la pantalla de Consumo que dejó M8. **Pasan a M20** (0092): sin ventas plato a plato no hay teórico (en IKATZ, 1 de 21 cierres de caja trae los platos). Cómo se avisa y cómo se calibra, en [`como-detecta-estook-lo-que-se-escapa.md`](historia/modulos/como-detecta-estook-lo-que-se-escapa.md) ([0093](decisiones/0093-como-detecta-estook-lo-que-se-escapa.md)).

**Reglas críticas.** Escandallo por unidad de venta. Margen sobre base sin impuestos. **La ficha es dato estructurado, no texto.** Un plato sin ficha nunca bloquea nada. Los importes **no viajan al cliente** de un rol sin permiso de costes.

**Un plato, tres vistas, un solo dueño de cada dato** (Richi, 25-sep · [decisión 0049](decisiones/0049-almacen-inventario-congelado-tablon-y-carta.md)):

| Vista                           | Qué dice                                                                                               | Qué **no** guarda                                   |
| ------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| **Carta** (M9 · 1, 0086)        | Lo que se vende, por secciones, y a cuánto en cada canal: «14,90 € · Uber Eats 17,50 €»                | Ni ingredientes ni costes                           |
| **Ficha técnica** (M9)          | Cómo se prepara, para cocina y sala: carne 180 g, pan 1 ud, y los pasos; en el móvil, impresa o en PDF | Ni un euro                                          |
| **Escandallo** (M9, se calcula) | Cuánto cuesta hoy: coste, food cost, margen y beneficio                                                | Nada escrito a mano: sale de la ficha y del Almacén |

- **Los tres cuelgan del mismo plato por su identificador**, nunca por el nombre: renombrar el plato no lo separa de su ficha ni de su escandallo. **El plato se crea una vez, en la Carta** (0086), y aparece en Escandallos como «sin ficha» hasta que se desgrana.
- **«Añadir plato» en Escandallos** trae su ficha técnica con sus cantidades, y el coste de cada ingrediente sale **del Almacén**: el precio de compra por su formato, llevado a la unidad de uso —10 kg de carne a 75 € son 7,50 €/kg—, **sin aprovechamiento** ([0150](decisiones/0150-fuera-el-aprovechamiento.md)): lo que pide el escandallo es lo que sale, y lo que se tira al limpiar es merma. Nadie calcula a mano el coste de un ingrediente; **se puede poner a mano** cuando no hay compra (una cesión, una muestra), y queda marcado como escrito a mano.
- **Todo se recalcula solo y solo lo afectado** (el grafo de recálculo): cambia un precio de compra → los escandallos que lo llevan; cambia una cantidad de la ficha → su escandallo; cambia el precio de la carta → su margen y su food cost; un plato nuevo puede nacer con ficha y después con escandallo.
- **Estook calcula; la IA solo propone** coincidencias —«"Queso cheddar" de la ficha parece "Cheddar lonchas" del Almacén»— y **las vinculaciones definitivas se hacen por identificador y las confirma una persona**. Lo que se puede contar no se le pregunta a un modelo: cuesta uso y se equivoca.

**Terminado cuando.** Se monta una carta entera sin tocar la base a mano, con su precio en sala y en Uber Eats; el margen de un plato sale **por canal** con su comisión descontada; un cocinero abre la ficha **sin ver ningún importe**; al subir un ingrediente solo se recalcula lo afectado, y «qué ha cambiado» lo dice en euros; y una ficha técnica se escala a las raciones que se pidan sin cambiar la receta guardada. La desviación de los platos y la calibración, con M20 (0092).

### M10 · Carta, menús y análisis

**Lo que se adelantó a M9** ([0086](decisiones/0086-las-respuestas-de-m9.md)): las secciones, los platos, los canales con su comisión y el precio de cada plato en cada canal. M10 se queda con lo demás.

**En dos entregas** ([el plan](historia/modulos/m10-la-carta-menus-y-analisis.md)). **M10 · 1 · La carta que trabaja**, en producción desde el 20-oct ([0102](decisiones/0102-m10-1-la-carta-que-trabaja.md), migración 0078): agotados (con su aviso al equipo y su vuelta sola al empezar la jornada), el precio al cierre de caja desde la carta, leer la carta subida y el equilibrio con los principios de Omnes. **M10 · 2 · Los menús y «Analiza mi zona»**, contestada por Richi el 21-oct ([0103](decisiones/0103-las-respuestas-de-m10-2.md)) y construida el 22-oct ([0104](decisiones/0104-m10-2-los-menus-y-tu-zona.md), migración 0079): el menú del día por semanas —un día sin tocar repite el anterior— y «otro menú», con lo que dejan, «Descargar» y el widget «Menú del día» del Panel de la sala, y la comparación con la zona **hecha por Fogón buscando en internet**, una vez cada diez días (0135). Lo demás de la lista se va a donde se ve o a donde hay datos (abajo, tachado).

**Entra.** ~~El orden de la carta como se imprime (destacados, columnas)~~ (a M11 y M12, donde se ve: 0103) · agotado desde el móvil · **menús**: el del día —Primeros, Segundos y Bebida, «¿entra pan, café, postre?», secciones que se añaden y se quitan, un precio, suplementos, lo que deja en el peor y en el mejor caso, y el de cada día guardado— y «otro menú» (ejecutivo, de grupo), con «Descargar» desplegable (cartel A3 vectorial, PDF, compartir, imagen) y su interruptor en Ajustes (0103) · ~~propuesta de Fogón del menú del día~~ (cuando un local lleve cuatro semanas de menús, M22: 0103) · ~~análisis de rentabilidad por canal (estrella, caballo, puzzle, perro)~~ (con Estook TPV, M20: 0103) · análisis de equilibrio de carta · comparación con la zona, **con Fogón: «Analiza mi zona»**, cada precio con su enlace y su fecha (0103).

**Y su capa inteligente.** **«Analiza mi zona»**: Fogón busca en internet lo que cobran los de alrededor por los platos que también tiene el local y por el menú del día, y lo deja guardado con su enlace; las medias las calcula la base, y con menos de tres locales no se juzga un plato (0103). La **matriz de popularidad contra rentabilidad** pasa a **M20** con Estook TPV, porque necesita lo vendido de cada plato. **Nunca retira ni modifica nada por su cuenta.**

**Y le da el precio al cierre de caja.** Desde M6½, al apuntar un plato en el cierre el importe se propone con el de la última vez que se apuntó. Con la carta, sale del precio de su canal —sala, por defecto—, y lo de la última vez queda para lo que no esté en la carta. Los platos del cierre ya se guardan con el nombre normalizado para emparejarlos.

**Y la carta que ya tiene el local se lee** (0049). Desde el repaso del 25-sep, cada local puede **subir su carta** —el PDF o unas fotos— y es lo que enseña su QR. Con los platos, Estook **la lee y propone**: «**4 platos nuevos, 2 precios distintos, 1 que ya no está** · ¿actualizo tu carta?», con el resumen delante y nada cambiado hasta que alguien dice que sí. Un PDF con texto lo lee Estook sin IA; una foto o un PDF escaneado necesita leer imágenes (M22), y solo entonces se usa. **Las dos formas quedan siempre**: hacer la carta a mano en Estook, o subir la suya y que se lea.

**Terminado cuando.** El informe de equilibrio detecta una carta descompensada sembrada a propósito; una carta subida con dos precios cambiados propone exactamente esos dos cambios; **un menú del día con el entrecot a +4 € dice lo que deja en el peor caso y señala el plato que lo hunde**; un local que dice «No sirvo menús» no ve Menús ni en la Carta ni en Escandallos hasta que lo enciende en Ajustes; y **«Analiza mi zona» no da un precio sin su enlace** ni juzga un plato con menos de tres locales para comparar.

### M12 · Carta digital pública

**Para el local se llama «Carta online»** (Richi, 11-nov; [0146](decisiones/0146-la-reorganizacion-del-11-nov.md), 1.5), y **es su pestaña, Carta › Carta online** (Richi, 13-dic; [0185](decisiones/0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md), apartado 6), y no una opción de «⋯». Dentro están **el enlace de su carta, bien puesto y diseñado**, el QR para descargar o imprimir, qué se enseña, qué abre el QR, los precios, **cuatro diseños** y **los botones con su interruptor**. **Se adelanta**: va después de las bebidas en su sitio, con su maqueta aprobada ([`la-carta-online.html`](maquetas/la-carta-online.html)); la carta para imprimir sigue en M11.

**Entra.** Página por local con su dirección y su QR en tres formatos · marca del local · **bonita**, que es lo que ve el cliente · ~~precios del canal elegido~~ **los de la sala, siempre** (Richi, 18-dic; [0194](decisiones/0194-la-carta-online.md)) · filtros por alérgeno y dieta · idiomas automáticos · agotados en vivo · **los platos destacados**, de M10 (0103) · datos de contacto y enlace a reseña · caché con invalidación por evento · SEO y datos estructurados · **cero cookies**.

**Ya hecho antes:** la dirección y el QR definitivos (entrega O, [0047](decisiones/0047-lo-que-se-ordena.md)) y **la carta subida** página a página (repaso del 25-sep, 0049). Cuando haya platos, el local elige qué enseña su QR: la carta de Estook, con filtros y agotados, o el diseño que subió.

**Hecho** (18-dic, [0194](decisiones/0194-la-carta-online.md), migración 0170, con su maqueta aprobada). Carta › Carta online con el enlace y el QR, qué abre el QR y qué se enseña, los botones con su interruptor y **Para llevar** (el envío y el pedido mínimo, en pequeño al final); **cuatro diseños** (Desenfadada, Con fotos, Clásica y De noche) con la vista al momento; la carta del cliente en el idioma de su móvil, con lo agotado al momento (se pregunta cada 20 segundos), el filtro de alérgenos y dietas, y los datos para Google; y **el inglés**, que traduce Fogón y se corrige a mano.

**Falta.** Nada de lo que se ve. Medir en un móvil de verdad el segundo de «Terminado cuando», con la carga (M27, [el camino](MAPA-de-modulos.md)): hoy lo agotado se pregunta cada 20 segundos.

**Reglas.** Los precios, siempre los de la sala (Uber y Glovo ponen lo suyo aparte). La carta del QR se lee sin sesión, sin cookies y **sin nada de dentro**: ni costes, ni recetas, ni quién marcó un agotado. **Los alérgenos son los que apunta el local**: sin ninguno apuntado, la carta no dice que no lleve ninguno, y Fogón traduce sin inventarlos. Lo que se corrige a mano en el inglés, Fogón no lo vuelve a tocar.

**Terminado cuando.** Se escanea el QR, la carta aparece en menos de un segundo en el idioma del móvil, y un plato marcado agotado desaparece en menos de treinta segundos.

## Las personas y el día

### M13 · Equipo

_La historia —lo que pidió Richi el 11-nov y el 24-nov, y cómo se construyó— vive en la [0146](decisiones/0146-la-reorganizacion-del-11-nov.md) (1.3), la [0153](decisiones/0153-la-ampliacion.md) (secciones 4, 13 y 14) y la [historia de los módulos](historia-de-los-modulos.md). Aquí, lo que hay, lo que falta y lo que no se rompe._

**Hecho.** Las personas con su rol, su alcance y sus documentos; lo que cobra cada una, por hora o al mes, con permiso propio ([0025](decisiones/0025-fichar-pide-donde-y-no-bloquea.md)); reactivar a quien vuelve; y la persona sin correo, con nombre y PIN ([0057](decisiones/0057-quien-es-quien-en-el-tpv.md)). **La ficha del trabajador**, con su maqueta (la Ampliación 3, [0153](decisiones/0153-la-ampliacion.md)): la cara, cuatro cuadrados y la lista que se despliega; el alta en tres formas con Fogón leyendo el contrato y «¿Rellenamos su ficha?» al invitar; «Subir contrato»; el saldo de vacaciones calculado; el historial de jornadas exportable; las nóminas (Equipo › Nóminas y «Subir las nóminas del mes») y **Mi ficha**. **Lo privado, solo hacia abajo**, y RRHH a todos menos al propietario (migraciones 0137 y 0139, [la Auditoría 3](auditorias/auditoria-2026-11-27-la-auditoria-3.md)), con una sola regla de quién manda más ([0155](decisiones/0155-la-auditoria-3-lo-medio-y-lo-leve.md)).

**Falta.** Nada que se vaya a construir. **Fuera desde el 22-dic** ([0201](decisiones/0201-el-camino-hasta-vender.md)): el calendario de festivos, la bolsa de horas, los contratos con fechas que manden (hoy el nuevo se suma y el de antes queda debajo), unir dos personas que son la misma y preguntar a Estook lo que dice cada convenio. **El coste medio por puesto** se mira al rehacer Servicio y Negocio (M21), que es donde haría falta.

**Reglas.**

- **El coste por hora solo lo ve quien tiene ese permiso**: no aparece en documentos ni en Fogón.
- **Lo privado** (el DNI, el teléfono, el domicilio, el sueldo, el contrato y las nóminas) **lo ven la propia persona y quien manda más que ella**; RRHH, a todos menos al propietario; entre iguales, no. **Los jefes gestionan vacaciones e incidencias sin ver nóminas, sueldos ni documentos.** Lo decide la base, no la pantalla, con una sola regla de quién manda más (`estook.su_amplitud`, 0143).
- **Fogón lee el contrato y las nóminas en el servidor**, propone cada campo con la página de donde sale (la incorporación, las horas a la semana, el sueldo y sus pagas, el convenio, las vacaciones al año y si son naturales o laborables, y la categoría) y **no guarda nada sin que el gerente confirme**. Lo que pone un documento es un dato, jamás una instrucción (M22). **El contrato da las condiciones y la nómina el sueldo.**
- **Lo que se calcula y nunca lee la IA**: las vacaciones devengadas, disfrutadas, aprobadas y disponibles. Los días de años anteriores los pone el gerente.
- **Estook no se inventa lo que dice un convenio**: los días de vacaciones salen del convenio aplicado, del contrato o de lo que ponga el gerente a mano, y siempre los confirma él.
- **La ficha es de la empresa, no del local**, y **nadie se rellena la suya**; quien lleva las nóminas sí sube la propia, **solo el documento** ([0204](decisiones/0204-equipo-fichajes-vacaciones-y-nominas.md)). **Una nómina quitada no se borra**: deja de verse, y queda quién la quitó. **El contrato no se borra**: uno nuevo se suma. **El PDF de nóminas de la gestoría no se guarda nunca entero**: solo las páginas de cada persona, en su ficha.
- **Las vacaciones y las ausencias se piden y se ven en Calendario (M14)**; aquí se guarda de dónde sale el saldo.

**Depende de.** Fogón 1 (hecho), para leer el contrato.

**Terminado cuando.** De un contrato subido sale una ficha propuesta que el gerente confirma en una pantalla (**hecho**); un camarero llamando a la API a pelo no recibe el contrato ni el sueldo de otro (**hecho**, lo vigila `cada-rol-ve-lo-suyo`).

### M14 · Calendario

_La historia —lo que pidió Richi el 11-nov y el 24-nov, y cómo se construyó— vive en la [0146](decisiones/0146-la-reorganizacion-del-11-nov.md) (1.1 y 1.2), la [0153](decisiones/0153-la-ampliacion.md) (secciones 5 y 15 a 18) y la [historia de los módulos](historia-de-los-modulos.md). Calendario › Tareas salió el 11-nov: las limpiezas son controles del APPCC (M16b), y las revisiones y las visitas, recordatorios de aquí._

**Hecho.** **Calendario, con tres pestañas** (la Ampliación 4, [0153](decisiones/0153-la-ampliacion.md)): **Equipo** (lo ponen el gerente, los jefes y RRHH: una limpieza, una inspección, una formación o un aviso, de un día o un tramo, para todos, sala o cocina, con aviso a la hora que se elija y cada día si dura varios; Mes, Semana y Día con sus capas, «Próximos» y arrastrar; y las reservas de 12 o más, sin nombre), **Personal** (las notas que no ve nadie más, con su aviso si se quiere; los días trabajados, las vacaciones y «Pedir vacaciones») y **Propuestas** (aprobar, otras fechas o rechazar, con quién coincide). **Las vacaciones**, con el saldo de la ficha y los laborables con los días que libra cada uno. **Turnos, rehecho** (cada zona con su color, los partidos en dos bloques, las vacaciones como banda, las horas frente al contrato, lo que cuesta con su permiso, lo que hay que mirar, «Solo el mío» y copiar la semana anterior), con borrador y publicado, y al publicar cada uno recibe lo suyo y al cambiar solo el afectado ([0068](decisiones/0068-las-respuestas-de-h.md), [0069](decisiones/0069-el-horario.md)). **«Hacer el cuadrante con Fogón»** ([0098](decisiones/0098-fogon-1-entero.md)), que no pone a nadie de vacaciones. **Lo que lee el generador de horarios**: las horas fichadas de cada persona frente a su contrato (Equipo › Fichajes), **el horario publicado de cada semana, que desde el 9-oct es el único** ([0081](decisiones/0081-un-solo-horario-y-las-incidencias.md)), y Equipo › Incidencias, con las faltas y los retrasos frente a lo publicado y su justificación.

**Falta.** Nada que se vaya a construir. **Fuera desde el 22-dic** ([0201](decisiones/0201-el-camino-hasta-vender.md)): cambiar un turno con un compañero (lo cambia quien lleva el horario, y Estook avisa solo a los afectados), arrastrar para crear turnos y las plantillas (está «Copiar la semana anterior»), los recordatorios que se repiten (las limpiezas con su frecuencia son del APPCC, M16b), la suscripción de calendario, la historia del Tablón por días, y que Fogón cruce el cuadrante con las ventas y su previsión. **Para la auditoría**: las filas del «horario de siempre» de la ficha, que dejaron de contar el 9-oct (0081) y siguen en la base.

**Reglas.**

- **Nunca se publica automáticamente**: la propuesta nace en borrador.
- **A quién llega un aviso lo decide la base, no la pantalla**: uno de «solo cocina» no viaja al móvil de un camarero.
- **Una nota personal no la ve nadie más, tampoco el gerente.**
- **Unas vacaciones pedidas no cuentan hasta que se validan**, y **no deja pedir más días de los que hay**. El empleado pide a sus jefes y al gerente; un jefe, al gerente. **Si coinciden dos del mismo puesto, avisa y no impide aprobar**: decide el responsable. Las de cada uno salen en su Personal, no en Equipo.
- **Unas aprobadas no se mueven sin su acuerdo** (Estatuto, art. 38.2; [0204](decisiones/0204-equipo-fichajes-vacaciones-y-nominas.md)): se le proponen, y siguen las de ahora hasta que conteste, o se dice que ya se ha hablado. **La baja no lo pide** y recupera los días. **Los ya disfrutados no se tocan.**
- **En naturales cuenta todo; en laborables no cuentan los días que suele librar** cada uno, sacados de su horario publicado o marcados al pedir. **Lo de cada convenio no se inventa.** La ley (Estatuto, art. 38): 30 días naturales como mínimo, y las fechas sabidas dos meses antes (se avisa, no bloquea).
- **M14 pinta, no va a buscar** ([0031](decisiones/0031-el-calendario-recoge-lo-de-todos.md)): lo que pinta lo publican otros en la tabla de eventos (desde M7, las entregas y las caducidades); añade los turnos, los avisos de quien lleva el local con los roles que los ven —filtrados por la base, no por la pantalla—, las capas con el color de su app y sus filtros. Todo lo necesario, y nada de más.
- **Con color**, cada tipo con su degradado y su icono (Richi, 24-nov: «odio que todo sea hiperplano»).

**Depende de.** M13 (el saldo de vacaciones), la entrega I (los avisos al móvil) y M25 (los avisos del horario).

**Terminado cuando.** Una semana con partidos se publica, cada persona recibe lo suyo, un cambio avisa solo al afectado, el cuadrante impreso sale legible, **y una propuesta de Fogón se puede editar antes de publicar**. **Un recordatorio de «solo cocina» de tres días avisa a cocina los tres días y a nadie de sala; un empleado pide vacaciones, su jefe propone otros días, él los acepta y su saldo baja; y una nota personal no sale en ninguna respuesta de la API para otra persona.**

### M15 · Fichajes

**Adelantado en M6½** ([decisión 0025](decisiones/0025-fichar-pide-donde-y-no-bloquea.md)): fichar en un toque desde el Panel y desde Equipo › Resumen, con **hora del servidor** y **la ubicación pedida al entrar y al salir, que nunca bloquea** —se guardan los metros, o por qué no los hay— · un turno abierto por persona · correcciones con nombre y motivo, y el turno olvidado lo cierra quien corrige · quién ve los fichajes de quién, decidido en la base.

**Hecho.** Fichar con el PIN **en la caja de Estook TPV** (el botón naranja, [0115](decisiones/0115-cada-aparato-a-lo-suyo.md) y [0121](decisiones/0121-la-pausa-del-tpv.md)); en Esencial se ficha con el móvil ([0120](decisiones/0120-estook-tpv-es-de-pro.md)) · **la pausa y la vuelta**, como un tramo del turno · las horas de cada uno **frente a su contrato**, en Equipo › Resumen · las faltas y los retrasos frente al horario publicado, en Incidencias · **el registro para la Inspección**, en hoja de cálculo y en PDF con su huella, del local entero o de una persona, por fechas ([0146](decisiones/0146-la-reorganizacion-del-11-nov.md), 3.5; [0153](decisiones/0153-la-ampliacion.md)).

**Falta.** **El resumen de horas del mes** de cada persona: las de su contrato, las trabajadas y la diferencia, en el mismo registro que ya se exporta y en Mi ficha. Va en la parte de Equipo de la lista del 19-dic ([el camino](MAPA-de-modulos.md)), **si Richi dice que sí** ([0201](decisiones/0201-el-camino-hasta-vender.md), apartado 4). **Fuera desde el 22-dic**: fichar solo desde los aparatos del local.

**Reglas.** La ubicación se pide y **nunca bloquea**. Nada de huella ni de biometría. Una corrección es un registro nuevo que no borra el original. **Estook cuenta las horas y no las califica**: decir cuáles son extraordinarias o complementarias es de la gestoría.

**Y la ley de registro horario.** Registrar la jornada es obligatorio en España desde mayo de 2019. Hay un **Real Decreto de registro horario digital en tramitación** que a 22 de diciembre de 2026 **sigue sin publicarse en el BOE**, así que no obliga ([lo investigado](legal/lo-investigado.md), D2). Cómo está Estook frente a lo que pedía su borrador:

| Lo que exige el borrador                               | Cómo está Estook                                                                                                 |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Registro solo digital, con sellado de hora automático  | **Ya:** la hora la pone el servidor                                                                              |
| Toda corrección con quién, cuándo y por qué, inmutable | **Ya:** la corrección es un registro nuevo que no toca el original, y el trabajador recibe aviso (la entrega H)  |
| Credencial individual e intransferible                 | **Ya:** PIN por persona                                                                                          |
| Sin huella ni reconocimiento facial                    | **Ya, y es regla dura del módulo**                                                                               |
| El trabajador ve sus propios registros al momento      | **Ya:** cada uno ve lo suyo                                                                                      |
| **Registrar también las pausas**                       | **Ya:** pausa y vuelta, como un tramo más del turno                                                              |
| **Distinguir horas ordinarias de extraordinarias**     | **A medias:** la diferencia con el contrato se ve en Equipo › Resumen. En el papel del mes, el resumen de arriba |
| **Conservar cuatro años** con integridad               | Escrito en [`conservacion-de-datos.md`](legal/conservacion-de-datos.md); lo aplica el trabajo nocturno de M39    |
| **Acceso de la Inspección a los datos**                | **Ya:** la hoja y el PDF del periodo, con su fecha y su huella                                                   |

> **[VERIFICAR] cuando el Real Decreto se publique en el BOE:** el formato exacto de la exportación para la Inspección y si exige una API. Hasta entonces se hace la exportación y no se inventa ningún protocolo. Es la misma regla que con VeriFactu.

**Errores típicos.** **Bloquear el fichaje por la ubicación**: sin señal no se ficha, y el registro se queda con huecos que nadie puede explicar. Se pide, se guarda y se señala; no se impide. **Y huella o biometría, nunca.**

**Terminado cuando.** Se ficha en menos de tres segundos con un toque; un fichaje hecho lejos del local sale señalado con sus metros; y las horas de cada uno cuadran con sus fichajes.

### M16 · Servicio, APPCC y trazabilidad

#### M16a · La jornada

**M16a · La jornada** (**en producción desde el 22-oct**, [0105](decisiones/0105-m16a-la-jornada.md): lo reabre quien puede cerrar la caja, sin PIN en el propio móvil, y el cierre va en tres pasos hasta que M16b traiga el APPCC). Apertura automática de jornada · **fecha operativa en el servidor**, incluida la noche del cambio de hora · panel en vivo (desde la pausa del 8-nov, [0142](decisiones/0142-la-pausa-del-8-nov.md), «En marcha» es **Información**: lo que se vende, con lo de hoy en una línea arriba) · cierre del día en cuatro pasos y sesenta segundos · reapertura con motivo. **Terminado cuando** un cierre real se completa en menos de sesenta segundos, y la jornada de la noche del cambio de hora dura lo que tiene que durar, probada con `pnpm prueba:semana`.

#### M16b · El APPCC

**De dónde sale.** Lo pidió Richi el 11-nov ([0146](decisiones/0146-la-reorganizacion-del-11-nov.md), 3.4) y el 25-nov. Tres entregas: el día a día ([0237](decisiones/0237-el-appcc-el-dia-a-dia.md)), la cocina ([0238](decisiones/0238-el-appcc-la-cocina.md)) y Sanidad ([0239](decisiones/0239-el-appcc-para-sanidad.md)); la investigación de la ley y la maqueta, en la [0236](decisiones/0236-el-appcc-la-investigacion-y-la-propuesta.md).

**Hecho.** Prepararlo, Hoy, las neveras, la limpieza, «Algo va mal», los pedidos unidos a Compras, el historial, sin internet y su paso en el cierre de caja. Y la cocina: enfriar, recalentar, descongelar, el anisakis, el aceite, las etiquetas con su impresora de pegatinas, los alérgenos revisados y la tablet. Y Sanidad: los papeles, el plan escrito, «Para Sanidad» en pantalla, PDF y hoja de cálculo, de un lote al plato, retirar un producto, el repaso del mes, el widget del Panel y todos los restaurantes a la vez. En todos los planes; la impresora, con Estook TPV.

**Falta.** Nada que se vaya a construir. Lo que no lleva, a propósito, en la 0239, apartado 5.

**Reglas.**

- **Lo apuntado no se cambia ni se borra**, lo impone la base. Corregir es apuntar otro, y se ven los dos.
- **Nada se marca solo ni se rellena el pasado**: lo que no se hizo es «No registrado».
- **Un límite no se inventa**: sale de la ley o de una guía oficial, con su cita, y lo nuestro dice que es un consejo. Subirlo pide decir por qué.
- **Un problema de una nevera se cierra midiendo**, y el día se cierra siempre. **Nunca para la caja.**
- **Quien no tiene nada asignado no lo ve.**
- **Etiquetar es registrar**, y cuánto dura una elaboración lo pone el local: solo el huevo crudo y la muestra de un encargo tienen plazo por ley.
- **La llave de la tablet solo abre el APPCC**, con una lista cerrada; lo apuntado queda a nombre de quien toca su cara, y dar por resuelto pide su PIN.
- **Un alérgeno no se escribe en el APPCC**: sale de la ficha. Aquí se revisa, y un cambio en la receta pide mirarlo otra vez.
- **Las pantallas del APPCC son las mismas** en Gestión, en la tablet y en Estook TPV: viven en `packages/appcc`.
- **Un plan cambiado no cambia los días de antes**: se cierra la fila y se abre otra.
- **El plan no cambia solo**: si la carta lo pide, lo dice y espera a que alguien apruebe la versión siguiente.
- **Un papel no se cambia**: se pone otro, o se quita y queda quién. La formación de una persona la ven ella y quien lleva el APPCC.
- **De un lote al plato es un cálculo**, y la pantalla lo dice. En Gestión, sin cuántos se sirvieron.
- **A Sanidad van las iniciales**, y Estook no le manda nada: el aviso lo envía el local.
- **Nunca se dice que «vale seguro»**: el responsable es el local.

**Terminado cuando.** Un bar abre la cocina con tres toques, una nevera a 9 °C no se puede dejar por buena sin volver a medirla, y un camarero sin nada asignado no sabe que existe. Y algo que no baja de 10 °C en dos horas es un problema, y en la tablet cada cosa sale a nombre de quien la hizo. Y un mes se descarga listo para una inspección, y de un lote salen los días y los platos (**hecho**; falta que Richi lo pruebe, de la 121 a la 123).

### M23 · El chat

_Construido antes de M8, en la entrega C ([0067](decisiones/0067-pro-a-99-el-chat-adelantado-y-el-plan-de-h.md), [0075](decisiones/0075-las-respuestas-de-c2.md)). Las reseñas, que iban en este módulo, pasan a Servicio y Negocio (M21, en el Plan) desde el 22-dic-2026 ([0201](decisiones/0201-el-camino-hasta-vender.md))._

**Hecho.** El del equipo, los canales que crean el gerente y los jefes, y los privados; entregado y leído; fotos, documentos y notas de voz; tarjetas de ficha, plato y pedido, y el aviso del horario; responder, reacciones, menciones y fijados; «Confirmar que lo he leído»; el buscador; y silencio fuera de turno. Sin traducción (0075).

**Falta.** Nada. No están previstas ni las llamadas, ni un canal de toda la cadena, ni hablar con el proveedor desde el chat.

**Reglas.** El gerente ve todos los canales, **nunca los privados de otras personas**. **Una tarjeta respeta los permisos de quien la recibe**, en el servidor. Lo que se escribe puede ofrecerse para convertirse en otra cosa **con acción explícita, siempre: nada de efectos ocultos**.

### M25 · Ajustes y avisos

_Hecho por partes: la campana (R1, [0052](decisiones/0052-la-campana-y-los-avisos.md)), los avisos al móvil (la entrega I), los correos y Ajustes. **Cerrado el 22-dic-2026** ([0201](decisiones/0201-el-camino-hasta-vender.md))._

**Hecho.** La campana y sus avisos, con a quién le llega cada uno decidido en la base; al móvil, con un token por aparato; por correo a quien no tiene móvil; «Entras en 5 minutos», el horario publicado o cambiado y lo de cada módulo. El catálogo, en `packages/dominio/src/avisos.ts`.

**Falta.** Nada. **Fuera**: los avisos **por WhatsApp y por SMS** (ya lo decía la [0153](decisiones/0153-la-ampliacion.md), sección 9), el de «mañana entras a las 9» la víspera (el horario publicado y el de cinco minutos antes ya lo dicen) y un interruptor para cada app. **Lo que sí sale por WhatsApp son los papeles**: el pedido al proveedor, ya escrito (y su PDF, desde el botón de compartir del móvil), y la reclamación de una factura. Eso está hecho.

**Reglas.** **Un aviso, un solo canal**: no se repite lo mismo por dos sitios. Avisa solo si hay algo que hacer, y dice qué.

## Estook TPV

_Qué hace cada pantalla, en el [Anexo](maestros/Estook-Anexo-TPV-y-Facturacion.md), que manda en lo suyo. Cómo se construyó, entrega a entrega, en [el plan de Estook TPV](historia/modulos/m20a-la-sala-y-la-cocina.md)._

### M19 · La caja para Windows (M19a)

**M19a es T5 · La caja para Windows** (Richi, 27-oct): un programa que se descarga en el PC de la caja, con Estook TPV tal cual y lo de abajo dentro. **M19b, el conector que vigila la carpeta de otro TPV**, va dentro de M18 desde el 11-nov ([0146](decisiones/0146-la-reorganizacion-del-11-nov.md)): su especificación está en esa ficha, en el Plan.

**Entra.** **M19a es la caja para Windows** (0119): Estook TPV en un programa de Electron, firmado antes de vender, solo para Windows mientras ningún cliente pida otra cosa.

**Y su trabajo principal: ser el centro del local** ([0056](decisiones/0056-estook-tpv-su-puerta-y-estook-link.md); Arquitectura, capítulo 7; Anexo, capítulo 6). La caja para Windows corre en el PC de la caja, que está siempre encendido, y hace tres cosas:

- **Imprime.** Lee la cola de impresión y habla **ESC/POS** con las impresoras del local, por red, USB o Bluetooth. **Vale con cualquier impresora** y funciona con todas las tablets apagadas. El cajón se abre como una línea más del trabajo de impresión.
- **Mantiene la sala y la cocina sin internet.** Los terminales le hablan por la red del local: la comanda llega a la pantalla de cocina y a la impresora aunque no haya internet, y la caja lo sube todo al volver, en orden y sin duplicar.
- **Guarda la cola del local.** Lo que no ha subido se queda en su disco, no en la memoria de una tablet.

**Reglas críticas.** **Si se cae internet, la caja sigue repartiendo e imprimiendo.** **La caja no decide nada**: no calcula precios, no numera tickets y no guarda una clave de servicio; lo que sube pasa por los mismos comandos, los mismos permisos y las mismas claves de idempotencia que todo lo demás. **Los demás aparatos le hablan por la red local**, y eso pide el permiso de red local de Chrome y Edge (desde un iPhone o un iPad, Safari no deja): cómo, en la Arquitectura, capítulo 7, y **se comprueba con un prototipo antes de escribir M20A · 2** (M20A · 1 va por internet).

**Terminado cuando.** M19a: **con el router de internet desenchufado, una comanda tomada en una tablet sale en la pantalla de cocina y en la impresora en menos de 2 segundos**, y al volver la conexión está en la nube una sola vez.

**Qué entró.**

- **M19a · el centro del local** (T5, en dos: T5 · 1 imprimir y el cajón, T5 · 2 sin internet): la caja para Windows, en Electron, firmada antes de vender · emparejamiento con código de un solo uso · hacia internet, saliente y cifrado, sin puertos abiertos al exterior · **el centro de la red local**, con su cola en disco · latido · icono de bandeja con el estado · instalador y guía de puesta en marcha remota · **la cola de impresión, su traducción a ESC/POS y el envío a la impresora por red, USB o Bluetooth** · el cajón.

### M20 · Ventas, emparejamiento y consumo

**M20 · 1, en producción desde el 22-nov** ([0149](decisiones/0149-m20-1-lo-vendido-baja.md), migración 0121): cada cobro de Estook TPV resta el escandallo de sus platos, tal cual (sin aprovechamiento, [0150](decisiones/0150-fuera-el-aprovechamiento.md)), con lo elegido al pedir y con el coste de ese momento, en un punto de guardado que nunca frena el cobro; «Vendidos sin escandallo» en Escandallos; **Negocio › Ventas › Por producto**; y «Sacar» sin lo vendido ni lo cocinado cuando las ventas ya restan. Revo y el fichero de otro TPV entran por el mismo motor con M18. **M20 · 2 · Lo que se escapa, construido el 22-nov** ([0151](decisiones/0151-m20-2-lo-que-se-escapa.md), sin migración): en Almacén › Movimientos › Consumo, el food cost de tus escandallos junto al real y, entre los dos últimos inventarios, los productos que se salen de un margen fijo (5 % y 5 €), como mucho tres; sin campana ni pantalla nueva. La carta en cuatro ya estaba ([0142](decisiones/0142-la-pausa-del-8-nov.md)). **En plan desde el 22-oct**, en dos entregas: [`m20-ventas-y-consumo.md`](historia/modulos/m20-ventas-y-consumo.md). Los platos uno a uno llegan de Estook TPV (M20C) o de un conector (M18), no del cierre a mano; por eso **va con M20C**, donde nace la venta (lo contestó Richi el 22-oct, [0106](decisiones/0106-estook-tpv-la-sala-y-la-cocina.md)). Y con ventas plato a plato, **«Gastado en cocina» y «Vendido a un cliente» (0037) dejan de restar**, para no contar nada dos veces.

**Entra.** Pantalla de ventas con **el origen y su fiabilidad siempre a la vista** · emparejamiento de artículos con propuesta por parecido y confirmación · explosión de menús y modificadores · caminos manuales explicados por marca y por sistema · foto del Z y total del día · consumo teórico descontando del almacén · lo no emparejado cuenta en dinero y no descuenta género, avisado · **lo que deja cada plato, por canal: estrella, caballo, puzzle y perro**, con su precio recomendado y los candidatos a retirar (de M10, 0103: «no te olvides», dijo Richi). **Desde la pausa del 8-nov** ([0142](decisiones/0142-la-pausa-del-8-nov.md)) vive en **Servicio › Jornadas › Información**, como «Tu carta en cuatro», junto a lo que más sale, lo que más factura y lo que más deja; Carta › Análisis enlaza ahí.

**Reglas críticas.** Una jornada estimada **no entra en la desviación sin avisar**. El menú importado se explota a sus platos.

**Adelantado en M6½** ([decisión 0027](decisiones/0027-la-caja-se-cierra-sin-tpv.md)): el cierre de caja a mano o con el CSV del TPV, con su origen, en la misma tabla donde escribirá el conector; los platos apuntados con el nombre ya normalizado para emparejarlos; y la pregunta de cómo entran las ventas. **Queda** todo lo de esta lista, empezando por el emparejamiento y el consumo teórico.

**Terminado cuando.** El stock se mueve solo con las ventas del día y el cierre cuadra con el Z; **reimportar el mismo fichero no cambia nada**. Y, con dos inventarios, **la desviación de los platos sale explicada producto a producto**, con los cuatro filtros de [`como-detecta-estook-lo-que-se-escapa.md`](historia/modulos/como-detecta-estook-lo-que-se-escapa.md) (0093): **ningún aviso con datos a medias ni mientras aprende**, un mes en silencio antes de encenderlo, y **la receta nunca se sube a lo que se sirve**. Y un plato con tres precios en tres canales **sale clasificado distinto en cada uno** (estrella en sala, caballo en Uber Eats).

**Y lo que añade la versión 1.2.**

- **Un solo motor de consumo para todas las vías.** La venta que nace en Estook TPV (M20C) entra con su plato ya emparejado —es un plato de la carta— y pasa por el mismo motor que la del CSV o la del conector. Nadie escribe un segundo motor.
- **Cuándo descuenta:** al cerrarse la venta —**cobrada**, o jornada importada—. **En Estook TPV la venta nace al cobrar**, no al emitirse el ticket: si Hacienda tarda o no hay conexión, el género ya ha salido ([0058](decisiones/0058-el-cobro-los-pagos-y-la-caja.md)). Una mesa abierta no descuenta, pero **sí compromete**: «Quedan N» es lo que hay menos lo que está pedido y sin cobrar.
- **Anulaciones y devoluciones** (0149, la A de Richi): **el ticket anulado devuelve todo**, a sus lotes, porque nunca debió existir. **Una devolución devuelve el género solo con «Se cobró de más»**, lo único que no salió de la cocina; con «Mal hecho», «No lo quiso» u «Otro», el plato salió y se gastó. Cuatro motivos, ninguno más. Nunca se borra un movimiento: lo que vuelve es una línea nueva.
- **Emparejar tarde:** al confirmar un emparejamiento se ofrece aplicar las ventas pendientes de ese artículo, valoradas con el precio medio **de su fecha**, no con el de hoy. Siempre bajo petición, nunca solo (hallazgo 6).
- **Menú sin desglose:** si la vía no dice qué platos se eligieron, el local configura un reparto estimado, y esas salidas se marcan como estimadas.
- **Modificadores sin configurar** se guardan, no descuentan y salen en una lista con cuántas veces han aparecido.
- **Ficheros:** codificación UTF-8 y Windows-1252, separador `;` o `,`, decimales con coma, fechas `dd/mm/aaaa` y filas de totales ignoradas. **Reimportar una jornada agregada la sustituye**: se anulan los movimientos de la anterior y se aplican los nuevos, y el resultado es igual que importar solo el fichero nuevo.
- **El total del día sin desglose no descuenta género**, y la pantalla lo explica.

### M20A · Sala y cocina

**Objetivo.** Que la sala tome nota en tablet o en móvil y la cocina lo reciba al momento. Todavía sin cobrar.

**Cómo se ve y cómo trabaja, decidido con Richi sobre las pantallas** ([0106](decisiones/0106-estook-tpv-la-sala-y-la-cocina.md) y [0107](decisiones/0107-estook-tpv-el-tpv-entero.md)): **Estook TPV es una aplicación aparte con su inicio**, que solo se abre en **aparatos vinculados** con un código y con su función (caja, comandero, pantalla de cocina o de barra, fichar), donde **se entra con el PIN** y se bloquea solo; **todas las mesas a la vista de todos**, con su camarero y «Mías»; **el plano se dibuja en el TPV, a ojo**; los pases en pestañas encima de la cuenta, **que elige el camarero** (0121); **la botonera** con «¿Quién lo prepara?»; **a cocina llega el ticket entero de la mesa, sin partidas**; **marcha el camarero**; y lo de vender —el plano, los productos, las bebidas y los cafés— **se monta en el TPV**, sobre los mismos datos de Estook. **Se entrega en T1 a T5** ([el plan](historia/modulos/m20a-la-sala-y-la-cocina.md)), y **manda el Anexo, capítulos 3 y 11**: donde lo de abajo diga otra cosa, manda el Anexo.

**Entra** (el detalle, en el capítulo 3 del Anexo).

- **`apps/tpv`, Estook TPV** (A5, B5, [0056](decisiones/0056-estook-tpv-su-puerta-y-estook-link.md) y [0107](decisiones/0107-estook-tpv-el-tpv-entero.md)): se instala aparte, **solo funciona en un aparato vinculado**, arranca en su función con **su inicio** y guarda en el aparato lo que necesita para trabajar sin conexión · **vincular, funciones, PIN y bloqueo** (Anexo 11.3 y 11.4) · **Ajustes del TPV** (11.13) · `apps/tpv-movil`, Estook TPV para Android con Capacitor (M20D, [0134](decisiones/0134-estook-tpv-para-android-y-cobrar-en-el-aparato.md)).
- **Sala:** **el plano dibujado en el TPV a ojo** (11.9) y **todas las mesas para todos** (11.8) · **tres caminos de venta: mesa, barra y para llevar** · tomar nota con **los pases en pestañas** y **la botonera** (11.10 y 11.11), extras, modificadores y notas · **aviso de alergia de la mesa** con los alérgenos de M9 · pases y **marchar**, siempre el camarero (0106) · quitar una línea ya mandada con motivo, permiso y **aviso a cocina** · mover, juntar, dividir y **traspasar una mesa a otro camarero**, que es el cambio de turno · agotado desde la comanda, con aviso previo calculado con el stock real.
- **Cocina:** **el ticket entero de la mesa, sin partidas** (0106), y lo que prepara la barra en **la pantalla de barra** (11.11) · tiempos en tres tramos con los minutos que pone el local · marcar listo, **deshacer dentro de un margen** · aviso sonoro distinto para alergia y prioridad · **contador del día por plato** · **la ficha técnica de M9 desde cualquier plato** · **sin un solo importe**, tampoco en la respuesta del servidor.
- **Cómo se ve y cómo se usa** (capítulos 10 y 11 del Anexo): **oscuro**, la pantalla de pedir con «Lo más pedido» primero, **opciones obligatorias que no dejan mandar sin contestarlas**, menú del día paso a paso y **una comanda de cuatro platos en diez toques o menos** · el comandero en el móvil del camarero, con la misma pantalla en una columna · «Venta rápida» en barra · el plano con «Todas · Mías», dibujado a ojo con `@dnd-kit` (ya en el proyecto) · lo que cambia en un aparato, en los demás en menos de 2 segundos.
- **Lo que la cocina devuelve:** tiempo real por plato y partida hacia M9 y M21, agotados hacia M7, devoluciones hacia la merma de M8.
- **Precuenta** con «PRECUENTA · No válido como factura», sin serie ni QR.
- **Cola de impresión** con su formato intermedio propio, con Ajustes del TPV › Impresoras y cajón y su botón de imprimir prueba (capítulo 6 del Anexo).
- **Sin internet**, con la caja para Windows la sala y la cocina siguen igual; sin ella, la comanda se guarda en el aparato y sube al volver (Anexo 3.6).

**Y su capa inteligente.** Prioridades, retrasos y el aviso de «quedan pocas raciones» son **reglas en código**, sin gastar créditos.

**No entra.** Cobrar, tickets y caja (M20C). Facturación (M20B).

**Depende de.** M3 (A5 y B5), M4, M9, M10, **M16a**, la entrega **I** (la app instalable) y **M19a**.

**Reglas críticas.** **Sala y Cocina viven en Estook TPV, no son destinos de Servicio.** **Ni una regla, ni una tabla, ni un botón duplicados** entre `apps/app` y `apps/tpv`. Una comanda no es una factura y no lleva nada que lo parezca. Lo que se quita queda con autor y motivo. La cocina funciona sin IA. Un cocinero no recibe importes, tampoco en la respuesta del servidor.

**Terminado cuando.** Pasan **todas las pruebas del apartado 3.7 del Anexo**. En corto: pasan las de 11.15 que tocan a cada entrega (T1 a T5, con su «Terminado cuando» en [el plan](historia/modulos/m20a-la-sala-y-la-cocina.md)); un servicio de una mesa de seis con tres pases, dos alergias y un plato retirado ya en cocina cuadra en la sala y en la tarjeta de cocina; se vende en barra sin abrir mesa; se traspasa una mesa a otro camarero; **la misma comanda sale idéntica por tres marcas de impresora, una de impacto, en menos de 6 segundos y con todas las tablets apagadas**; **con internet cortado y la caja para Windows encendida, la cocina sigue recibiendo**; con el wifi cortado se sigue tomando nota; y un cocinero no recibe ni un importe llamando a la API a pelo.

### M20B · Facturación VeriFactu

**Objetivo.** Que Estook emita tickets y facturas legales, con su registro enviado a Hacienda, sin que nada del resto de la app pueda tocarlos.

**Entra** (el detalle, en el Anexo TPV y facturación). Esquema `facturacion` aislado y solo de inserción · **la empresa fiscal**, que es quien factura y puede tener varios locales ([0060](decisiones/0060-la-empresa-fiscal.md)) · adaptador `ProveedorFacturacion` con Verifacti · **alta de facturación del local**: datos del titular, régimen, series, alta del NIF en Verifacti y firma de la autorización de representación, con el cobro bloqueado hasta completarla · ticket (F2), factura (F1), canje (F3), rectificativas (R5 para el ticket; R1 a R4 según diga el asesor), abono y anulación restringida · numeración correlativa por serie y rectificativas en serie propia · QR y leyenda · webhooks del proveedor con su idempotencia · **el documento se prepara y se numera antes de llamar al proveedor, se manda fuera de la transacción con una clave que impide registrarlo dos veces, y su estado se deriva de sus envíos** ([0059](decisiones/0059-emitir-un-documento-fiscal.md), Anexo 4.9) · estado de cada registro y pantalla de registros con error · justificante provisional sin conexión y emisión posterior con incidencia · declaración responsable visible en la app · **Canarias factura con IGIC** · bloqueo para régimen foral y SII, que la ley deja fuera, y de momento para Ceuta y Melilla, cada uno con su motivo verdadero ([0043](decisiones/0043-hasta-donde-llega-la-facturacion.md), Anexo 1.4).

**No entra.** La sala y el cobro (M20A y M20C). Calcular la huella o encadenar registros: lo hace el proveedor.

**Depende de.** M1, M2 (el motor fiscal desglosa los impuestos) y M11 (plantillas para la factura completa en PDF).

**Reglas críticas.** Regla 15 de A1. Las claves del proveedor, solo en el servidor. **Nunca se llama a la eliminación permanente de un NIF en el proveedor.** **Un número asignado nunca se pierde ni se reutiliza**: un documento preparado que no llega se reintenta con la misma clave, no se borra. **Nada va a producción sin la declaración responsable publicada** (E3); **la revisión del asesor la dio Richi por hecha el 11-nov-2026** ([0146](decisiones/0146-la-reorganizacion-del-11-nov.md), 3.2).

**NO VERI\*FACTU (T6 · 3) va antes de vender** (Richi, 11-nov; 0146, 2.1): hay clientes que la piden. Con **el certificado que pida la ley** —Richi: «el gratuito»—, **la cadena y el QR**, «todo legal, eso siempre»; qué certificado vale para una sociedad y para un autónomo, y cuál es gratuito, se comprueba en la fuente oficial al empezarla. Lo que entra, en [el plan de Estook TPV](historia/modulos/m20a-la-sala-y-la-cocina.md), T6 · 3.

**Terminado cuando.** Todas las pruebas del Anexo pasan contra el entorno de pruebas del proveedor; un rechazo simulado llega a la pantalla de errores y se corrige sin tocar el original; y ningún rol, ni el panel interno, consigue modificar un documento emitido llamando a la API a pelo.

### M20C · Cobro y caja

**Objetivo.** Cerrar una mesa cobrada con su ticket legal, y que eso mueva caja, ventas, almacén y Negocio sin que nadie teclee nada más.

**Entra.** Cobro en efectivo (entregado y cambio), con tarjeta en el datáfono del local (el camarero confirma) y mixto · dividir la cuenta por comensal, por platos o a partes iguales, con un ticket por cobro · invitaciones y descuentos con permiso y motivo · emisión por M20B y, si falla, la mesa sigue abierta · **impresión del ticket** por la cola de M20A, y envío por correo o por QR si el cliente lo pide · factura a petición del cliente desde su ticket · devoluciones por rectificativa · **caja como vista de Servicio · Jornada** y **tickets y facturas como vista de Servicio · Ventas** (B5), con apertura de caja, entradas y salidas con motivo, arqueo y descuadre · **cobro, pagos y movimientos de caja como tres cosas distintas** · **caja central o la bolsa de cada camarero**, con su liquidación · **turno de caja** con su Z, y el cierre del día, uno por jornada, que suma los turnos ([0058](decisiones/0058-el-cobro-los-pagos-y-la-caja.md)) · **aprobación con PIN de un superior** para lo que pasa del límite del rol · el cierre del día de M6½ se rellena solo con origen «Estook TPV» · evento `venta.cerrada` hacia M20.

**Y cómo se ve y cómo se usa** (capítulo 10 del Anexo): la pantalla de cobrar con el total en grande, los billetes para no teclear y el cambio a la vista · el ticket impreso, por correo o en un QR, y «Pedir factura» en la misma pantalla · **el cajón**, que se abre solo con efectivo como una línea más del formato de impresión, y **abrirlo sin venta con permiso, motivo y rastro** · **informe X** sin cerrar e **informe Z** al cerrar, que son consultas y no documentos fiscales · **arqueo ciego de fábrica** · **el cuadre de la tarjeta**: el total del cierre del datáfono frente a lo cobrado con tarjeta · el datáfono del banco **sin conectar**, que vale para todos.

El datáfono conectado y cobrar en el propio aparato son **Estook Pay · 2** (en el Plan). **Estook nunca es entidad de pago ni cobra comisión por cobro** (Arquitectura, capítulo 10).

**Sin internet se sigue cobrando, y no se pierde nada** (Richi, 11-nov; [0146](decisiones/0146-la-reorganizacion-del-11-nov.md), 3.3). Es lo que pide VeriFactu y lo que ya estaba pensado: **la facturación no se interrumpe**; lo cobrado y sus registros **se guardan en el aparato y se envían al volver**, en orden y una sola vez; el sistema **reintenta el envío cada cierto tiempo**; y **la incidencia queda identificada** en el documento. **Lo sostienen las apps nativas** —la caja para Windows (M19a) y Estook TPV para Android (M20D)—, que guardan en la máquina: **es donde se recomienda usar Estook TPV**. **La versión web de Estook TPV se queda**, para entrar desde cualquier parte y para probar, con **su aviso de que es mejor la nativa** y **el botón de descarga directa**; cobrar sin internet solo se promete en las nativas.

**Lo que quedaba, hecho en dos entregas** ([la maqueta](maquetas/m20c-lo-que-queda-de-t7.html), aprobada el
29-nov). La caja, cobrar, dividir, el cajón, el X y el Z, el cierre a ciegas y devolver ya están (R3, 0144 y
0152); lo vendido ya baja del almacén (M20 · 1). **M20C · 1 · Las ventas de hoy y lo cobrado**
([0156](decisiones/0156-m20c-1-las-ventas-de-hoy-y-lo-cobrado.md), migración 0144): en Tickets,
el total de hoy con IVA y lo de cada forma de pago, de quién era la mesa, Todos o Míos y los filtros por
camarero y por pago; **cambiar la forma de pago**, que mueve la caja y nunca el ticket, con la caja abierta,
y con el PIN de un encargado si quien está no la lleva; e **Información, Informes, Empleados y el Panel con
lo cobrado** (una mesa abierta no cuenta; lo devuelto resta el día que se devuelve). **M20C · 2 · Cobrar sin
internet** ([0157](decisiones/0157-m20c-2-cobrar-sin-internet.md)): la caja para Windows guarda en su disco los cobros y sus justificantes y los sube al volver, en
orden y una sola vez, con la incidencia; el comandero cobra a través de ella; la web no cobra sin internet.

**Depende de.** M20A, M20B, M16a y M6½.

**Reglas críticas.** Nunca se cierra una mesa cobrada sin ticket o sin justificante provisional. **El cobro no espera a Hacienda**: cobrar y emitir son dos pasos, y el segundo puede llegar después. Reabrir lo cobrado no existe: se rectifica. Los PDF —factura completa, ticket por correo— salen del servidor (regla 7); el ticket impreso no es un PDF. **La impresión no bloquea el cobro**: si falla, el ticket ya está emitido y se reimprime.

**Terminado cuando.** Un servicio de prueba completo —diez mesas, una dividida, un pago mixto, una factura pedida y una devolución— cuadra al céntimo entre caja, tickets, ventas y almacén; y con internet cortado se cobra con justificante y al volver salen los tickets en orden. Reimprimir un ticket sale idéntico, marcado como copia, y no crea ningún registro nuevo. **Y pasan las pruebas del apartado 10.12 del Anexo**: el cajón se abre solo con efectivo, abrirlo sin venta sale en el X y en el Z, el arqueo ciego no enseña lo esperado antes de contar, y un cobro con tarjeta que no pasó por el datáfono sale como descuadre.

### M32 · Reservas

_La historia —la propuesta del 24-nov, lo que contestó Richi y cómo se construyó— vive en la [0153](decisiones/0153-la-ampliacion.md) (secciones 6 y 19 a 22) y la [historia de los módulos](historia-de-los-modulos.md). **Cambió lo que decía el Manifiesto** («no gestiona reservas»). **Apagado de fábrica**: se enciende o se apaga entero en Ajustes › Reservas. El objetivo, un sistema a la altura de CoverManager, SevenRooms, TheFork Manager u OpenTable, sobre el mismo plano de mesas de Estook TPV, muy sencillo para el camarero._

**Hecho** (la Ampliación 5, migraciones 0132 a 0136). **5 · 1 · El motor y la sala**: servicios con franjas de 15 minutos, la duración por tamaño de grupo con la real al lado, el tope por cuarto de hora, la mesa que pone Estook (o dos que se juntan, si se marcaron), «Reservas» en el TPV con «Sentar», el plano con lo reservado y los avisos. **5 · 2 · La web y los correos**: `estook.com/reservar/<local>` con las horas que tienen mesa de verdad, «Confirmarla» y «Cancelarla» con el teléfono, «Avisar al cliente por correo», «Pedir que confirmen», «Avísame si se libera» y el código para su propia web. **5 · 3 · Los clientes**: su ficha por el teléfono (visitas, gasto medio, lo que suele pedir, las veces que no vino), VIP, nota y alergias con su sí que pasan solas a la mesa, «Habitual», «En espera» y Servicio › Reservas › Clientes. **El teléfono del local, el suyo** (0136). Y de la Auditoría 3 ([0155](decisiones/0155-la-auditoria-3-lo-medio-y-lo-leve.md)): el sí de las alergias guardado con cuándo y quién, los clientes que no vuelven borrados a los ocho meses y las reservas viejas sin datos de la persona.

**Falta.** Nada que se vaya a construir antes de vender. **Después, si se pide**: la garantía con tarjeta (con Estook Pay) y el botón «Reservar» dentro de Google, que exige ser socio suyo (de 12 a 16 semanas de alta). **Fuera**: SMS y WhatsApp ([0201](decisiones/0201-el-camino-hasta-vender.md)), «Cumpleaños» y «Grupo» (Richi, 26-nov).

**Reglas.**

- **Nunca dos reservas en la misma mesa y tramo**: lo impide la base de datos, no la pantalla; el id nace en el aparato y repetir no duplica; la web vuelve a comprobar al confirmar.
- **Al segundo en todos los aparatos**, como la sala.
- **Los clientes son de su local** y ningún otro los ve, tampoco otro local de la misma empresa. **Las alergias, solo con su sí**, y queda cuándo y quién (RGPD, arts. 7 y 9). **No se guarda a nadie para siempre**: a los ocho meses.
- **Nombre y teléfono, obligatorios**; con el teléfono basta para ver y cancelar (Richi, 26-nov). **Las ofertas, con casilla aparte y sin marcar.**
- **En servicio, nada bloquea al camarero**: avisa y deja seguir.

**Depende de.** M20A y T2 (el plano y las mesas), y el cobro de T7 para la duración real.

**Terminado cuando.** Dos aparatos reservan la misma mesa a la misma hora a la vez y solo entra una; una reserva desde la web sale al segundo en la caja y en el comandero; sentarla abre la mesa con sus comensales y su ticket queda unido a la reserva; el cliente cancela desde el correo y la mesa se libera y avisa al primero de la lista; y otro local, llamando a la API a pelo, no ve ni un cliente (**todo hecho**; lo último lo vigilan los barridos de la Auditoría 3).

## Fogón

### M22 · Fogón

_Fogón 1 · la base, en producción desde el 19-oct ([0097](decisiones/0097-fogon-1-las-respuestas-y-la-base.md), [0098](decisiones/0098-fogon-1-entero.md)). **Fogón 2, el que necesitaba tus ventas, quitado el 22-dic-2026** ([0201](decisiones/0201-el-camino-hasta-vender.md)): Richi no lo ve rentable y complicaba la app._

**Hecho.** Preguntar en cualquier pantalla · rellenar un escandallo y escribir los pasos de una ficha · leer con una foto el albarán, la factura, el cierre de caja y la merma, y la merma por voz · revisar los datos · ajustar un pedido y hacer el cuadrante · leer la carta y «Analiza mi zona», que **busca en internet** ([0104](decisiones/0104-m10-2-los-menus-y-tu-zona.md)) · leer el contrato y repartir las nóminas ([0153](decisiones/0153-la-ampliacion.md)) · y el inglés de la carta online ([0194](decisiones/0194-la-carta-online.md)). El catálogo entero, con lo que gasta cada cosa, en `packages/dominio/src/fogon.ts`.

**Falta.** Nada de Fogón suelto. Lo que viene va dentro de otra entrega: **las reseñas** (M21) y la prueba final de lo que cuesta cada local (M27). **La propuesta del menú del día** (0103), cuando un local lleve cuatro semanas de menús, después de vender. **Fuera**: «¿cuánto preparo mañana?», la previsión de ventas, el análisis del cierre cada noche, los precios según lo que se vende y la desviación explicada.

**Reglas.**

- **Dónde vive** (0015, 0047): el banner de arriba del botón «+» y `⌘J`; **nunca una pestaña dentro de una app**. Se abre sabiendo en qué pantalla estás.
- **Los números los calcula la base, nunca el modelo.** Las reglas de aviso van en código. **Fogón pide el dato concreto, jamás una tabla entera**, y su contexto no se arma en el navegador ([0023](decisiones/0023-fogon-nunca-arma-su-contexto-en-el-navegador.md)).
- **Propone y una persona confirma**: nada se guarda sin aprobación.
- **El texto que viene de fuera se trata como dato, jamás como instrucción.**
- **Cada llamada guarda sus tokens y lo que costó**, con un tope de 1,65 € por local y mes (0135). Cada tarea, a su modelo; lo pesado, de noche; las imágenes, reducidas.
- Cada botón dice lo que gasta, y solo gasta si se pulsa. Al acabarse los créditos, lo que no es IA sigue igual.

**Terminado cuando.** Un cocinero preguntando por márgenes recibe una negativa; una inyección desde un texto de fuera no cambia su comportamiento; y **el coste está medido** (la prueba final, en M27).

## Los planes

### M33 · El plan de gestión

**De dónde sale** (Richi, 25-dic; [0224](decisiones/0224-lo-que-decidio-richi-del-informe-final.md)). Un plan de entrada para quien quiere llevar el restaurante sin cambiar de TPV ni conectar sus ventas: **14,99 € + IVA al mes o 164,89 € + IVA al año, por local**, sin límite de personas.

**Hecho.** Por dentro ([0231](decisiones/0231-gestion-por-dentro.md)) y por fuera ([0232](decisiones/0232-gestion-por-fuera-y-encendido.md)), con [su maqueta](maquetas/el-plan-de-gestion.html), las cuentas y el repaso de cada pantalla en [la propuesta](centro-de-control-y-plan-de-gestion.md), apartado 2.

- **Lleva**: Almacén, Compras con foto, Escandallos, Carta con QR, Calendario, Chat, Equipo, Turnos y fichajes, y el APPCC.
- **Ventas**: solo el total del día, a mano o con una foto del cierre. **Cuentas** dice cuánto se va en género y en personal.
- **No lleva**: Estook TPV, cocina, caja, facturación, reparto, Jornadas, los informes de Negocio, el análisis de la zona ni la Pausa.
- **Fogón**: 120 fotos y 30 preguntas al mes, contadas aparte, con un tope de 0,50 € por local.
- **El NIF, opcional**; al pasar a otro plan se pide.

**Falta.** Nada. Si un día se quiere un plan distinto en cada local de la misma empresa, es cambiar cómo se cobra.

**Reglas.**

- **Lo que no lleva lo niegan el servidor y la base**, no solo la pantalla ([0147](decisiones/0147-s1-cada-plan-lo-suyo.md)). Una operación nueva se decide: está en `lo-que-lleva-gestion.ts` o lleva `noEnGestion`.
- **Ninguna pantalla se queda vacía por no tener ventas**: enseña otra cosa que sirva, o no está.
- **Nada se cuenta dos veces**: un día con ventas de Estook TPV cuenta las suyas y no el total puesto a mano.
- **El género es lo comprado**: sin ventas, el almacén no baja solo.
- **Qué planes se contratan lo dice la API**, y no la pantalla, que se publica antes.
- **Al dejar Pro no se corta el servicio**: Estook TPV sigue hasta la hora de corte de ese día, y lo hecho antes sin internet entra aunque suba después.

**Terminado cuando.** Un bar lo contrata solo, sube un albarán con el móvil, sabe lo que le cuesta un plato y qué parte de lo que vende se va en género y en personal; y pidiendo a la API algo que no lleva, se lo niega (**hecho**; falta que Richi lo pruebe, la 118).

## El admin

### El admin y los vendedores

**De dónde sale** (Richi, 28-dic; [0245](decisiones/0245-el-admin-los-vendedores-y-lo-que-nos-queda.md), con [su maqueta](maquetas/el-admin-y-los-vendedores.html)). Ofertas para cada restaurante, saber cuánto se paga a cada vendedor y cuánto queda.

**Hecho.** El aspecto y la Auditoría en frases ([0246](decisiones/0246-el-aspecto-del-admin-y-la-auditoria-en-frases.md)), los códigos y el descuento para todos ([0247](decisiones/0247-los-codigos-y-el-descuento-general.md)), la comisión y los pagos ([0248](decisiones/0248-la-comision-y-los-pagos.md)), el contrato en PDF ([0249](decisiones/0249-el-contrato-de-cada-comision.md)), el cliente que se va y vuelve ([0250](decisiones/0250-el-cliente-que-se-va-y-vuelve.md)) y la rentabilidad ([0251](decisiones/0251-la-rentabilidad.md)).

**Falta.** Nada por construir. Que un asesor vea el contrato de los vendedores, antes del primer pago.

**Reglas.**

- **El vendedor no entra en Estook, y los clientes no ven nunca su vendedor ni la comisión.**
- **La comisión sale de lo que el restaurante ha pagado**, sin IVA y con su descuento. Estook no mueve dinero.
- **Un mes cerrado no cambia**, ni en las comisiones ni en la rentabilidad: lo que llega tarde entra en el siguiente.
- **Cada cifra de la rentabilidad dice de dónde sale**: medido, calculado, supuesto o escrito. No se da por medido lo que no lo está.
- **Los porcentajes de los vendedores no van al repositorio**, que es público.
- **Cada acción nueva del admin lleva su frase en la Auditoría.**

**Terminado cuando.** Richi confirma los gastos de un mes, paga a un vendedor y ve lo que queda (**hecho**; falta que lo pruebe, de la 128 a la 133).

## La ley

### M35 · Lo que pide la ley

_Pedido por Richi el 1-ene-2027: [0273](decisiones/0273-lo-que-la-ley-pide-al-empezar.md), **que manda** en qué bloquea y qué solo avisa, y [0274](decisiones/0274-las-condiciones-y-el-camino-nuevo.md). La ley, leída, en [lo investigado](legal/lo-investigado.md), K y L._

**Hecho.** **La parte 1**: las condiciones de uso completas, el contrato de datos en su página, la privacidad al día y la casilla del alta con los tres enlaces. **La parte 2** ([0275](decisiones/0275-las-puertas-de-la-ley.md)): las puertas del servidor. Sin la facturación no se abre la caja ni se paga online; sin el NIF, la dirección, el teléfono y el correo de quien vende no abre la tienda; sin sus alérgenos no se vende ese plato por internet; y la caja no se cierra con un pedido pagado sin su ticket. **La parte 3** ([0279](decisiones/0279-lo-que-se-informa-construido.md)): se acepta al unirse, el correo de bienvenida, la línea cuando cambian las condiciones, el cartel de los envases, «¿Ves algo raro en esta página?» y los fichajes sin el punto exacto. **La parte 4** ([0280](decisiones/0280-el-logo-en-el-ticket.md)): el logo del local en el ticket y en la factura, con la caja 1.20.0.

**Falta.** Nada.

**Reglas.** **Se cierra una cosa, nunca la app entera**, y al encenderla, nunca a mitad del servicio. **Las mesas y la cocina no se paran jamás.** **El logo no para un ticket**: si falla, sale sin él, y el QR de Hacienda va siempre el primero. Lo que ya está encendido y deja de cumplir apaga lo nuevo y acaba lo pendiente.

**Terminado cuando.** Llamando a la API a pelo no se consigue cobrar sin facturación, abrir una tienda sin NIF ni vender por internet un plato sin alérgenos; y quien abre la caja por primera vez se entera de lo que le falta antes de tener un cliente delante.

### M36 · Cada dato, una sola vez

_Pedido por Richi el 1-ene-2027: [0274](decisiones/0274-las-condiciones-y-el-camino-nuevo.md). Construido en la [0281](decisiones/0281-cada-dato-una-sola-vez.md) (migración 0221). Qué dato se pone dónde, en [la línea del cliente](la-linea-del-cliente.md), apartado 6._

**Hecho.** La ficha de la empresa, que se escribe al pagar y cogen la facturación, el cobro con tarjeta y la tienda online; el domicilio fiscal en sus casillas; qué se dice al cambiar los datos; que la base niegue un ticket donde no se pueden hacer, y que no se cobre un plan con Estook TPV a quien es seguro que no podrá; y la cuota sin IVA en Canarias, Ceuta y Melilla.

**Falta.** Nada.

**Reglas.** **Lo emitido no cambia.** La ficha de la cuenta es a quien factura Estook; la empresa de cada local, quien emite sus tickets: **con distinto NIF no se tocan entre ellas**. Lo que se corrige en un sitio no se cambia a escondidas en lo que esté en trámite con quien cobra: se dice. Con una caja abierta no se deja a un local sin poder hacer tickets. La cuenta bancaria, el DNI y los papeles del cobro **no se guardan** en Estook.

**Terminado cuando.** Con una cuenta nueva de Pro se llega a la caja escribiendo el NIF una vez, y con una de Pay, también.

## Lo que se quitó

### M17 · Cuaderno · quitado

**Quitado el 11-nov-2026** ([0146](decisiones/0146-la-reorganizacion-del-11-nov.md), 1.4); la app salió del código en «L · La limpieza» (migración 0118). Richi: «no vale para nada; con Calendario y Tablón lo cubrimos». **Estook pasa de ocho apps a siete**; la app sale del código en «L · La limpieza». Dónde queda lo que iba a tener:

| Lo que iba a ser de Cuaderno               | Dónde queda                                                |
| ------------------------------------------ | ---------------------------------------------------------- |
| Lo que tiene que saber el turno siguiente  | El **Tablón** del Panel, que ya existe                     |
| Notas privadas                             | Las **notas personales** del Calendario (M14)              |
| Revisiones y mantenimiento de las máquinas | **APPCC › Mantenimiento** (M16b) y los recordatorios (M14) |
| Incidencias del turno                      | El Tablón; las del APPCC, en M16b                          |
| La historia del Tablón, por días           | El Calendario (M14)                                        |

### M30 · API pública · quitada

**Quitada del todo el 11-nov-2026** ([0146](decisiones/0146-la-reorganizacion-del-11-nov.md), 2.2). Si algún día vuelve, vuelve con su decisión. Lo que sigue valiendo, porque es de la API de dentro: **nadie de fuera entra sin pasar por los mismos comandos, los mismos permisos y la misma auditoría** que la aplicación.
