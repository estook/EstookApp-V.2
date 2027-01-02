# Las lecciones del proyecto

> Lo que se aprendió fallando, en orden. Vivía en el apartado 5 de `ESTADO.md` hasta el
> 23 de septiembre de 2026, y se sacó aquí para que el estado se lea en cinco minutos:
> **aquí no se ha quitado nada**. Las quince reglas que no se discuten están en el
> [Plan de desarrollo](maestros/Estook-Plan-de-Desarrollo.md), parte A1; esto es lo que las completa.
>
> **Una lección que se puede convertir en prueba, se convierte** (la 9). Estas son las
> que todavía hay que tener en la cabeza, o las que explican por qué existe una prueba.

1. **Primero fusionar, después aplicar a Supabase.** La base nunca va por delante
   del código.
2. **«Terminado» solo si no quedan preguntas abiertas.**
3. **Una rama por entrega, y un pull request.** Nada entra en `main` sin él.
4. **Ante la duda, preguntar**, y preguntar explicado.
5. **Revisar lo propio antes de entregarlo**, y que esto no afirme nada falso.
6. **Un repaso después de fusionar vale la pena**: casi todos los fallos que
   quedaban eran algo construido y probado al que no llegaba nadie desde la pantalla.
7. **Si se toca una pantalla, `prueba:e2e:completa`.** `prueba:e2e` a secas prueba
   lo ya construido.
8. **Si el rojo es del servidor, mirar el puerto 5177**: Playwright reutiliza una
   API de pruebas viva con el código viejo.
9. **Una lección se convierte en prueba.** Escrita en un documento no impide nada.
10. **Una consulta que ninguna prueba llama es una consulta rota que aún no se sabe
    que lo está.** `pnpm cobertura` lo mide corriendo.
11. **Una excepción con una razón bonita sigue siendo un agujero.** Las listas de
    deuda sirven para no olvidar, no para justificar.
12. **Lo que no se mide, no está probado.** Contar nombres con `grep` no mide nada.
13. **Antes de mandar a alguien a hacer algo, comprobar que no está hecho ya.**
14. **`toBeVisible()` no ve el recorte.** Para saber si algo se ve, se pregunta al
    navegador qué hay en ese punto (`seVeDeVerdad`).
15. **Una prueba que compara el código con una copia del documento no compara
    nada.** `apps.prueba.ts` lee la tabla B5 del Plan.
16. **Un dato con dos dueños acaba con dos valores**, aunque sea una frase.
17. **Un andamio de pruebas no va en una pantalla de verdad.**
18. **Lo que toca un estado compartido, en un bloque, de una en una**, y ningún
    otro fichero tocándolo. **Y en un solo navegador de móvil**: el móvil pequeño y
    Safari comparten el Panel del móvil, y en la integración continua corren a la
    vez. Y no vale buscar «una cuenta que no toca nadie»: se probó con Luis, y otra
    prueba le añadía un segundo local. **Lo que cambia un ajuste del local, en un
    local nuevo** (la prueba del IVA crea el suyo).
19. **Guardar tarde es perder.** El retraso solo donde hay ráfaga; lo pendiente se
    manda al irse.
20. **Una sola cosa pinta la pantalla**: lo que se guarda se escribe en la caché.
21. **Se arregla lo que se ha visto**, no lo que uno deduce. Antes de quitar de
    más, se pregunta.
22. **Lo que salió en un iPhone se prueba con `CON_WEBKIT=1`.**
23. **Una prueba hace lo que hace una persona**: tocar algo e irse.
24. **Un rojo que no habla de lo probado casi nunca es del producto**: primero,
    quién sirve las pruebas.
25. **Una comprobación que hace dos cosas sin decirlo se lleva la segunda por
    delante.** Se escriben aparte.
26. **Lo que protege el dato y lo que lo enseña son dos capas**, y se prueban las dos.
27. **Una prueba nueva hay que verla fallar** con el arreglo quitado.
28. **El texto se escribe cuando el comportamiento existe.** Mientras, se dice lo
    que pasa.
29. **Cumplir el contraste no hace una buena pantalla**: se mira en el aparato.
30. **Un color que alguien elige se ajusta y se pinta**, y se le dice.
31. **Lo que una aplicación no elige, no se elige por ella.**
32. **Un tema se hace en las fichas, nunca en las pantallas.**
33. **Un permiso sin pantalla es una promesa rota.** Merma y fichar llevaban desde M1
    en la matriz sin dónde hacerse.
34. **Guardar sin decir que ha fallado es peor que no guardar.**
35. **Se prueba con el rol más pequeño que puede hacerlo.** La merma de la camarera
    solo falló entrando como ella.
36. **Una restricción de la base se prueba con el caso normal, no solo con el
    malo.** «Toda salida dice dónde» era correcta y dejaba sin cerrar el turno que
    alguien olvidó, que es lo más normal de corregir.
37. **Después de desplegar, se mira la base de verdad.** Cero paneles guardados en
    producción con todo en verde: el conductor de las pruebas no es el de
    producción. Lo que dependa del conductor se escribe para que dé igual
    (`::text::jsonb`), y `bd:comprobar-api` lo mira en Supabase.
38. **Las listas a Postgres, como texto** (`comoLista` y `::text::tipo[]`), por lo
    mismo que el JSON: una lista vacía de un tipo enumerado llegaba como `''`.
39. **Una consulta pide «ver»; un comando, «editar».** Y **el recorte de un local
    manda** sobre el permiso de la organización. Lo prueba `leer-con-ver.prueba.ts`.
40. **Una ficha que se abre desde varios sitios vive en la dirección** (`?pedido=`),
    no en un estado: así la abre el Panel, «Hoy» o el Calendario sin conocerse.
41. **Un precio de compra se escribe con o sin IVA, y se guarda sin él** (0033).
    Cada campo lo dice, con su tipo y la otra cifra calculada.
42. **Una vigencia se prueba con dos cambios el mismo día.** El salario fallaba solo
    la segunda vez, que es la de corregir una errata.
43. **Un catálogo que solo enseña lo que falta hace creer que lo quitado se pierde.**
    Se enseña todo, y lo puesto lo dice.
44. **Un permiso dice qué; la amplitud del rol, a quién** (0034).
45. **Un precio se lee con dos decimales.** Si no llega, se cambia de unidad; las
    cuentas siguen en milésimas.
46. **`current_date` es UTC, y no es «hoy».** La fecha la pone el servidor con la
    zona y la hora de corte del local (`jornadaDe`, regla 10). Lo cazó una prueba
    corriendo a las 00:30: lo congelado quedaba fechado el día anterior.
47. **La dirección del producto va en el código** ([0036](decisiones/0036-la-direccion-es-estook-com.md)).
    Estrenar `estook.com` dejó la app en blanco porque la raíz y los orígenes vivían
    en variables y secretos que había que acordarse de cambiar.
48. **Dos cosas en el mismo botón es no preguntar nada.** «Gastado o vendido» hacía
    imposible saber si por lo que salió entró dinero, que es de lo que cuelga el
    margen entero ([0037](decisiones/0037-lo-que-sale-de-camara-dice-si-se-vendio.md)).
49. **El dinero de un día tiene un solo dueño.** Si una salida de cámara sumara a las
    ganancias y además se metiera el papel de la caja, el día valdría el doble y no
    se vería: el total del mes saldría mal y todo lo demás parecería correcto.
50. **Una marca que sale en todos no marca nada.** «Sin verificar» se volvía a poner
    sola al guardar la ficha, salía en naranja en toda la lista y no se podía quitar
    desde ninguna parte. Un dato que no se puede corregir desde donde se lee es un
    dato que nadie corrige.
51. **Un filtro que solo funciona cuando la lista cabe entera es un filtro que
    miente.** Ya costó las vistas de Productos, y el libro de movimientos seguía
    buscando dentro de las cien líneas traídas. Toda lista que crece a diario va con
    su tramo de tiempo, su búsqueda en el servidor y su «Ver más».
52. **Restar el precio de carta menos el coste es regalarse el IVA como margen.** El
    de venta se ingresa y el de compra se recupera: la resta se hace con las dos
    cifras sin impuesto, y por eso la hace el dominio y no la pantalla.
53. **Un ingrediente no tiene precio de venta.** Lo que se vende es un plato, y su
    precio vive en la carta; lo que cuesta sale de su escandallo. Ponerle un precio
    de venta al género era inventarse un tercer sitio para un dato que ya tiene el
    suyo ([0037](decisiones/0037-lo-que-sale-de-camara-dice-si-se-vendio.md),
    corregida).
54. **Un dato que se pide dos veces acaba con dos respuestas.** Preguntar «cuánto
    has cobrado» al sacar género, teniendo la carta y la caja, era pedir la misma
    cifra por segunda vez.
55. **Acotar lo que se gestiona no es esconder el dato.** Meter la zona en la
    lectura del género dejó a una camarera sin poder apuntar la merma de una nata.
    Se lee todo el local; lo que se acota es la lista de Inventario y quién edita
    la ficha ([0038](decisiones/0038-cada-producto-es-de-una-zona.md)).
56. **Un catálogo cuenta dentro de lo que se está mirando.** «Carnes (14)» en la
    vista de sala, con cero al entrar, es peor que no ofrecer la categoría.
57. **Una marca sobre un total miente cuando es una parte.** «Congelado» sobre un
    producto de 43 kg del que hay 10 congelados decía que no quedaba nada fresco.
58. **Un recuento no pone a cero lo que no se ha contado**, salvo que se diga a
    propósito y se enseñe cuántos se van a vaciar. Contar la cámara el martes y el
    almacén el jueves es lo normal.
59. **Una cifra elige su tamaño por lo que ocupa escrita.** «128 h 45 min» a 34 px
    parte en dos líneas; «9 l» a 20 px desperdicia la tarjeta.
60. **Un botón que se mueve no se deja pulsar.** El temblor va en la tarjeta; los
    controles, quietos. Lo cazó Playwright esperando a que el «quitar» parase.
61. **Una flecha compara lo mismo con lo mismo**: el periodo con el anterior del
    mismo largo, una proporción sobre el periodo entero, y un día sin caja como
    «no se sabe», no como cero. De nada a algo no hay flecha.
62. **Que un título no se vea ya no dice que se haya quitado.** Desde que lo vacío
    se aparta, las pruebas de quitar miran la casilla (`data-widget`), y las de
    ver aceptan «se ve» o «está nombrado en la línea».
63. **Lo que cuesta dinero se cuenta antes de gastarlo**, en una sola orden que solo
    suma si queda sitio. Un aviso de presupuesto avisa y sigue cobrando.
64. **Una integración se construye con su puerto y uno de mentira**, y se enciende
    con la clave. Sin clave se dice, no se rompe (0022, 0040).
65. **Un nombre de clave se comprueba contra la API de verdad antes de apuntarlo.**
    `GOOGLE_BUSINESS_KEY` llevaba desde M5 en la lista y esa API no usa claves.
66. **Un pull request encadenado no cambia de base solo** si la rama de abajo no se
    borra. La #50 apuntaba a la rama del Panel; al fusionarla, la #49 ya estaba en
    `main`, y Google acabó en una rama que nadie iba a fusionar. **Los pull requests
    van a `main`**, y si uno depende de otro, se dice y se fusiona en orden.
67. **Una sesión vale para un sitio.** La del admin y la de la app no se cruzan aunque
    sean de la misma persona, y lo decide el despachador, no la pantalla: un token
    olvidado en la tablet del pase no puede abrir el admin.
68. **Una pieza que se renderiza dos veces se busca por la que se ve.** La tabla pinta
    la de escritorio y las tarjetas del móvil a la vez, una oculta: `getByText` a secas
    encuentra dos, o la que no se ve (`filter({ visible: true })`).
69. **Una puerta nueva se prueba con cada estado de la sesión**: sin segundo factor,
    con él a medias y **con la contraseña por cambiar**. La del admin miraba los dos
    primeros y dejaba leer con la contraseña de un solo uso; lo vio el repaso, no las
    pruebas.
70. **Lo que da un acceso tiene que poder rescatarlo.** El admin nació sin forma de
    volver a entrar si se perdía la contraseña o el móvil: una puerta sin llave de
    repuesto es una puerta que un día hay que tirar.
71. **Cambiar un documento maestro es cambiar el código.** La prueba de B5 lee la tabla
    del Plan **del fichero**, así que poner el Plan 1.2 en su sitio puso la integración
    en rojo al momento: la tabla decía «En marcha · Caja · Cierre» y el catálogo decía
    otra cosa. **Eso es la prueba funcionando**, no un estorbo. Un documento maestro que
    nadie compara con el código es un documento que se queda atrás en silencio.
72. **Se entra por lo que existe, no por lo primero de la lista.** Las tablas del Plan
    se escriben en el orden en el que se entienden —«En marcha · Caja · Cierre» es el
    orden de un día—, no en el que se construyen. Con `vistas[0]`, Servicio habría
    abierto en «En marcha», que es M16, y el cierre de caja de M6½ —lo único que
    funciona ahí— habría quedado detrás de un cartel. Es la pestaña muerta de B5 un
    piso más abajo, y se arregla igual: `dondeEntraEnElDestino`.
73. **Dos sitios que deciden lo mismo acaban decidiendo distinto.** La dirección a la
    que se redirige y la vista que se pinta las calculaban `rutaDe` y `PantallaDeApp`
    por separado. Mientras el criterio era «la primera» daba igual; en cuanto dejó de
    serlo, habrían sido dos criterios y un bucle de redirecciones. Ahora los dos llaman
    a la misma función (regla 6).
74. **Un número escrito en un documento envejece solo.** El mapa decía «el módulo 22 de
    36» y el Plan decía «los cinco documentos» cuando ya eran seis. Si un número no lo
    comprueba nadie, o se quita o se le pone una prueba: la de las fichas de módulo
    pasó de 31 a 34 y saltó sola.
75. **Tener un dominio verificado y enviar desde él son dos cosas.** `estook.com`
    llevaba verificado en Resend desde el 17 de septiembre, y crear cuenta no
    funcionaba: `CORREO_REMITENTE` estaba puesto a `estookapp@gmail.com` —el correo de
    la cuenta, que es lo que parece razonable— y **desde Gmail no se envía**. Se buscó
    el fallo un día entero en el sitio equivocado. Ahora el servidor **comprueba el
    remitente antes de llamar a Resend** y, si es de un correo gratuito, lo dice y usa
    el de siempre en vez de quedarse sin mandar nada.
76. **Cuando algo de fuera falla, lo primero es leer lo que contesta, no deducirlo.**
    El motivo literal —«The gmail.com domain is not verified»— llevaba un día en el
    registro del servidor, con todas las letras. Mientras no se miró, se estuvo
    adivinando; en cuanto se miró, el arreglo fue cambiar un secreto. **La suposición
    más razonable no es un diagnóstico.**
77. **Un «terminado cuando» que no comprueba nadie no está terminado.** El modo cocina
    se dio por hecho con las pruebas de sus fichas, y su criterio pedía medir las
    pantallas. La prueba que las mide encontró tres fallos el primer día, uno de ellos
    desde M3: la letra grande y el modo cocina **no se aplicaban al abrir la app**.
78. **Cumplir en la ficha no es cumplir en la pantalla.** Una clase de utilidad
    (`min-h-[36px]`) gana a cualquier regla de la capa base, y un color con
    significado (el rojo, el acento de la app) no es un gris. Lo que se promete para
    toda la aplicación se mide en el navegador, pantalla a pantalla (`modo-cocina.spec.ts`).
79. **Una cifra que ya sale en otra pantalla se cuenta como allí**, y una prueba las
    compara. Y **lo que se tiene no se suma**: el valor de la cámara de una semana es
    una foto del último día, no siete fotos juntas.
80. **Una caché solo dice la verdad si sabe qué la ensucia.** Las cifras con flecha se
    guardaban un minuto y ni cerrar la caja ni apuntar una merma las refrescaban. Lo
    que cambia un dato refresca **todo** lo que lo enseña.
81. **Una prueba que pasa por el orden en que se ejecutan no prueba nada.** Las cifras
    de Inventario pasaban solo porque otra prueba, antes, daba de alta un producto.
    Cada prueba se prepara lo suyo.
82. **Una rejilla por filas estira lo corto.** Una fila mide lo que su tarjeta más alta,
    así que la de tres líneas acababa con ochocientos píxeles de nada. Varias tarjetas
    en una pantalla van en `Mosaico` (0045).
83. **Un color se mide en los dos temas, y también cuando va de fondo.** «7 días» iba
    en `bg-charcoal text-superficie`: blanco sobre casi negro en claro y 1,4:1 en
    oscuro. Llevaba así desde M6½ porque la prueba de contraste mira la paleta, no las
    parejas que escribe cada pantalla. Ahora hay una que busca esa pareja.
84. **Dos copias de una paleta acaban siendo dos paletas.** «El del sistema» en claro
    seguía con el fondo de B1 tres semanas después de que el tema claro lo cambiara.
    Lo que se escribe dos veces se compara en una prueba, o no se escribe dos veces.
85. **Lo que todavía no existe no se enseña en la pantalla que se usa.** Una tarjeta de
    «lo que falta por venir» o un botón apagado con su módulo en mitad del día a día
    son texto sobre el futuro que alguien tiene que leer cada vez. Va en el menú
    («Llega después») y en el plan.
86. **Un documento se sube igual que el código: con `verifica` antes.** Los pasos de V
    se subieron sin pasarla, con los tres comandos
    escritos `.estook.cmd` sin la barra, que PowerShell no encuentra,
    y con la carpeta rota; la prueba del lanzador lo cazó en GitHub, no aquí. Y al escribir un fichero desde la consola, **las barras
    `\` se las come la consola**: se escribe con el editor, no con `sed` ni `node -e`.
87. **Un rojo dentro de una vuelta en verde también se mira, y un arreglo se comprueba
    en el sitio donde falló.** «1 flaky» quiere decir que una prueba falló y pasó al
    repetirla. El 22-sep era Safari («WebKit encountered an internal error») al
    recargar; se cambió a abrir la dirección otra vez y se dio por arreglado **sin
    verlo en la integración continua**, que es el único sitio donde corre Safari. El
    23-sep volvió a pasar, al abrir. Es el motor del navegador antes de cargar nada, no
    Estook: ahora las diez ayudas de entrar abren con `abrirSinQueSeCaiga` (`pruebas/e2e/abrir.ts`),
    que repite una vez **solo con ese error**, y una prueba vigila que no tape ningún otro.
88. **Una puerta que va a decir que no, lo dice antes de pedir nada más.** Pedir el
    código del segundo factor para luego contestar «no tienes negocio» abría una sesión
    inútil y hacía creer que las cuentas se mezclaban. Y **una pantalla que pide algo
    dice a quién se lo pide**: el código sin el correo delante no se sabe de quién es.
89. **Lo que se descarga a trozos necesita una red debajo.** Partir la app para que
    abra rápido (B7) crea un fallo nuevo: el trozo que no llega. Sin nada que lo recoja,
    la primera versión que se publica con la app abierta deja pantallas en blanco. Lo
    cazó una prueba de Safari que falló una vez; mirado a fondo, no era Safari.
90. **Una regla que se puede saltar, un día se salta.** «Primero migrar, después
    desplegar» estaba escrita en cada paso, y la #64 se desplegó sin la `0040`: Equipo
    dejó de funcionar. Ahora el despliegue lo comprueba y no deja pasar
    (`la-base-va-al-dia.mjs`). Lo que protege producción lo hace la máquina, no la memoria.
91. **«No he podido leerlo» no es «no puedes» ni «no hay nada».** El widget de fichar le
    dijo al director que su acceso no incluía fichar, y los demás, sin datos, decían que
    no caducaba nada. Un dato que no ha llegado se dice así, con su botón de volver a
    intentarlo; nunca se pinta como una respuesta.
92. **Un título que cuenta, cuenta lo que se enseña.** «11 productos por debajo del
    mínimo» encima de tres: el número era el de todo el local, fuese cual fuese la vista.
    Y «Bajo mínimo» traía los cincuenta primeros y filtraba después, así que se perdía
    los del final del abecedario. El total lo da la misma consulta que la lista
    (`cuantosCumplen`), y una prueba lo mira en cada vista y partida en páginas.
    **Y contar no puede costar lo que enseñar**: el primer arreglo contaba con
    `count(*) over ()` y obligaba a calcular lo caro de todos los productos, no de los
    cincuenta de la página; la lista tardaba el doble. Se vio por una prueba de Safari
    que tardó más de la cuenta, y se **midió** antes de tocar nada. Y medir consulta
    a consulta encontró lo que nadie sospechaba: el precio vigente, pedido producto a
    producto, era casi todo el tiempo de la pantalla. **Lo lento no se adivina: se
    cronometra**, y lo que no cambia el número se deshace.
93. **Lo que no puede pasar en la cámara no puede pasar en el libro.** Tirar cinco kilos
    de los dos que hay dejaba el producto en negativo sin decir nada. La pantalla lo
    avisa, y **el servidor lo impide** (`mas_de_lo_que_hay`), porque la pantalla no se
    puede garantizar (regla 4).
94. **«En línea» es tener la app delante, no tener una sesión.** Una sesión dura días.
    Y lo que depende de las políticas de otra tabla se prueba con el rol más pequeño que
    lo mira: el jefe de cocina veía a todos fuera de línea porque no puede leer sesiones
    ajenas (regla 35, otra vez). Y un aviso que sale cuando la página se esconde puede
    salir justo antes de que se vaya: Safari corta la petición y lo cuenta como un fallo.
    Ese aviso espera un segundo y no sale si la página se va (`pagehide`).
95. **Un trabajo nocturno que no lanza nadie no existe.** Las claves de idempotencia
    caducadas las tenía que tirar un proceso de fondo que todavía no tiene reloj: en
    producción había 440. Lo que tiene que pasar pasa en un camino que ya se recorre.
96. **Una costumbre que llega tarde deja atrás lo de antes.** Desde M4 toda función con
    privilegio nace cerrada, y las siete de antes se quedaron abiertas. La prueba no
    nombra ninguna: mira todas, así que la próxima que se olvide no pasa.
97. **Cumplir en la paleta no es cumplir en la pantalla.** Cada ficha llegaba a su
    contraste, y la pestaña elegida de cada vista pintaba su nombre en el color de la
    app: en claro, el ámbar de Inventario sobre blanco daba 3,46:1. Lo encontró medir
    cada texto contra el fondo que tiene debajo, en pantallas de verdad. Y **se mide en
    el móvil también**: la barra de abajo solo existe ahí, y era la mitad del fallo.
98. **Una captura solo se compara con otra del mismo sistema.** La letra se suaviza
    distinto en Windows y en Linux, y distinto en dos versiones de Ubuntu. Las de
    referencia son las de la integración continua, con su Ubuntu fijo; las de otro
    ordenador son para mirar. Y lo que sale en la foto no puede depender de lo que otra
    prueba esté haciendo a la vez: por eso las hace una persona con la que no entra
    nadie más.
99. **Un navegador que no sabe hacer algo a veces no lo dice.** Safari, pedido un WebP
    desde un lienzo, devuelve un PNG sin avisar. Se mira qué ha salido de verdad, no lo
    que se pidió.
100. **Lo que dice ser un fichero no lo es hasta que se miran sus primeros bytes.** El
     tipo lo manda quien llama; la firma del formato, no. Vale para las fotos y valía,
     sin mirarse, para el logo.
101. **Un tope que no se ve con una persona se ve con dos recargas.** La API iba por el
     agrupador de Supabase en modo sesión, que admite quince clientes a la vez. Con las
     pruebas y con una persona mirando nunca se llegaba; con Richi recargando dos veces
     en el móvil, sí. Se encontró **midiendo**: treinta consultas a la vez contra
     producción, quince fallaban. Lo que cuenta conexiones se prueba con una ráfaga.
102. **Un fallo del servidor no es «no has entrado».** Si preguntar «¿quién soy?»
     fallaba por lo que fuera, la app enseñaba la pantalla de entrar con la sesión
     guardada. Solo el servidor diciendo `sin_sesion` manda a entrar; lo demás se
     reintenta y se dice como lo que es.
103. **Un hueco flexible no se estrecha por debajo de su palabra.** `flex-1` sin
     `min-w-0` no deja que el recorte actúe: el nombre del producto se quedó con 50 px
     (y a 320 px, con cero) y la barra de abajo se salía por los lados. Y partir por
     cualquier letra (`overflow-wrap:anywhere`) tapa el problema en vez de dar sitio:
     lo que se da es ancho, y se parte por palabras.
104. **Quitar lo que alguien está esperando lo deja esperando para siempre.** Vaciar la
     caché con `removeQueries` cuando una pantalla ya ha pedido lo suyo la deja mirando
     una consulta que nadie vuelve a pedir. Para tirar lo de antes y seguir, se
     reinicia (`resetQueries`). Y el orden importa: React monta a los hijos antes de que
     corra el efecto del padre.
105. **Lo que solo se puede leer una vez no se repite a ciegas.** Repetir una navegación
     porque el navegador se cayó está bien, salvo si la primera ya gastó algo, como la
     vuelta de Google. Quien abre algo de un solo uso dice cómo volver a prepararlo.
106. **Cada fecha con su reloj.** La caja y las cifras cuentan con la jornada, que corta
     a la hora de corte del local; las caducidades y las compras, con el calendario, que
     es el de la fecha impresa y el del proveedor. Juntar las dos en una pantalla es
     elegir, cosa a cosa, cuál manda. Se ve de madrugada, así que se prueba de madrugada.
107. **No se cambia de rama con una batería corriendo.** La API de pruebas se levanta
     desde el código: cambiar de rama a mitad hace que unas pruebas corran contra un
     código y otras contra otro, y los rojos no significan nada. Se repite entera.
108. **Una persona de las pruebas es de todas las pruebas a la vez.** La prueba de «el
     Panel no puede leer» daba por hecho que Rosa tenía el widget de fichar, y las del
     Panel, en otro fichero y al mismo tiempo, se lo quitaban. Pasaba sola y fallaba en
     compañía. Lo que otra prueba puede cambiar no se da por hecho: se contesta en la
     propia prueba, o se prueba dentro del mismo bloque, que corre en fila.
109. **De lo que se repite hay que guardar el intento que falla.** Playwright grababa
     el rastro de la segunda vuelta, la que pasa, y el informe solo se subía con la
     ejecución en rojo: de cada prueba de Safari repetida no quedaba nada de cuando
     falló, y cada vez era una distinta. Sin ese rastro no se arregla, se espera a que
     no pase. Se graba la primera vuelta y se guarda si falla, también en verde. La
     siguiente repetida, con su rastro, resultó ser un fallo de verdad del Panel.
110. **Lo que se estira a lo ancho no puede llevar nada redondo.** La línea de las
     cifras es un SVG que se estira a lo ancho de la tarjeta; un día suelto se pintaba
     como un círculo dentro, y en el móvil salía como una raya achatada que parecía un
     fallo. Lo redondo va fuera del dibujo, en tanto por ciento. Y un hueco en los
     datos se dice en discontinuo, no dejando piezas sueltas.
111. **Una consulta apagada está pendiente para siempre.** En TanStack 5, `isPending`
     es «no hay datos todavía», y una consulta con `enabled: false` no los tendrá
     nunca: la ficha cerrada dejaba un «Cargando» vivo y escondido. Lo que se enseña
     mientras llega es `isLoading`, que además pide que se esté pidiendo.
112. **Una rejilla sin columnas dichas crece con la línea más larga.** Sin
     `grid-cols-1`, la columna implícita toma el ancho mínimo de su contenido, y un
     texto que no se parte la ensancha más allá de la pantalla. Se dice la columna
     (`minmax(0, 1fr)`) y el recorte vuelve a funcionar.
113. **Lo que aparece encima de un botón mueve el botón.** «Continuar con Google»
     salía al contestar el servidor, encima del formulario, y lo empujaba 94 px: quien
     pulsaba «Entrar» en ese momento tocaba el aire. Lo cazó Safari, el más lento, una
     vez de cada muchas. Lo que va a llegar ocupa su sitio desde el principio.
114. **Una ruta nueva puede tapar a las de siempre.** El latido del reloj se escribió como
     `/v:version/tareas/latir`, al lado de las consultas y los comandos, y el enrutador
     de Hono dejó de encontrar **todas** las rutas: 404 en cada petición. Ni escrita a
     mano como `/v1/…` se arreglaba. Lo que no es de la app va fuera de `/v1`
     (`/tareas/latir`, `/stripe/aviso`), y una prueba mira que las de siempre siguen.
115. **Quien entra sin poder entrar se queda sin sitio.** Una cuenta sin pagar abre la
     sesión sin local, porque va a elegir su plan. Al pagar, la decisión ya le da su
     local, pero la sesión no se enteraba, y cada comando decía «hay que estar dentro de
     un local». Lo que cambia a dónde entra alguien pone al día su sesión en el mismo
     paso; y `quien_soy`, por si el cambio llegó por otro camino (el aviso de Stripe).
116. **En el iPhone, `:has(:empty)` no se vuelve a mirar.** La zona de atención del Panel
     se escondía con `:not(:has(>:not(:empty)))`; «Hoy» llega después que lo demás, y
     WebKit —todos los navegadores del iPhone— no volvía a mirar el selector al llenarse:
     la zona se quedaba escondida hasta que algo repintaba. En Chrome no pasa, así que
     ninguna prueba de pantalla lo veía. Lo que se esconde por estar vacío lo decide la
     página (`usarSinNadaDentro`), y una prueba lee el código para que no vuelva.
117. **Lo `fixed` abajo se pega al visor de maquetación, no a la pantalla.** Con la app
     instalada en el iPhone, al cerrar el teclado el visor visible se queda desplazado,
     y la barra de abajo se quedaba a media pantalla. Lo pegado abajo mide
     `visualViewport` y baja lo que se ha quedado colgado; y con el teclado abierto, se
     aparta. No se reproduce en un navegador de pruebas: la prueba finge el visor.
118. **Renombrar un fichero cambia cuándo se ejecuta.** Las semillas se cargan por orden
     alfabético, y `inventario.sql` renombrada a `almacen.sql` pasaba a ir antes de las
     que crean los locales: siete locales sin categorías. Lo cazó la prueba de
     migraciones. El nombre de un fichero que se ordena solo es parte de su contrato.
119. **Cambiar de nombre un permiso es leer las políticas, no reescribirlas.** El permiso
     `app.inventario` estaba escrito en 23 políticas. Copiarlas a mano en la migración
     era la forma de colar una diferencia; la `0048` las lee de `pg_policies` y solo
     cambia el nombre, y deshacerla hace lo contrario.
120. **Una prueba con un día fijo caduca si la base apunta con su `now()`.** Las del pago
     fijaban el reloj en el 25-sep, y el cobro fallido lo fechaba la base con la hora de
     verdad: al día siguiente, «ocho días después» ya no lo era y la prueba cayó sola, sin
     tocar nada. Lo que la prueba mueve en el tiempo se cuenta desde hoy.
121. **Una hoja que espera a recargar la pantalla para cerrarse parece rota.** El Tablón
     esperaba a que el Panel volviera a pedir sus datos antes de cerrar la hoja: con la red
     lenta se quedaba abierta sin decir nada. Guardado es guardado: se cierra, y lo de
     detrás se pone al día solo.
122. **Lo que se esconde cuando está vacío no se echa en falta: no se sabe que existe.**
     El Tablón, «Hoy» y cuatro tarjetas del Panel se escondían sin nada dentro. Parecía
     limpio, y Richi, que lo había pedido, no encontraba el Tablón. Un sitio que dice «sin
     avisos» enseña que existe y que está al día; uno que no sale, ni lo uno ni lo otro.
123. **Un interruptor que se apaga al salir no se puede anidar.** `enNombreDelSistema`
     ponía el modo sistema y al acabar lo apagaba. El reloj, ya como sistema, manda los
     correos de los avisos, que también lo piden: la llamada de dentro apagaba el modo a
     la de fuera a mitad de camino. Al salir se deja **como estaba**, no apagado.
124. **Lo que se ve al momento todavía no está guardado.** Ajustes → Avisos cambia el
     interruptor en pantalla y guarda por detrás; la prueba recargaba antes de que llegara
     al servidor, y una vez de cada tres el cambio se perdía. No era la base ni otra
     prueba a la vez: era no esperar. Antes de recargar, se espera a la respuesta.
125. **Lo último que se toca también pasa por `verifica`, aunque sea un documento.** La #76
     salió en rojo por dos cosas escritas después de la última pasada: la guía de Richi con
     `.estook.cmd` sin la barra (la barra se la comió el guion que la escribió) y una
     prueba que recargaba con `page.reload` en vez de `recargarSinQueSeCaiga`. Las dos
     tenían su prueba, y las dos la habrían cazado en local. Y de paso: en el Safari de
     la integración continua, un clic forzado en una casilla escondida no llega; se toca
     lo que se ve.
126. **Una regla de ortografía escrita con una letra de más se equivoca callada.** `enumerar`
     cambiaba la «y» por «e» ante **cualquier** palabra con «h», y el aviso de lo bajo
     mínimo decía «tomate e harina». La prueba tenía «hígado» y «hielo», los dos casos
     difíciles, y ninguno de los fáciles. La «e» va solo ante el sonido «i» (`i-`, `hi-`,
     no `hie-`), y la prueba lleva ahora «harina» y «huevos».
127. **Una pantalla con captura de referencia que cambia a propósito sale en rojo en GitHub
     la primera vez, y en Windows no se ve.** R2 añadió filas a Ajustes → Avisos, que tiene
     su captura (0052), y las capturas solo se comparan en Linux: en local todo verde y en
     GitHub cuatro rojas. Antes de subir se mira qué pantallas tocadas tienen captura
     (`capturas.spec.ts`, `PANTALLAS`) y se avisa de que tocará `pnpm capturas:traer`.
128. **Una prueba que cuenta desde hoy se pasa la semana entera antes de darla por buena.**
     `el-pedido-los-informes-y-google.prueba.ts` pasó en GitHub el domingo 27-sep y falló el
     martes 29 en el ordenador. Dos fallos, y ninguno de la app: los martes, un pedido de
     otra prueba llegaba justo el día del reparto que mira el reloj, y el reloj entendía
     —bien— que ya estaba pedido; y los lunes entre las 00:00 y la hora de corte, la
     jornada del local todavía es la del domingo y la semana no está cerrada. Una sola
     vuelta no lo ve nunca: `pnpm prueba:semana` pasa las pruebas en veintiséis días y
     horas (mueve también el reloj de la base de las pruebas), y se usa al escribir o
     tocar una prueba con fechas. Lo de la lección 120 sigue: contar desde hoy, y además,
     comprobarlo toda la semana.
129. **Compartir no es guardar, y los ordenadores también saben compartir.** El botón del
     PDF compartía si el aparato sabía y solo descargaba si no, pensando en «móvil
     comparte, ordenador descarga». En el Windows de Richi, Chrome sabe compartir, así que
     solo salía la hoja de compartir y el PDF no se podía guardar. Ahora se descarga
     siempre y «Compartir» sale al lado; la prueba finge un aparato que sabe compartir,
     que es el caso que falló (30-sep).
130. **Cambiar de pantalla antes de volver a preguntar enseña lo de antes.** El recado del
     alta refrescaba la sesión, la app saltaba al alta, y el alta pintaba lo que tenía
     guardado —«terminada», o sea «Ya está»— mientras volvía a preguntar. Con el servidor
     cargado se quedaba ahí: dos rojos seguidos en la batería entera y ninguno suelto. Se
     pregunta primero y se cambia de pantalla después (`TarjetasDelPanel.tsx`).
131. **Guardar «lo último que se vio» se suma, no se pisa.** Al abrir con mala señal, los
     primeros segundos la app todavía no tiene nada leído, y guardar entonces borraba lo
     bueno de la vez anterior: sin señal salía el Panel vacío. Lo cazó una captura, no una
     prueba. Ahora se guarda sumando a lo que había y, como mucho, cada dos segundos
     (`cacheGuardada.ts`, I · 0070).
132. **Un fallo de red no es «sin conexión».** Con una sola petición fallida la app se daba
     por desconectada entera. Ahora lo dice el navegador o una pregunta a `/salud`: sin
     las dos cosas, es un fallo de esa petición y se dice como tal (`red.ts`). Y al revés:
     **una señal colgada no falla**, se queda esperando minutos. Si `quien_soy` no contesta
     en cuatro segundos y `/salud` tampoco en tres, es «sin conexión» y se enseña lo
     guardado; se vio con «Cargando tu sesión» fijo en la prueba de la señal mala.
133. **Lo guardado se enseña solo sin señal.** Recuperarlo siempre al abrir enseñaba un
     momento lo de antes —el Panel viejo, el local que ya no era— aunque hubiera red. Se
     recupera al abrir sin red, o cuando el servidor no contesta por falta de conexión.
134. **Una consulta en pausa sin datos no es «sin entrar».** Sin red y sin nada guardado,
     la sesión parecía cerrada y salía la pantalla de entrar. «Sin servidor» incluye ahora
     la pausa sin datos, y se espera a la vuelta (`ProveedorDeSesion.tsx`).
135. **Salir no espera al trabajador de servicio.** Cerrar sesión pedía el registro del
     trabajador «cuando esté listo», y en un navegador sin él tardaba cinco segundos en
     salir. Se pregunta si hay uno y, si no, se sigue. Y lo que viene de internet (el logo
     del local) no está sin señal: se pinta lo de repuesto, nunca una imagen rota.
136. **Un tope que ya se roza no avisa: corta.** «Construccion y presupuestos» tenía 25
     minutos y en una vuelta buena gastaba 22. Con las pruebas de I y un día en que GitHub
     tardó 19 minutos en bajar los navegadores, se canceló a medias, sin un solo rojo de la
     app, y Richi se encontró un pull request que no podía fusionar sin saber por qué. El
     trabajo pasa a 40 minutos y bajar los navegadores tiene su tope de 10 (1-oct). Cuando
     una vuelta buena pase de los 30, se mira antes de que vuelva a cortar.
137. **Lo que el navegador corta al cambiar de página no es «sin red».** Cada petición
     cortada lanzaba al momento una pregunta a `/salud`, que también se cortaba, y Safari
     apunta esos cortes como «access control checks»: en WebKit, la prueba de las ocho
     apps salía en rojo y en Chrome no. Ahora se espera un instante, se pregunta una sola
     vez aunque fallen varias, y nada si la página se está yendo o la app canceló la
     petición (`red.ts`). WebKit no arranca en el Windows de trabajo: lo de Safari solo lo
     ve GitHub, así que se lee entero su rojo antes de suponer nada.
138. **Una lista que se filtra en el servidor se mueve después de escribir.** El buscador
     de Clientes del admin pregunta 300 ms después de dejar de escribir y, mientras, sigue
     enseñando a todos. La prueba pulsaba la fila del cliente en ese momento; al llegar la
     respuesta la fila subía arriba y el toque caía en el hueco. En Safari salió una vez
     repetida («flaky») el 2-oct. Ahora se espera a «1 cliente» antes de pulsar
     (`los-clientes.spec.ts`): lo mismo que hace una persona, mirar antes de tocar.
139. **El tope de los navegadores, con margen de verdad.** Los 10 minutos de la lección 136
     se quedaron cortos al día siguiente: el espejo de Ubuntu de GitHub iba a 200 KB/s y
     cortó la vuelta sin probar nada. Pasa a 15; con los 21 de una vuelta buena, el trabajo
     sigue cabiendo en sus 40. Un rojo en «Instalar navegadores» no es de la app: se
     relanza ese trabajo y se mira si se repite.
140. **Un libro que solo se añade necesita una forma de anular.** Santi sacó 2.000 kg de
     atún donde había 6,6 (eligió «por kilo» y escribió 2000) y nada le preguntó. «¿No
     cuadra?» devolvía lo que hay, pero las dos toneladas seguían vendidas en cada cuenta
     cuatro semanas. Ahora sacar más de lo que hay se confirma, y anular apunta la línea
     contraria: las cuentas leen `movimiento_que_cuenta`, que deja fuera las dos
     (`anular-un-movimiento.prueba.ts`, 0072). Una suma nueva sobre el libro lee esa vista.
141. **Una vuelta puede cruzar el cambio de día.** La prueba de cerrar la caja usaba un
     día por navegador, seguidos (3, 4 y 5 atrás). La vuelta del 3-oct empezó a las 02:51
     de Madrid: escritorio contó desde el día 2 y el móvil, pasadas las 03:00 (la hora de
     corte), desde el 3, y los dos cayeron en el 29. Rojo en `main` sin un fallo de la app.
     Los días van ahora de dos en dos (1, 3 y 5): si la jornada cambia a mitad de vuelta,
     cada uno se mueve uno y no alcanza al siguiente.
142. **Una hoja que sube no recibe el toque hasta que para.** La prueba de Fogón pulsaba
     «Pregúntale a Fogón» en cuanto el menú del «+» aparecía; una vez en GitHub el toque
     llegó con la hoja aún subiendo, se perdió, y la frase de Fogón estaba en su ventana
     cerrada: «oculta». Ahora se espera a que acabe la animación y a que la ventana de
     Fogón esté a la vista antes de mirar dentro (`pantalla.spec.ts`).
143. **Pedir la fila nueva obliga a poder verla.** Insertar con `on conflict` o con
     `returning` hace que Postgres compruebe la política de **leer** sobre la fila recién
     puesta. La de los canales mira la tabla para saber quién los ve, y ahí la fila todavía
     no está: «abrir el chat» salía «sin permiso». Los canales de fábrica se crean como
     sistema y los nuevos llevan su identificador puesto antes, sin `returning` (0073).
144. **Una hora que se compara con la del servidor se guarda con la del servidor.** Lo que
     espera al móvil del chat guardaba su hora con `now()` de la base, y se comparaba con
     la del servidor: con la hora fija de las pruebas parecía de hace días y se tiraba sin
     sonar. Ahora se guarda `contexto.ahora`, como pide la regla 10 (`el-chat.prueba.ts`).
145. **El cursor se coloca al pintar, no un fotograma después.** Al elegir a alguien con
     «@», el cursor se ponía detrás del nombre en el fotograma siguiente; lo tecleado
     deprisa justo entonces caía delante y la primera letra acababa al final («í, a las
     nueve…s»). Ahora va en `useLayoutEffect`. Lo cazó repetir la prueba (`--repeat-each`).
146. **Escribir da por leído lo de antes, y eso pisa a las pruebas que van a la vez.**
     Las tres vueltas escriben en el mismo «Todo el equipo»: el mensaje de Marcos de una
     marcaba como leída la respuesta de Rosa de otra. Lo que depende de quién ha leído qué
     se prueba en un canal propio de la vuelta (`el-chat.spec.ts`).
147. **Borrar con `where` también obliga a poder leer la fila.** Leer un canal tenía que
     quitar lo que esperaba al móvil, y lo borraba con la sesión de quien lee; esa tabla
     solo la lee el sistema, así que el borrado no encontraba nada y no fallaba. A Richi le
     iba a sonar a las 8:00 lo que había leído a medianoche. Ahora se borra como sistema,
     con la persona de la sesión (`el-chat.prueba.ts`, 0074).
148. **Lo que espera a su hora no puede caducar antes de que llegue.** Lo del chat que no
     podía sonar se tiraba a las 12 horas; quien no tenía turno hasta pasado mañana no se
     enteraba nunca. Espera lo mismo que los avisos, una semana, y leerlo lo quita
     (`el-chat.prueba.ts`, 0074).
149. **Una nota grabada en WebM no dice cuánto dura.** El reproductor del navegador se
     quedaba con la rueda de «cargando» y «--:--» hasta pulsar play, porque busca la
     duración dentro del fichero y la grabadora no la escribe. La duración ya se sabe al
     grabar: el reproductor es nuestro y la enseña sin esperar (`NotaDeVoz.tsx`, 0074).
150. **Con el teclado abierto, lo que llena la pantalla se mide con el visor visible.** El
     chat iba entre las dos barras de la página entera; el teclado del iPhone no encoge la
     página, la empuja, y el chat subía con ella con un hueco encima del teclado. Ahora,
     con teclado, ocupa justo lo que se ve; y mientras está abierto la página de debajo no
     se desplaza ni se estira (`conElTeclado.ts`, 0074).
151. **Como sistema, la tabla de personas no enseña nada.** El correo del chat buscaba el
     correo de cada uno en `estook.persona` dentro del sistema, no encontraba a nadie y
     tiraba lo que esperaba sin mandarlo; el recordatorio decía «un mensaje de alguien».
     Lo que el sistema necesita de una persona se lo da una función que solo le contesta
     a él (`estook.a_quien_escribir`, como `quien_recibe`). Lo cazó `lo-oficial.prueba.ts`.
152. **Unas cifras que cambian por fuera no se reutilizan de la memoria de la pantalla.**
     La tarjeta de un vendedor decía «0 traídos» con su cliente ya registrado: el admin
     guardaba lo leído 30 segundos, y quien se registra no avisa al admin. Las cifras de
     los vendedores se leen otra vez al entrar (`Vendedores.tsx`, A3). Lo cazó
     `los-vendedores.spec.ts`.
153. **El Stripe de mentira tiene que mandar lo que manda el de verdad.** Su aviso de «la
     prueba acaba» no decía `object: 'subscription'`, y la API no sabía de qué suscripción
     hablaba: no pasaba nada y nada fallaba. Ahora lo dice. Los de «la suscripción ha
     cambiado» del simulador siguen sin decirlo, y en las pruebas no se aplican: el comando
     que los provoca ya guarda lo mismo (`pagos-de-mentira.ts`, A3).
154. **Un cupón de «una vez» se lo gasta la primera factura, aunque sea de cero euros.** Con
     prueba, Stripe hace una factura de 0 € al empezar; un descuento puesto al pagar se
     gastaría ahí. El del primer mes se pone cuando Stripe avisa de que la prueba acaba
     (`customer.subscription.trial_will_end`), y una sola vez (`los-vendedores.prueba.ts`,
     0076).
155. **«Lo mismo del año pasado» se cuenta por el calendario, no por días.** El tablero de
     ventas comparaba el trozo del periodo anterior sumando los días que van del actual:
     el 29 de febrero de 2028 se comparaba con el 1 de marzo de 2027. Ahora es el mismo
     día unos meses antes, o el último del mes si no lo tiene (`losTramos`, 0077). Lo
     cazó `ventas.prueba.ts` antes de llegar a ninguna pantalla.
156. **Una cuenta en solo lectura puede estar pagando.** El plan Pausa cobra 12 € por
     guardar los datos, y su cuenta es de solo lectura, que es lo que compra; la lista de
     Clientes la metía en «Sin pagar» y no contaba su cuota. Ahora «En Pausa» va en
     Pagando, en Clientes, en Vendedores y en Ventas (`estaEnPausa`, 0077).
157. **Una comilla invertida en un comentario SQL rompe la plantilla que lo lleva.** Un
     comentario dentro de `contexto.sql` llevaba la palabra «set» entre comillas
     invertidas: la comilla cerró la plantilla de JavaScript y el servidor dejó de
     compilar. Los comentarios de dentro de una consulta van sin ellas (`productos.ts`,
     0078). Lo cazó `pnpm tipos`.
158. **Cerrar un inventario tarde no puede comerse lo que entró después de contarlo.**
     Contado a las 7 y cerrado a las 11, la diferencia es con lo que decía el libro a las 7
     (`decia`, `hasta_movimiento`), y se suma a lo que haya al cerrar. Comparando con lo de
     las 11, el albarán de las 9 desaparecía. Lo prueba `contar-el-almacen.prueba.ts`, que
     sale en rojo con la comparación de antes (0078).
159. **Un inventario que se cuenta por la mañana no se puede medir por días.** El food cost
     entre dos inventarios contados un lunes temprano salía de 33,20 € donde se habían
     gastado 489,80: el ajuste del segundo caía el lunes, fuera del periodo, y el del
     primero, dentro. Entre dos inventarios se mide **por posición en el libro** (justo al
     cerrar cada uno); por meses, por días. Lo prueba `lo-gastado-y-la-desviacion.prueba.ts`,
     que sale en rojo midiendo por días (0079).
160. **Comparar lo gastado con lo apuntado es acusar a la cocina.** Casi nadie apunta lo que
     cocina, así que «lo que falta» de un ingrediente era todo lo gastado, y la brecha del
     food cost contra lo apuntado salía siempre «fuga». La desviación con causa es solo de
     lo que se vende tal cual, contra la caja; lo cocinado espera a sus fichas (M9, 0079).
161. **Con lo que se compara no es lo de antes.** En Tu día, la flecha de atrás llevaba al
     periodo con el que se compara —el mismo día de la semana anterior— y la de delante
     avanzaba uno: ida de siete días y vuelta de uno (Richi, 9-oct). En la semana y el mes
     coincidían por casualidad, y por eso no se vio. Las flechas salen ahora de
     `lasFlechasDelInforme`, con su prueba de ida y vuelta en los tres (0080).
162. **Una anulación es lo que anula, no lo que dice su motivo.** El food cost reconocía un
     traspaso por su motivo («A otro local…»), y su anulación se apunta con otro («Anula lo
     apuntado el…»): diez Coca-Colas que al final no se llevó nadie salían gastadas. Ahora
     cada anulación se lee con el origen y el motivo del movimiento que anula. Lo prueba
     `lo-gastado-y-la-desviacion.prueba.ts`, que sale en rojo sin el arreglo (0080).
163. **El teclado del iPhone se mide más de una vez.** El chat leía el visor una vez por
     aviso, y WebKit avisa a mitad de la animación del teclado y corrige después, a veces
     sin avisar: la caja de escribir se quedaba debajo del teclado. La barra de abajo ya
     volvía a mirar a los 50, 150 y 300 ms desde el 25-sep; el chat no. Lo que se arregla
     en un sitio se busca en los demás que hacen lo mismo (0080).
164. **Un dato con dos sitios donde escribirse acaba con dos valores.** El horario vivía en
     la ficha de cada persona («el de siempre») y en Horarios, y la app usaba uno u otro
     según la semana estuviera publicada: Richi vio que no concordaban y no sabía cuál
     mandaba. Ahora solo cuenta el publicado; el otro no se puede ni poner (0081). Es la
     regla 6 aplicada a una pantalla, no solo al código.
165. **«Sin cerrar» no es «trabajando ahora».** La columna «A revisar» y «Para mirar»
     contaban como fichaje raro el turno abierto de quien estaba en la cocina en ese
     momento. Lo raro es olvidarse de salir: abierto hace más de doce horas, como ya decía
     el aviso de turno sospechoso. Lo prueba `las-incidencias.prueba.ts` (0081).
166. **Una ventana fija deja fuera lo que más importa.** El fichaje de una entrada se buscaba
     en las tres horas de alrededor: quien llegaba cuatro horas tarde no salía ni como
     retraso ni como falta, justo el caso que hay que ver. Ahora se busca hasta que acaba el
     tramo, y la falta es un tramo acabado sin ningún fichaje que se cruce con él. Lo
     prueba `las-incidencias.prueba.ts`, que sale en rojo con la ventana de antes (0081).
167. **En el iPhone, `window.innerHeight` encoge con el teclado.** Para saber si había
     teclado se comparaba el alto visible con él, la resta salía casi cero y el chat nunca
     se recolocaba: dos repasos «arreglándolo» sin tocar la causa. El alto de la página se
     mide con el del documento (`altoDeLaPagina`), y escribiendo en el chat va a lo visible
     pase lo que pase. La prueba de pantalla finge también que `innerHeight` encoge, y sin
     eso salía en verde con el fallo puesto (0082).
168. **Mover algo al perder el foco se come el toque.** El foco se va al apretar el dedo y
     el toque acaba al levantarlo: si el chat se recolocaba entre las dos cosas, el botón
     de opciones de un mensaje no hacía nada. Lo cazaron las pruebas del chat en el móvil,
     no la nueva; al soltar la caja se espera 400 ms (0082).
169. **«Avisado» no es «le ha llegado».** Al publicar el horario la pantalla decía «les ha
     llegado el aviso a 4 personas», y a tres solo les llegó a la campana, que no ven sin
     abrir Estook: no tenían el móvil puesto y el correo estaba apagado. Antes de dar por
     bueno un aviso se mira **por dónde** llega, en producción, y la pantalla lo dice (0082).
170. **Lo que va fijo en pantalla no sabe que ha llegado un menú.** Al poner el menú a la
     izquierda, todo se apartó solo… menos el chat, que va `fixed` para el teclado del
     iPhone y se quedó debajo del menú: en el ordenador no se podía pulsar ninguna
     conversación. Lo cazaron las pruebas del chat, no las del menú. Al cambiar la forma de
     la pantalla se buscan las piezas fijas (`fixed`) una a una (0083).
171. **Un punto de Recharts sin dato llega con `cy` nulo, no indefinido.** El día de hoy, sin
     caja, se pintaba como un puntito suelto arriba del todo de la gráfica. Se comprueba
     `== null`, que coge las dos cosas (0083).
172. **Las gráficas que llegan tarde mueven lo que se arrastra.** Con la máquina cargada,
     la prueba de arrastrar un widget fallaba una vez de cada pocas: el dibujo de las
     gráficas (que se descarga aparte) llegaba a mitad del arrastre, los widgets cambiaban
     de alto y el dedo soltaba en otro sitio. Sola pasaba siempre. Se espera a que no quede
     nada por cargar antes de arrastrar (0083).
173. **Un cambio de aspecto se mira con datos, no con la base vacía.** Con Bar Centro recién
     sembrado todas las gráficas eran rayas en el suelo y no se podía juzgar ninguna. La
     API de pruebas lleva desde hoy una historia de un mes que solo se carga si se pide
     (`CON_HISTORIA=1`), y con ella salieron tres fallos de dibujo (0083).
174. **Un trozo que se descarga aparte no puede romper la pantalla sin señal.** Las gráficas
     nuevas llegaban con un `lazy`; sin cobertura su trozo no llegaba, la red de la pantalla
     recargaba la página para traerlo y se llevaba la hoja de fichar a mitad de fichar. En
     local pasaba porque el trozo ya estaba descargado: lo cazó GitHub, más lento. Lo que se
     usa sin señal no depende de lo que se trae aparte (`GraficaViva`, 0083).
175. **Una búsqueda que encuentra no es una búsqueda que funciona.** La prueba del buscador
     preguntaba a la API y estaba en verde desde M6; en la pantalla, cada resultado llevaba
     al Panel («los destinos los traen los módulos», y nadie volvió). Richi: «no funciona
     nunca». La prueba de algo que se elige tiene que **elegirlo** y mirar dónde acaba
     (0084).
176. **Un mosaico medido encaja tarjetas iguales, no tamaños mezclados.** Con pequeños y
     anchos, el flujo denso dejaba medias filas en blanco y escalones; se veía «descolocado».
     Con dos tamaños, filas completas que se llenan solas (0084).
177. **Un enlace firmado es otra imagen para el navegador.** Cada respuesta de la API trae
     una firma nueva para la misma foto, así que el logo y las caras se descargaban otra vez
     cada vez que la app se ponía al día. Se reutiliza el enlace mientras vale (0084).
178. **Lo que pesa al abrir se mide al abrir.** El paquete inicial pasó de 318 a 364 KB sin
     que nadie lo viera: se mide y no bloquea (B7). Al tocar la forma de la app se mira
     `pnpm tamano` antes y después, y cada pantalla nueva entra en `lasPantallas.ts`, aparte
     (0084).
179. **Una ruta nueva en Hono puede apagar las de siempre.** `POST /v1/consultas` al lado de
     `GET /v1/consultas/:nombre`, con la versión en una expresión regular, dejó al
     enrutador sin encontrar **ninguna** ruta de `/v1`: un 404 en todo. Lo cazaron las
     pruebas de la API, no la nueva. Una ruta nueva va con la misma forma que las que hay
     (`/consultas/varias`) y se pasan las pruebas de la API enteras (0085).
180. **Lo que se guarda y lo que se lee tienen que ser lo mismo.** La colocación del Panel se
     guardaba como lista de nombres y se leía como lista de objetos: la primera vez iba
     bien (no había nada guardado) y desde la segunda el Panel se adelantaba vacío. A mano
     no se ve, porque a mano se prueba una vez. La prueba recarga dos veces (0085).
181. **Una prueba que escucha la red empieza a escuchar cuando ha acabado lo de antes.** Al
     entrar, el lote del Panel sale justo después del saludo; la prueba que contaba lotes
     tras recargar contaba también ese, y parecía que la app pedía dos veces. Se espera a
     que la red esté quieta antes de escuchar (0085).
182. **Lo que se guarda mientras se lee por primera vez se queda con lo de antes.** TanStack
     Query no vuelve a pedir lo que aún no tiene dato y va de camino: se queda con esa
     lectura, que salió antes del cambio. Con consultas que volvían enseguida no se notaba;
     con el lote, la prueba del Tablón escribía nada más abrir y seguía «Sin avisos». La
     caché de la app cancela esa lectura y la pide otra vez (`CacheQueNoSeQuedaAtras`, 0085).
183. **Una prueba que mira el Panel necesita un Panel que nadie más toque.** Rosa se queda
     sin widgets a mitad (las pruebas del Panel los quitan) y a Luis le sale «¿Dónde estás
     hoy?» (otra le da un segundo local). Solas pasan; en la batería entera, no. Lo que mira
     el Panel entero va con una cuenta nueva (0085).
184. **En Postgres, una tabla y un índice comparten nombres.** `estook.canal_del_local`
     chocaba con el índice `canal_del_local` del chat (0056): «relation already exists».
     Antes de nombrar una tabla nueva se busca el nombre en todas las migraciones, no
     solo entre las tablas (0086).
185. **Lo que se escribe dos veces se separa.** La lista de índices del buscador vive en una
     prueba y en `bd:comprobar-api`. La 0068 añadió `plato_buscable` a la prueba y no a la
     herramienta, y en producción salió «MAL · sobran plato_buscable» cuando todo estaba
     bien. Ahora una prueba lee la lista de la herramienta y la compara con la base: al
     añadir una tabla buscable, se pone en rojo hasta tocar las dos (0086).
186. **Un icono con `aria-label` sigue escondido.** `crearIcono` pone `aria-hidden` a todo icono
     que no lleve `titulo`, así que la cadena de «vinculado» se veía y el lector de pantalla
     no la nombraba. Lo cazó la prueba de pantalla al buscarla por su nombre. Un icono que
     dice algo solo va con `titulo` (0087).
187. **`se-usan` busca el nombre entre comillas simples.** `consulta="la_ficha_en_pdf"` en el
     JSX no contaba, y la prueba decía que nadie la llamaba aunque el botón estaba ahí. Se
     escribe `consulta={'…'}`, como el resto de botones de documento (0087).
188. **La hora de lo guardado la pone el servidor.** Con `default now()` en la base, todas las
     recetas de la prueba eran «de hoy» y la desviación no encontraba la de cada día. Lo que
     después se lee por fechas se guarda con `contexto.ahora` (regla 10), y la prueba que
     cambia la receta a mitad de semana falla si se cuenta con la de hoy (0087).
189. **Un `grant` suma, no quita.** La 0006 da a toda tabla nueva de `estook` leer, añadir,
     cambiar y borrar para la API (`alter default privileges`). La 0069 escribió
     `grant select, insert on receta_guardada` creyendo que eso era todo, y en producción la
     API podía cambiar y borrar el historial. Lo cazó `bd:comprobar-api`, no las pruebas: ahí
     nadie lo miraba. Una tabla con menos permisos de los de siempre empieza con
     `revoke all … from estook_api`, y una prueba mira `has_table_privilege` (0070, 0088).
190. **Los ejemplos de quien lo pide se prueban con datos como los suyos.** «Vincular lo que
     se vende por unidades: el chuletón, el pescado entero» se construyó para productos en
     `ud`, y en el catálogo de serie el entrecot, la dorada o el helado van en gramos o
     mililitros. Con una semilla hecha a mano todo salía; en IKATZ no salía nada suyo.
     Antes de filtrar por un campo, se mira cómo viene de verdad. Y al abrirlo, lo que se
     deducía de la forma («una línea, 1 ud») dejó de bastar: un pan tostado parecía
     vinculado. Lo cazó la prueba de pantalla; ahora lo dice la receta (0088).
191. **Buscar `delete from` no encuentra todos los borrados.** Antes de quitar a la API borrar
     en el producto se buscó en el servidor y no salía nadie. Pero `quitar_ejemplos` (0020)
     borra con `execute format(…)` y con los permisos de quien la llama, y lo cazó la batería
     entera, no la búsqueda. Al quitar un permiso se busca, y además se pasa la batería
     entera; y lo que se apunta como ejemplo se comprueba que la API lo pueda borrar (0089).
192. **Safari apunta como error lo que el navegador corta al irse.** La 137 lo arregló para
     `/salud`, pero en la #108 —que no tocaba la app— la prueba de las ocho apps salió en
     rojo en Safari dos veces seguidas: «ya me ha llegado» del chat y la petición del Panel,
     cortadas al saltar de pantalla, salían como «… due to access control checks». Las
     pruebas que recorren muchas pantallas leen los errores con `vigilarLosErrores`, que
     descuenta solo ese aviso y solo de la API de pruebas (`pruebas/e2e/abrir.ts`). **Y volvió
     a pasar en la #318**: `los-precios.spec.ts` los leía a mano. Ahora lo vigila
     `las-aperturas-de-las-pruebas.prueba.ts`.
193. **Una función «en el borde» no está al lado de su base.** Supabase ejecuta la API en la
     región de quien llama (París, desde España) y la base está en Irlanda: cada viaje a la
     base cruzaba Europa, y una consulta hace de 5 a 32. En local todo iba rápido porque la
     base está en el mismo ordenador. La lentitud de verdad se mide donde vive
     (`x-sb-edge-region`) y contando los viajes, no los milisegundos de una prueba local.
     Fijada la región (`x-region`) y quitados dos viajes fijos por petición (0090).
194. **«Red primero» para abrir una app instalada es una pantalla en negro.** El trabajador
     de servicio esperaba hasta 4 s a que GitHub contestara antes de pintar. En una app
     instalada la página se sirve guardada y la red se mira por detrás (0090).
195. **Verde no es limpio: una vuelta de `main` con dos repetidas.** Al fusionar la #109,
     `main` salió en verde con dos pruebas de Safari que solo pasaron al repetirse: la del
     catálogo, que medía **una** petición contra un tope de 1 s (1.370 ms, con la máquina
     ocupada), y la de las ocho apps, que se cortó con «Frame load interrupted», que es como
     cuenta Safari lo que la 2.ª regla de `abrir.ts` ya repetía con otras palabras. Se mide
     la más rápida de tres y se reconoce la frase de Safari. Y después de fusionar se mira
     también la vuelta de `main` por dentro, no solo la de la rama.
196. **Una pregunta que no dice qué es ni por qué se hace, no se puede contestar.** El 17-oct
     Richi recibió tres tandas de preguntas de M9 · 3 y no entendió varias: «ya la sé» y el QR salían
     del plan escrito sin decir de dónde ni para qué; «la receta de referencia» parecía lo ya hecho;
     y «vigilar solo con todo escandallado» daba por sabido que se puede vender sin escandallo. Cada
     pregunta lleva **qué es, de dónde sale, qué hay ya hecho y en qué se diferencia, un ejemplo de
     restaurante, lo que pasa con cada opción** y la recomendación; y si se apoya en algo que Richi
     cree imposible, **se explica primero cómo pasa** (0094). Antes de preguntar, la prueba de la
     plantilla: lo que no la pasa no se pregunta, se quita.
197. **Un enlace con «?» lleva su vista, o llega sin lo de después.** El aviso «un plato pasa
     de tu objetivo» llevaba a `/escandallos/escandallos?ficha=…`: la app redirige a la vista
     de entrada (`…/todos`) y la redirección **suelta el «?ficha=»**, así que se abría la lista
     y no el plato. La prueba de la base solo miraba que el enlace fuera el escrito; lo cazó la
     de pantalla, abriendo esa misma dirección. Los avisos llevan la vista en su enlace, como
     ya hacían los de Compras e Informes, y la prueba abre el enlace que manda la campana (M9 · 3).
198. **El mes de una prueba es el de la jornada, no el del calendario.** La prueba del traspaso
     anulado pedía el food cost del mes `HOY.slice(0, 7)`, y a la 1:00 del 1 de enero salía en
     rojo: lo apuntado antes de las 5:00 (la hora de corte) es de la jornada del 31 de diciembre,
     y no estaba en enero. Fallaba igual antes de M9 · 3; solo lo ve `prueba:semana`, porque
     en un día normal las dos fechas coinciden. La prueba pide ahora el mes de `jornadaDe`.
199. **Lo que se ve antes del código manda en el primer segundo, y no va en ninguna capa.**
     La pantalla de arranque de `index.html` era siempre clara, y su fondo del `<html>`, escrito
     en la página, ganaba al del tema: en el iPhone de Richi, con el oscuro, el logo salía sobre
     claro, saltaba a oscuro y quedaba una franja clara abajo. Las pruebas entraban siempre con
     el claro y no lo veían. El tema se pone ahora antes de pintar (`tema-al-arrancar.js`) y una
     prueba mira el arranque en los dos temas, con el código y la sesión haciéndose esperar (0096).
200. **Un interruptor de todos no se toca en una prueba que corre junto a otras.** Fogón tiene
     uno general (0097), y las pruebas de pantalla corren a la vez contra la misma API: la que
     lo encendiera haría cambiar lo que ve la que mira Fogón apagado. La puerta de prueba
     (`/api/pruebas/fogon`) enciende **solo la organización de una persona**, la prueba del
     admin **solo enciende** el general, nunca lo apaga, y las de la ventana aceptan los dos
     motivos de «no habla». Y la frase de una regla («no des ningún precio») no cuenta como dato:
     la prueba de que a la camarera no le llega un euro mira solo lo que va después de la regla.
     Y la puerta de prueba escribía en la base **fuera de la cola**: con una sola conexión, a
     veces se colaba en la transacción de otra petición, con el disfraz de la app, y no se
     guardaba. Fallaba una de cada dos veces; repetida cuatro (`--repeat-each`), se vio.
201. **Un servicio de fuera que falla tiene que decir por qué, o no se arregla.** Fogón convertía
     cualquier fallo de Anthropic en «no ha contestado bien»: con la clave y el saldo puestos,
     Richi no podía saber si era la clave, el saldo o el modelo, y yo tampoco, sin los
     registros de Supabase. Ahora el fallo lleva el código, el tipo y la frase de Anthropic a
     los registros y a Sentry, y el admin tiene «Probar la conexión», que lo traduce (0097).
202. **Un mismo número no puede valer para dos cosas.** El coste por unidad llevaba el
     aprovechamiento, que es lo que pide un plato, y con él se valoraba también la cámara: un
     kilo de atún pagado a 18,18 € «valía» 25,97 €, y la ficha enseñaba tres precios. Lo que
     hay en cámara vale lo pagado; lo limpio se calcula al costear el plato (0099).
203. **Un campo de precio dice siempre de qué es.** «Precio», a secas, en un producto contado
     en gramos sin envase era el precio de un gramo: se escribió el del kilo y la cámara dijo
     91.000 €. Ahora el campo dice «Precio del kilo» y el servidor no deja que nada nazca a
     tanto el gramo (0099).
204. **Una prueba que no mira la cifra no prueba la cifra.** La de «¿No cuadra?» usaba un saco
     de 10 kg, escribía «4» y solo comprobaba que el motivo salía en Movimientos. Con el fallo
     de la 0099 guardaba 40 kg y seguía en verde. Una corrección de cantidad se prueba con un
     producto **con caja** y mirando **lo que queda**; y la hoja lo dice antes de guardar:
     «Pasa de 10 kg a 4 kg» (0100).
205. **Una variable con dos dueños rompe al que no la enseña.** `como` («por envases» o «en
     kilos») servía a «Ha llegado» y «Ha salido», que tienen su selector, y la 0099 la usó
     también en «¿No cuadra?», que no lo tiene: arrancaba en «por envases» y nadie podía verlo.
     Lo que una hoja no enseña, no lo puede decidir (0100).
206. **Un arreglo de datos va en la jornada del local, no en el día del calendario.** La 0076
     apuntó «Revalorado» a la 1:43 con la fecha del 20, cuando IKATZ aún estaba en la jornada del
     19, y la tarjeta del valor no la leía. La 0077 usa la jornada, y la foto de hoy lee el libro
     entero (0100).
207. **Un verde que no mira nada es peor que un rojo.** La prueba «el food cost del Panel es el
     mismo que el de Servicio» comparaba las dos cuentas con IVA, y pasaba porque su semana no
     gastaba género: 0 % con y sin IVA. Una cifra se prueba con un caso hecho a mano que dé
     algo que no sea cero (30 € de género para 110 € de caja: 30 %, no 27,3) (0101).
208. **Una red de seguridad que nunca se ha visto en rojo no está probada.** El barrido que ataca
     las 307 operaciones de la API salía en verde, y al quitarle a propósito una política a la
     base **siguió en verde**: rellenaba Bar Centro con una fecha fija que ya era pasado y el
     tablón se quedaba vacío. Con el relleno a mano y las fechas de hoy, el mismo agujero sale en
     rojo. Antes de fiarse de una prueba así, se le mete un fallo y se mira que lo caza (0101).
209. **Deshacer tiene que deshacer también lo que se calculó con lo deshecho.** Anular una
     entrada quitaba los kilos y dejaba el precio medio que había metido: la cámara seguía
     valiendo miles. Lo que una línea movió de paso (el precio medio, un lote) también se
     devuelve, o «anular» no anula (0101).
210. **Un fallo intermitente de una prueba de pantalla suele ser de la app.** «Opciones de la
     conversación» no se abría una de cada muchas: el rastro de GitHub enseñaba el toque en
     y=26 y el botón en y=86. El chat se movía bajo el dedo entre apretar y soltar. Se arregla
     la app (esperar al dedo), no la prueba con una espera, y se demuestra con una prueba que
     falla siempre con el código viejo: un toque largo de 700 ms (0101).
211. **La vista previa del panel arranca desde la carpeta principal, no desde la del trabajo.**
     Revisé pantallas que eran de `main` sin la #123: la app servía un `index-….js` que ni
     existía en mi carpeta. Lo que se mira en el navegador para probar una rama se levanta desde
     su carpeta (las pruebas de Playwright lo hacen bien) (0101).
212. **Un arreglo de seguridad se prueba también donde no hay proxy.** Para cerrar el tope de
     crear cuenta, metí todo lo que llegaba sin dirección en un mismo montón. En producción
     siempre llega, pero la API de pruebas no la recibe nunca: tras diez altas, la undécima se
     frenaba, y cayeron de golpe las pruebas que crean cuentas. Lo cazó la batería de pantalla
     entera; el arreglo bueno era leer la primera dirección **con forma de dirección** (0101).
213. **«Como sistema» no abre todas las tablas.** El aviso de un agotado tenía que sonar solo a
     quien está fichado, y leí los fichajes con `enNombreDelSistema`: devolvía cero filas, porque
     las políticas de `fichaje` no hablan del sistema, y sonaba a todos. Lo cazó la prueba que
     mira a qué móvil llega. Para saber algo de otros sin enseñárselo a quien pregunta, una
     función con privilegio que devuelve **solo lo justo** (aquí, identificadores) (0102).
214. **Antes de fijar una hora en una prueba, se mira la del local de ejemplo.** Escribí que
     el agotado volvía a las 05:00 y Bar Centro corta a las 03:00 (0096): la prueba falló y el
     código estaba bien. La hora de corte, la zona y el régimen se leen de la semilla, no se
     suponen (0102).
215. **El orden de un catálogo es parte de lo que se ve.** Puse «Leer tu carta» arriba del
     catálogo de acciones, y la ventana de Fogón, que enseña las cuatro primeras del Panel,
     dejó de ofrecer «Ver qué hay que atender»: lo cazó su prueba de pantalla. Una acción
     nueva va donde le toca en el día (las de cada día, primero), no donde se escribe (0102).
216. **Un texto se mira en la pantalla, no solo en el código.** «Tu carta y su QR» llevaba
     del 8 al 22-oct «EnseÃ±a», «dÃ³nde» y «Escanea con la cÃ¡mara del mÃ³vil» —también en
     el cartel del QR que se imprime—: el fichero se había guardado dos veces en UTF-8. Lo vi
     al recorrer Ajustes buscando otra cosa. `pnpm textos` mira ahora las letras rotas en todo
     el fichero, y se ha visto fallar con el fichero de antes (0104).
217. **Una hoja que se abre desde dos sitios tiene que recibir lo mismo desde los dos.** Las
     opciones de una mesa se abrían desde la mesa (con su nota) y desde el plano (sin ella):
     desde el plano, «Nota para cocina» empezaba en blanco y al guardar **borraba la nota que
     había**. Lo encontró la auditoría que pidió Richi, no una prueba. Ahora la mesa del plano
     trae su nota y cómo sale la cocina, y la prueba de pantalla abre las opciones desde el
     plano y mira que la nota se queda (M20A · 1 · 2).
218. **Una regla que hace algo sola tiene que distinguir lo nuevo de lo que ya esperaba.**
     «Sale solo el pase que no tiene nada delante» estaba pensada para los postres del final,
     y también sacaba el 2.º que esperaba a que lo marchara el camarero en cuanto se le
     añadía un plato. Lo vi probándolo con las manos, no en las pruebas, que solo pedían
     platos nuevos (M20A · 1 · 2).
219. **Un rojo de GitHub tapa los que vienen detrás.** T1 se subió con el lint en rojo, y
     «Calidad» se paró ahí: nunca llegó a mirar las dependencias, que tenían un ciclo entre
     `postgres.ts` y `quien-llama.ts`. Lo encontró la batería entera en el ordenador, al
     arreglar lo demás. Las pruebas que cuentan cosas (los errores del catálogo, lo que dice
     cada puerta al arrancar) fallan cuando se añade algo sin tocarlas: **se pasa todo en local
     antes de subir**, no solo lo de la entrega (T1).
220. **Que la API lo haga no es que esté hecho.** `cambiar_aparato` cambiaba la función de un
     aparato, pero la pantalla solo mandaba el nombre, y ninguna prueba lo llamaba: el Anexo
     pedía «cambiar la función o el nombre» y solo se podía lo segundo. Se vio leyendo la
     pantalla contra el Anexo punto a punto, no en las pruebas (T1).
221. **Una prueba que prepara a mano lo que en la vida no está, esconde el fallo.** La prueba
     de pantalla de la puerta le sacaba un PIN al dueño antes de vincular la caja, así que
     pasaba; en IKATZ, Richi no tenía PIN y no podía entrar en su propio TPV. Ahora la prueba
     empieza como empieza un local de verdad, sin PIN, y sale con el suyo (0109).
222. **Un tope por dirección se come las pruebas, que salen todas del mismo ordenador.** El de
     los enlaces al correo es de diez por hora desde una dirección, y las pruebas de pantalla
     que daban de alta a alguien pedían todas su enlace desde el mismo sitio: a la undécima,
     «Desde aquí se han pedido muchos enlaces». Cada una pide ahora desde su dirección, como
     ya hacían las de crear cuenta (0109).
223. **Un disparador que escribe donde quien lo dispara no puede, le rompe lo suyo.** Lo nuevo
     de la carta entra solo en la botonera con un disparador. Sin su privilegio, el jefe de
     cocina —que cambia la carta pero no los Ajustes del TPV— no habría podido ni crear un
     plato: la base le negaba el botón, y con él el plato entero. Lo cazó la prueba que lo
     crea como él, no la que lo crea como la gerente, que puede con todo (T3 · 1).
224. **Cambiar con `update` tampoco falla cuando la seguridad por filas no deja: no cambia
     nada.** Como borrar (la 147). En T3 · 1, el camino de la botonera y «lo nuevo entra solo»
     se guardaban en el local, que solo escribe quien tiene los Ajustes de Estook: a otro con
     los del TPV, «Guardado» y nada guardado. Se vio al poner las dosis de la casa, probando
     como quien solo tiene los del TPV. Ahora va por una función que mira ese permiso
     (`monta-tus-bebidas.prueba.ts`, 0114).
225. **Recoger un fallo de la base no lo aparta: con `postgres.js`, tira la transacción
     entera.** La librería apunta cualquier consulta que falla, aunque el código la recoja, y
     al acabar deshace todo con ese fallo; un `savepoint` escrito a mano no lo evita, solo
     `sql.savepoint`. La madrugada del lunes 26-oct, la revisión de noche de Fogón, que no
     veía lo ya revisado (el reloj no lee las revisiones), chocaba cada hora con lo guardado,
     y ese choque «apartado» dio un 500 en cada latido desde la 01:07, hasta la última hora en que revisa (las 06:07). Las pruebas no
     lo veían porque su `sql` no se portaba como el de verdad: ahora sí
     (`el-sql-de-pglite.mjs`), y **una prueba que imita a la base tiene que fallar donde falla
     la de verdad** (`el-reloj-del-lunes.prueba.ts`, 0091).
226. **Una vuelta en rojo no siempre es una prueba que falla.** El 26-oct, en la #142, un
     trozo de las pruebas de pantalla se cortó porque los servidores de Ubuntu tardaron más de
     quince minutos en dar los navegadores; ninguna prueba falló. Se lee el registro antes de
     tocar el código, y lo que depende de fuera se reintenta una vez, con su tope por intento
     (`integracion.yml`, «Instalar navegadores»).
227. **Una hora al segundo empata, y un empate se ordena al azar.** La API da las horas sin
     milésimas. En la barra, una caña servida y un café pedido en el mismo segundo salían en el
     orden de sus identificadores, y la ronda nueva se juntaba con la vieja una vez de cada
     dos. A la misma hora, lo servido va antes (`laRondaDeLaBarra`); y una prueba de un empate
     se escribe para que el orden de los identificadores sea el malo (T4 · 2).
228. **Una prueba de pantalla que tarda más que el bloqueo prueba otra cosa.** La caja se
     bloquea a los dos minutos sin tocarla; la prueba de la barra abría las otras pantallas
     después de pedir, tardaba más que eso, y la cuenta de la sala ya no se refrescaba. Las
     pantallas se encienden antes, como en un local (`la-barra-y-la-alergia.spec.ts`).
229. **Un botón que aún hace algo no va desactivado.** Lo agotado de la botonera iba con
     `disabled`, y después con `aria-disabled`: un toque no lo pide, pero mantenerlo lo hace
     volver. Desactivado, ni el lector de pantalla ni Playwright lo dejaban tocar, y la prueba
     se quedó esperando. Va sin desactivar, y su nombre dice «agotado» (0118).
230. **«Hace un día» no son 24 horas.** La prueba de las bajas de Ventas restaba 24 y 48 horas y
     miraba el día en Madrid. El lunes 26-oct a las 23:05, con el domingo de 25 horas por el
     cambio de hora, las dos cuentas daban el mismo domingo, y la vuelta de `main` tras la #145
     salió en rojo (su rama, horas antes, pasó). Los días se restan en el calendario, nunca en
     milisegundos (`las-ventas.prueba.ts`).
231. **Un reintento que no se ha visto fallar no es un reintento.** El de la 226 cortaba a
     `pnpm` con `timeout`, pero el `apt-get` de debajo seguía vivo con el candado de `dpkg`
     cogido, y el segundo intento fallaba al instante («Could not get lock»): en la #146 la
     vuelta salió en rojo otra vez sin fallar ninguna prueba. Ahora `apt` corta a los 20 s, se
     corta también lo de debajo y se espera al candado, hasta tres veces. Y se escribió «corta
     también a `apt`» sin comprobarlo: lo que se afirma de una herramienta, se prueba.
232. **Lento no es atascado.** El arreglo de la 231 cortaba cada intento a los cinco minutos, y el
     servidor de Ubuntu estaba dando los paquetes a 50 KB por segundo, pero dándolos: tres trozos
     de Pantallas, cortados a medias tres veces. Se leyó el registro (las horas de cada paquete)
     antes de tocar nada más. Ahora lo bajado se guarda en la caché y lo lento se espera; solo se
     corta una conexión muerta ([la auditoría del 27-oct](auditorias/la-auditoria-de-github-del-27-oct.md)).
233. **La caché de GitHub es de cada rama.** Una rama solo ve lo guardado en ella y en `main`, y
     en `main` las pruebas de pantalla se saltan: lo que guardaba una rama no le servía a la
     siguiente. Y a cada máquina le toca una conexión distinta (de 0,18 a 28 MB/s en la misma
     vuelta), así que un trozo puede caer aunque los otros tres pasen. Ahora `navegadores.yml`
     los guarda desde `main` en cada fusión, para todas las ramas.
234. **Una dependencia puede bajarse algo enorme al instalarse.** Electron trae un script que,
     al instalar, baja su navegador entero (unos 100 MB); pnpm 9 ejecuta esos scripts, así que
     cada vuelta de GitHub —Calidad, Migraciones y los cuatro trozos de Pantallas— lo habría
     bajado sin usarlo, justo después de la auditoría del 27-oct. Antes de añadir una
     dependencia se mira qué hace al instalarse: Electron va en `neverBuiltDependencies` y su
     navegador se baja solo al arrancar o empaquetar la caja para Windows (0119).
235. **El `id` de una app instalable se resuelve contra el dominio, no contra su carpeta.** Estook
     (`/app/`) y Estook TPV (`/tpv/`) llevaban `"id": "./"` en su manifiesto, y para el navegador
     las dos eran `https://estook.com/`: la misma app. Desde la 0115 (25-oct), al poner Estook TPV
     en el escritorio, Chrome pedía «actualizar» Estook y se quedaba en `/app/` (Richi, 27-oct). Se
     separaron sus cachés y sus trabajadores, pero no su identidad. Ahora Estook es `/` (la de
     siempre, para no perder las ya instaladas) y Estook TPV, `/tpv/`; `laAppInstalable.prueba.ts`
     lo resuelve como el navegador.
236. **Lo que no lleva huella en el nombre también cambia.** La versión del trabajador de servicio
     salía de los nombres de los ficheros, y el manifiesto y los iconos se llaman igual siempre:
     cambiar solo el manifiesto (la 235) dejaba el trabajador idéntico, el navegador no lo
     renovaba y seguía dando el manifiesto viejo desde lo guardado. Ahora la versión mira también
     lo que llevan dentro los de `public/`, y `herramientas/` entra en las pruebas
     (`trabajador-de-servicio.prueba.ts`, vista fallar con el código de antes).
237. **Al guardar, los ficheros por su nombre; nunca una carpeta entera.** Al ordenar los
     documentos (#150) se añadió `pruebas/` de golpe, y se coló
     `capturas-del-repaso-temporal.spec.ts`, el fichero sin subir de otra sesión que no se toca:
     en GitHub falló en tres trozos de Pantallas. En local ya había salido en rojo, y se descartó
     con «no va a GitHub» sin mirar qué se estaba guardando. Antes de cada commit,
     `git diff --cached --name-status` y que no haya ni un fichero que no sea de la entrega.
238. **Una herramienta que sube a la vez no debe crear lo que comparten.** electron-builder subía
     el instalador y su `.blockmap` en paralelo, y cada subida intentaba crear la publicación
     v1.0.0: una la creó y la otra chocó («Published releases must have a valid tag»). La
     publicación quedó sin `latest.yml`, que es lo que lee el programa para actualizarse solo, y la
     vuelta salió en rojo. Ahora se construye igual que en un pull request y la publica `gh`, en
     un solo paso: la crea si no existe, y si existe le pone los tres ficheros.
239. **Una prueba con un programa de mentira, primero se comprueba que usa el de mentira.** Para
     probar el guion de publicar se puso un `gh` falso delante en el `PATH`, con la ruta de Windows
     (`C:/…`): los dos puntos partieron el `PATH` y se ejecutó **el `gh` de verdad**, que subió a la
     v1.0.0 los tres ficheros construidos en el PC de Richi. Quedó completa y coherente, pero
     hecha desde aquí y sin pedirlo. Ahora, antes de ejecutar, `command -v` dice cuál se usará, y
     si no es el falso se para.
240. **Lo que se instala a pantalla completa deja el hueco del teléfono en todas sus pantallas.**
     Estook TPV se instala con `viewport-fit=cover` y la barra translúcida, como Estook, pero solo
     Estook dejaba el hueco del reloj (`env(safe-area-inset-top)` en su barra): el TPV se pintaba
     debajo del reloj y de la isla del iPhone, y con iOS 26 lo de debajo además se emborrona (lo vio
     Richi en el comandero, 28-oct). Ninguna prueba lo cazaba: el Chrome de las pruebas no tiene
     muesca. Ahora el hueco lo deja la raíz de la aplicación, y las pantallas miden
     `min-h-pantalla`, no `100dvh`; una pantalla nueva no puede olvidarlo. **Y lo que va debajo
     del reloj, macizo**: la barra de Estook era translúcida y emborronaba lo de debajo, y con el
     difuminado que iOS 26 pone bajo el reloj salía un velo blanco (Richi, 28-oct; en Safari no se
     ve, porque allí la barra del navegador tapa esa franja).
241. **Sin red, TanStack Query no pregunta: espera.** Con lo de fábrica (`networkMode: 'online'`),
     si el navegador dice que no hay red, una lectura se queda en pausa sin dar ni datos ni error,
     y la mesa abierta sin internet se quedaba en «No llegamos a la mesa» aunque supiera qué
     enseñar. En Estook TPV las lecturas van con `networkMode: 'always'`: cada una sabe qué hacer
     sin internet. Y para probarlo en este ordenador, Estook TPV se sirve **construido**
     (`vite preview`): hay que construirlo otra vez, con `VITE_API_URL`, o se prueba el de ayer.
242. **Lo que busca en la red de otro no le manda nada.** «Buscar impresoras» le preguntaba el modelo
     (`GS I`) a todo lo que contestaba en el puerto 9100, y en el 9100 también escuchan las
     impresoras de oficina, que imprimen lo que les llega. En el local de un cliente eso es una hoja
     con basura en su impresora. Ahora buscar solo llama a la puerta, el nombre se lee de la página
     web del aparato, y por ESC/POS solo se pregunta a las que el local ya dio de alta (29-oct, antes
     de probar en el local del amigo de Richi).
243. **La política de seguridad bloquea en silencio lo que no está en `connect-src`.** Estook TPV
     solo podía hablar con la API de Estook: lo que el comandero le manda a la caja de centro por el
     wifi (`http://192.168.…:47100`) el navegador lo habría parado sin un error a la vista, y la
     cocina no habría recibido nada sin internet. Se vio al escribir la prueba de pantalla, no en las
     de unidad. Antes de que una web hable con un sitio nuevo, mirar `politica-de-seguridad.ts`; y
     para la caja se abre solo ese puerto, solo en Estook TPV (`politica-de-seguridad.prueba.ts`,
     31-oct).
244. **En nombre del sistema no se ven los fichajes, y una prueba que solo mira la forma no lo
     ve.** La caja de centro recogía si cada persona estaba fichada leyendo `estook.fichaje` en
     nombre del sistema, y la seguridad de filas se la escondía: todos salían «fuera». La prueba
     contra la base solo miraba que el valor fuera uno de los tres posibles, y pasaba. Lo cazó la de
     pantalla: lo fichado sin internet subía, y la caja seguía diciendo «fuera». Lo que no es de
     quien llama se lee con una función de la base (`los_pin_del_centro`, 0098), y la prueba mira el
     dato que importa: después de fichar, «dentro» (2-nov).
245. **En el ordenador, «Cerrar» `.first()` de una hoja es el fondo, y su centro queda debajo de la
     hoja.** La prueba de T5 · 2 · 1 tocaba ahí, y según lo que tardara en subir la hoja, el toque se
     lo llevaba ella: a veces pasaba, a veces no. Una hoja se cierra en las pruebas con «Esc», y se
     comprueba que se ha ido (`sin-internet.spec.ts`, 2-nov).
246. **Nunca se pasa a `prettier --write` la lista de lo que avisa `pnpm formato`.** Esa lista mira
     todo el repositorio, también `.claude/` y sus `worktrees`, que no son de nadie y no se tocan sin
     preguntar. El 4-nov se reformatearon así `.claude/launch.json`, dos guiones de `.claude/` y unos
     ficheros de cobertura de los worktrees (solo espacios y comillas; los de cobertura los rehacen las
     pruebas). **Se formatea solo lo que se ha tocado, nombrado a mano.**
247. **Una documentación «sin campos» puede llevar la especificación entera dentro de la página.** La
     de NIF de Verifacti no enseñaba los campos de `POST /nifs`; estaban en el JSON que la página
     carga (OpenAPI dentro de lo que manda Next.js). Y **sus preguntas frecuentes cambiaron dos cosas
     del Anexo**: en los registros va su identificación como sistema, no la nuestra, y la clave de
     cada NIF se le pide a ella (0126, 4-nov). Antes de escribir una llamada se lee todo lo que
     publica el proveedor, también lo que no está en la tabla.
248. **Una pantalla nunca pide firmar en nombre de una empresa que no es del cliente.** La 0126
     decía que con la empresa de pruebas de Verifacti «la autorización viene hecha», pero el paso 5
     miraba lo que contestaba Verifacti, y como no decía «correcta», le pidió a Richi firmar la
     representación de BILBABIT SL con su nombre y su DNI. Hacienda lo rechazó (su certificado era
     uno de Windows), y por suerte. **Lo que una decisión da por hecho se comprueba en el código y
     en una prueba**, sobre todo si es firmar, pagar o hablar con Hacienda (0128, 5-nov). Y **se
     mira por qué puerta entró el dato**: el primer arreglo cerraba la de la empresa de pruebas
     puesta por el admin, pero en IKATZ se había escrito su NIF a mano en el paso 1 (0101).
249. **En un comando del admin, `contexto.sql` lee con las políticas puestas, y el admin no ve las
     tablas de los clientes.** Una comprobación hecha así («¿ese local ya tiene empresa?») no
     encontraba nada y dejaba pasar lo que tenía que parar; la prueba lo cazó (0129, 5-nov). **Lo
     que el admin necesita saber de un cliente se lee con su función del esquema `plataforma`**, y
     cada comprobación nueva lleva su prueba que la ve fallar.
250. **Lo que toca quien trabaja en servicio se pinta antes de procesarse, y una acción no espera a
     releer lo que no se mira.** El tachado de cocina esperaba dos viajes a Irlanda antes de verse, y
     «Mandar» hacía dos órdenes con toda la sala releída entre medias: la cocina tardaba en recibir y
     el cocinero esperaba (Richi, pausa del 5-nov). Y **no se recarga una pantalla delante de nadie**:
     la recarga por versión nueva devolvía el logo justo al entrar (0130). **Y lo que ya se quitó
     por algo no se vuelve a poner sin leer por qué**: abrir con lo guardado de quién eres lo había
     quitado el 1-oct, lo decía su propio comentario, y volver a ponerlo enseñaba permisos y locales
     de antes; lo cazaron 22 pruebas de pantalla antes de subir.
251. **Una puerta nueva en la API pide la misma puerta en la base.** «Servido» y «cambiar un plato»
     estaban bien en la API, pero la regla de la base que guarda lo mandado (`lo_mandado_no_se_reescribe`)
     solo deja tachar a la cocina y quitar lo de cocina a un jefe, y todo salía «sin permiso». Lo
     cazaron las pruebas contra la base antes de tocar una pantalla (0132, 6-nov). **Antes de dejar
     hacer algo nuevo a otro rol, se busca qué disparadores y políticas guardan esas columnas**, y la
     regla se amplía copiándola entera, con la prueba que la ve pasar.
252. **Una palabra corta se cuela dentro de otra.** Al proponer el icono de una sección por su nombre,
     «cana» encajaba en «Ensalada americana» (la jarra de cerveza), «ron» en «Ronda del chef» y «ave»
     en «llave» (R3, 0133). **Las palabras de tres o cuatro letras se buscan enteras**, con su borde a
     cada lado, y una prueba lleva los nombres que se colaban.
253. **Un cambio de lo que se ve rompe pruebas que no se han tocado.** En R3 «Lo más pedido» dejó de
     salir sin nada marcado, y se pasaron en local solo las pruebas de pantalla editadas: la de la caja
     para Windows daba por hecho que la mesa se abría en «Lo más pedido» y GitHub salió en rojo (Richi
     lo vio, 6-nov). **Cuando cambia cómo se comporta una pantalla, antes de subir se pasan todas las
     pruebas que abren esa app** (en el TPV, las que usan el puerto 5178), en los tres navegadores.
254. **Un cambio solo de documentos también rompe pruebas.** La #168 tocaba solo papeles y salió en
     rojo: `packages/ui/src/apps.prueba.ts` lee el Plan y cuenta sus fichas de módulo, y M20D y M31
     subieron la cuenta de 34 a 36 (6-nov). **Antes de subir un cambio de los maestros, se pasan las
     pruebas que leen documentos** (`apps.prueba.ts`, la de ESTADO, la de los enlaces, la del
     lanzador, la de las variables y `se-usan.prueba.ts`), no solo el formato.
255. **Una pregunta que se hace una sola vez, en un minuto exacto, se la salta cualquier retraso.** El
     motor preguntaba a Verifacti en el minuto 2 y en cada hora; Hacienda contestó en el minuto 3 y el
     ticket de IKATZ se quedó en «En Hacienda» (Richi lo vio con el móvil en la web de la AEAT, 6-nov).
     **Lo que espera a alguien de fuera se pregunta de más al principio, y con margen.** Y lo que da de
     verdad por bueno un dato fiscal es mirarlo en la AEAT, no solo en nuestra pantalla.
256. **Una maqueta aprobada también se comprueba contra la ley.** El A4 del 2-nov no llevaba el precio
     unitario sin impuesto, que pide el art. 6.1.f del RD 1619/2012, y nadie lo vio hasta leer el
     artículo entero antes de programarlo (6-nov). **Antes de programar un documento fiscal, se lee el
     artículo que dice qué lleva, y se compara línea a línea con lo dibujado.**
257. **Una prueba que llama a la función por dentro no prueba que alguien la llame.** El repaso de los
     documentos colgaba de un latido que `pg_cron` solo llama si hay algo para el móvil, y todas las
     pruebas lo llamaban directamente: en verde, y en producción nada salía de «En Hacienda» (Richi, 7-nov).
     **Lo que depende de un reloj se comprueba por los dos lados**: la función, y qué programa de verdad
     la base (la migración y `bd:comprobar-api`). **Y se vigila el resultado, no solo que el reloj
     exista**: el del móvil estaba programado y sonando. Si no se puede leer la causa de un fallo, se dice
     que es una suposición y se comprueba al desplegar: la lección 255 arregló algo que no era.
258. **Lo que corre por primera vez en producción no está probado por haber pasado contra una mentira.**
     Al leer otra vez la especificación de Verifacti salieron un 409 sin tratar, una fecha que exige y no se
     mandaba, y que su respuesta no trae el uuid. **El adaptador de un servicio de fuera lleva sus propias
     pruebas, con lo que dice su especificación**, además del doble que usan las demás (7-nov).
259. **Una suma en la pantalla sale de lo que representa, no de lo que se ve.** El total sumaba cada fila de
     la lista: contaba dos veces un ticket y su factura, y con más de quinientos documentos salía corto sin
     decir nada (Richi, 7-nov). **Antes de sumar documentos, se pregunta si dos de ellos son la misma venta, y
     la cuenta se hace en la base, sobre todo lo pedido.** Y cuando algo se puede «volver a hacer», se prueba
     a volver a hacerlo: un ticket con la factura rechazada no se podía facturar de nuevo.
260. **Lo aprobado para un caso no se extiende solo a otro.** Se aprobó guardar a los clientes de la factura a
     mano, que son pocos y vuelven; la IA lo extendió a cada factura de un ticket, y en un bar eso es una lista de
     DNI que no para de crecer (Richi, 7-nov). **Antes de reutilizar lo aprobado, se piensa en el restaurante
     lleno de un sábado.** Y se busca si el dato ya está en otro sitio antes de guardarlo dos veces: estaba en
     las facturas, que hay que conservar por ley.
261. **Un campo que se comprueba al salir tiene que poder volver a comprobarse.** Con un error de Hacienda, el
     botón se quedaba apagado aunque se corrigiera el nombre, porque solo se miraba al salir del NIF. Y lo que un
     número rellena solo se tiene que ir al cambiar el número (7-nov). **Por cada dato que se rellena solo, se
     prueba qué pasa si la persona se equivoca y corrige.**
262. **Lo que hace que un campo se vea no puede depender de algo que se olvida al escribir en él.** En «Pide tu factura», el nombre de un autónomo se enseñaba si Hacienda no lo había dado, pero lo comprobado se olvida con cada letra: el campo habría desaparecido con la primera. No lo vio ninguna prueba: salió al revisar el código, y una prueba de pantalla que escribe de letra en letra lo vigila. Y en una prueba de pantalla, **una página servida con `route.fulfill` no cuenta como local**: el navegador le corta las llamadas a `localhost` por el permiso de la red local, y parece un fallo de la API (7-nov). **Se sirve de verdad, como en producción.**
263. **Lo que se lee en muchos sitios no se puede usar para otra cosa.** El estado de un documento se lee del último registro, en cinco sitios; apuntar ahí los estados de una anulación habría convertido en «Rechazada» una factura válida cuando Hacienda no aceptara anularla. Y lo que salió de una cola no vuelve solo: lo que se está anulando se habría quedado «Anulando» para siempre (7-nov). **Antes de añadir un estado, se busca quién lee ese dato y qué creería.**
264. **Un pull request encadenado se fusiona en su rama, no en `main`.** En la pausa del 8-nov, la #179 apuntaba a
     la rama de P1 y la #180 a la de P2. Richi los fusionó en orden, pero GitHub solo cambia la base sola si se
     borra la rama de debajo: P2 y P3 se quedaron fuera de `main`, y `bd:migrar` decía «ya estaba al día» (8-nov).
     **Todo pull request apunta a `main`.** Si una entrega necesita la anterior, se abre cuando la anterior ya
     está fusionada, o se cambia su base a `main` antes de dar los pasos a Richi.
265. **Lo que obliga a hacer lo mismo a mano en cada entrega se automatiza, no se avisa.** Cada pantalla que
     cambiaba a propósito dejaba la vuelta en rojo por sus fotos de referencia; había que bajarlas, subirlas y
     esperar otra vuelta entera, y pasó en casi cada pull request. Avisarlo en el pull request no lo arreglaba
     (Richi, 9-nov: «¿por qué siempre fallan las pantallas?, perdemos mucho tiempo»). **Ahora, si lo único en rojo
     son fotos, la integración continua las sube sola y se prueba otra vez** («Las fotos nuevas», con
     `herramientas/solo-las-fotos.mjs`, que es estricto). Las fotos se siguen mirando, en el pull request. Y
     **la regla de `main` no da por buena una comprobación obligatoria «saltada»**: lo que se salta son los pasos,
     y el trabajo sale en verde. **Pero la vuelta que se pedía a mano (`workflow_dispatch`) el pull request no la
     cuenta** (#237, 4-dic; GitHub solo cuenta las de `push`, `pull_request` y pocas más): con el commit de las
     fotos el último, las tres obligatorias se quedaban en «Expected — Waiting for status». Ninguna PR había
     acabado así, y por eso no se vio. Ahora el bot sube las fotos con una clave de despliegue
     (`CLAVE_DE_LAS_FOTOS`), cuyo `push` sí lanza la vuelta normal; sin la clave, hay que subir un commit encima.

266. **Una regla de la base que lee otra tabla solo ve lo que puede ver quien está.** Al abrir una caja en un día
     ya cerrado, la caja reabre el día escribiendo su motivo, y la regla de la 0080 comprueba que ese motivo esté.
     Con Rosa (gerente) funcionaba; con Sara, camarera, la regla no veía la fila recién escrita (la seguridad por
     filas se la escondía) y decía que el día estaba cerrado. Lo mismo con el cajón: el sistema no lo podía leer
     porque su política no lo nombraba (0144). **Lo que hace la API como el sistema, la base tiene que dejárselo
     leer también, no solo escribir**, y se prueba **con el rol que menos ve**, no con el gerente
     (`la-caja.prueba.ts`, «con También camareros, Sara abre y cierra»).

267. **Dos tablas pueden llamarse igual en dos esquemas, y lo que las recorre por su nombre las confunde.** R3 · 1
     creó `estook.cobro` (lo que cobra la caja) y ya existía `plataforma.cobro` (lo que cobra Estook a sus clientes).
     La prueba que ataca toda la API desde otro negocio seguía las claves ajenas por el nombre de la tabla, sin su
     esquema, y le pidió a la de dentro una columna de la de fuera: «column "organizacion_id" does not exist», sin
     decir de dónde venía. Se localizó haciendo que la prueba dijera **qué consulta fallaba**. **Lo que recorre el
     catálogo de la base mira siempre el esquema**, y un fallo de SQL sin dueño se busca enseñando la consulta, no
     leyendo el código nuevo (`nadie-toca-lo-de-otro-negocio.prueba.ts`).

268. **Una pantalla que nadie ha visto funcionar no está hecha, aunque su API tenga quince pruebas en verde.** La
     caja llegó al relevo «construida» y sin ver. Su prueba de pantalla (`la-caja.spec.ts`), escrita el 10-nov,
     encontró dos fallos a la primera: «Abrir caja» junto a Fichar tecleaba el PIN y dejaba en la sala (la entrada
     manda a todos a la sala), y **el cambio que hay que dar desaparecía**, porque al cobrar la mesa queda libre, el
     plano se refresca y cerraba la ventana con el cambio dentro, unas veces sí y otras no. **Lo que se construye con
     pantalla lleva su prueba de pantalla en la misma entrega**, y una prueba que falla una de cada dos veces está
     enseñando una carrera de verdad, no un despiste suyo.

269. **Cambiar una pantalla por otra obliga a buscar todos los botones que llevan a ella.** Con Estook TPV, «Cierre»
     pasó a «Cierres de caja», solo para ver, y seguían llevando allí «Cerrar la caja» (el «+», el buscador, Fogón y
     el Panel), «Cerrar la caja de hoy» (Negocio › Ventas) y «Cerrar el día» (Información): botones que prometen y no
     hacen, el fallo de siempre. **Antes de dar por cambiada una pantalla se busca su dirección en todo el código**
     (`grep` de `/servicio/jornada/cierre`), y lo que se va con un plan se dice en el catálogo de acciones
     (`catalogo.prueba.ts`).

270. **Un identificador al azar puede traer dentro la cifra que una prueba busca.** «La cocina no ve ni un precio»
     miraba que la respuesta no llevara «1400» en ningún sitio, y el 10-nov un plato nació con un id acabado en
     `…651400`: rojo sin que nada estuviera mal. **Las pruebas que buscan una cifra en un texto quitan antes los
     identificadores** (`la-carta-que-trabaja.prueba.ts`).

271. **Lo que hace la API sin sesión no ve a las personas, y está bien que no.** La pantalla del PIN de la caja
     tenía que decir «Cobro pendiente · Mesa 3 · Lucía» sin nadie dentro: la API lo lee como el sistema, y la fila
     de la persona no salía (el sistema no ve las personas, y no debe). En vez de abrir la tabla, una función
     `security definer` devuelve solo lo que hace falta —la mesa, el importe y el nombre de pila— y solo al sistema
     (`los_cobros_pendientes_de_la_caja`, 0117). **Para leer sin sesión, una función que dé lo justo, no una
     política que abra la tabla**; y se prueba con una sonda que cuente cada tabla por separado como el sistema.

272. **Una pantalla que sale de una lista se va cuando la lista cambia.** Pasó dos veces en dos días: la
     ventana de la mesa al cobrarla (lección 268) y la de cobrar un pendiente, que al cobrarlo dejaba de estar en
     la lista y la pantalla del cambio se cambiaba por «ya no está pendiente». **Lo que se está haciendo se
     guarda en la pantalla mientras dura**, y no se vuelve a buscar en lo que el refresco trae
     (`CobroPendienteDesdeLaPuerta`, `LaVentanaDeLaMesa`).

273. **Añadir una carpeta entera arrastra lo que no es tuyo.** Un `git add pruebas/e2e` subió la prueba temporal de
     capturas que vive sin subir en esa carpeta y que no es de ninguna cuenta (ESTADO, sección 0), y GitHub se puso
     en rojo en tres máquinas por algo que no era de la entrega. **Se añade fichero a fichero lo que se ha tocado**,
     y antes de abrir el pull request se mira `git diff --name-status main...HEAD` buscando lo que nadie ha escrito.

274. **Lo que se le dice a Richi de la seguridad se mira antes en el código.** En un análisis de lo pendiente se
     escribió que un local en Esencial podía llegar a cosas de Pro llamando a la API, leyendo solo la ficha de M26
     del Plan. Richi se alarmó, con razón. Mirado después: los aparatos de Estook TPV ya los cerraba la API desde
     la 0120, y lo que faltaba era más pequeño (lo que se hace desde Estook con la sesión de una persona).
     **En un análisis se separa lo comprobado en el código de lo que dice un documento**, y lo de seguridad,
     permisos o dinero se comprueba siempre antes de escribirlo (0146, sección 8).

275. **Que la vuelta salga en verde no basta: tiene que verla el pull request.** En la #190 (17-nov) la vuelta
     que lanzó «Las fotos nuevas» sobre su commit salió en verde, pero GitHub no la enlazó con el pull request,
     que seguía esperando las tres comprobaciones obligatorias («Expected — waiting»). **Se mira el pull
     request (`gh pr checks`), no solo la vuelta**; y si pasa, un commit vacío lanza una vuelta normal que sí
     se enlaza. Y las vueltas de `main` que se quedan «en cola» sin ningún trabajo dentro (11-nov) no se pueden
     cancelar ni borrar, ni desde la web ni desde la API: son de GitHub, y no frenan las demás.

276. **Una migración no borra lo que lee la API de antes.** Al pasar «fijado» del botón del TPV al plato
     (0120, 21-nov) la primera versión borraba `boton_del_tpv.fijado`. Pero el orden es fusionar, migrar y
     **después** desplegar: en ese rato la API de antes sigue leyendo la columna al montar la carta de la sala,
     y el TPV se habría quedado sin poder tomar nota hasta el despliegue. **La columna se deja, sin usar, y se
     quita en una migración de después**, cuando ninguna API la lea. Lo mismo vale para renombrar una columna o
     cambiarle el tipo: primero se añade lo nuevo, después se deja de usar lo viejo y al final se borra.

277. **Lo que pasó un día se cuenta en ese día, no en el de lo que lo contiene.** Negocio › Ventas › Cobros
     decía «Hoy no se ha cobrado nada» con cuatro cobros hechos ese día (22-nov, IKATZ): la consulta contaba
     cada cobro en la fecha en que **se abrió su caja**, y la caja llevaba abierta desde el 18. «Cómo se
     cobra» del Panel hacía lo mismo, y el Historial del almacén escribía «Hoy» con el día del calendario
     mientras cada línea lleva la jornada, con su hora de corte. **Cada cosa se cuenta en la jornada en que
     ocurrió** (la del cobro, la del movimiento), calculada con la zona y la hora de corte del local; la
     fecha de la caja es la de su Z. Lo vigila `lo-vendido-baja.prueba.ts`, que abre la caja cinco días
     antes de cobrar y se vio fallar con el arreglo quitado (0149).

278. **Que la API lo haga «como el sistema» no le deja ver lo que la persona no ve.** Al repartir las propinas
     entre los que han fichado, la lista solo traía a la camarera que cerraba: la seguridad por filas de los
     fichajes (0027) le deja ver los suyos, y `enNombreDelSistema` no lo salta en esa tabla. La prueba contra la
     base lo vio con dos fichados y uno en la lista (23-nov). **Para leer de otros lo justo, una función con
     privilegio que devuelve solo eso** (`fichados_del_dia`: el nombre y el rol, a quien ve la caja), en la lista
     de funciones con privilegio que vigila `almacen.prueba.ts` (0152).

279. **Una pregunta que no dice a quién le llega se contesta al revés.** En la Ampliación (24-nov) pregunté
     «recordatorios: correo ahora y WhatsApp con M25» y Richi entendió los avisos del calendario a los
     empleados: contestó «correo apagado» cuando era el correo a los clientes que reservan. Y propuse contar
     el plazo de confirmar una reserva desde que se hace, que no sirve si se reserva dos días antes. **Cada
     pregunta dice quién recibe o quién hace la cosa (cliente, empleado, gerente) y en qué pantalla, y la
     opción recomendada se prueba antes con un caso real del local** (0153, sección 9).

280. **Lo que dejan la pantalla y el servidor lo puede negar la base.** En la maqueta de la Ampliación 1
     escribí «sin migración nueva» para la bebida que espera al camarero; al construirla, la sala ya podía
     marcarla en el servidor, pero un disparador de la 0103 la seguía rechazando (`sin_permiso`). **Antes de
     prometer que algo no toca la base, se buscan en las migraciones los disparadores y las políticas de las
     tablas que cambia**, y lo que se promete en la maqueta se dice con eso mirado (0153, sección 10).

281. **Lo que lee las migraciones se queda corto la primera vez que se hace algo nuevo.** La 0141 es la primera
     migración que borra una tabla de `estook`, y la herramienta que compara lo que cada migración quiso dar a la
     API con lo que tiene (`los-permisos-de-la-api.mjs`, 0089) solo sabía leer crear, dar y quitar: seguía
     esperando la tabla borrada con sus permisos y la prueba se puso en rojo en local (28-nov). **Cuando una
     migración hace algo que no se había hecho nunca (borrar una tabla, renombrar, cambiar de esquema), se buscan
     las herramientas que leen las migraciones** (`lasMigraciones` y quien la usa) y se les enseña, con su prueba.

282. **Una regla escrita en cuatro sitios acaba diciendo cuatro cosas.** Quién manda más que quién se decidía en
     la base (la ficha), en `jerarquia.ts` (el acceso), al invitar y al poner el sueldo, cada uno con su
     consulta; la del sueldo contaba también los puestos ya acabados, y **quien había sido dirección podía poner
     el sueldo del area manager** (la Auditoría 3, visto con su prueba el 29-nov). **Una regla vive en un solo
     sitio** —aquí, `estook.su_amplitud` en la base (0143)— **y las excepciones se escriben aparte, con su
     nombre**; y una prueba compara el maestro con la base (`roles-contra-la-base`).

283. **Lo hecho sin conexión sube con un turno que caduca.** Desde T5 · 2 · 1, lo guardado en el aparato sube con
     el turno de quien lo hizo, y un turno vale 16 horas (`turno_activo`). Para un pedido daba igual; para **lo
     cobrado sin internet**, un corte por la noche que vuelve por la mañana dejaba el cobro sin subir y el
     justificante sin ticket (M20C · 2, visto al leer `quien-llama.ts` antes de programar, 29-nov). **Lo que
     tiene que acabar en Hacienda no puede depender de una sesión**: si el turno ya no vale, lo sube quien esté
     dentro, a nombre de quien lo hizo (`hecho_por`, solo sin internet y de alguien que podía), y si no hay nadie,
     espera; y se acepta un mes, no una semana (0157). **Antes de guardar algo «para subir después», se mira con
     qué credencial subirá y cuánto vive.**

284. **Lo que lee el sistema tiene que poder verlo el sistema.** En M20C · 2 la caja de centro recibe, con su
     llave y sin nadie dentro, lo que necesita para el justificante sin internet: la empresa. La API lo lee como
     el sistema, pero la política de `estook.empresa` solo deja verla a quien lleva la facturación, y el sistema
     no es nadie: llegaba `elJustificante: null` y, sin internet, la caja no cobraba. Ninguna prueba lo vio porque
     ninguna miraba lo que trae la cola de la caja; lo encontró la de T6 · 3 al leer la empresa como el sistema
     (30-nov). **Cuando un camino nuevo lee como el sistema, una prueba mira que llega lo que tiene que llegar**,
     y cada tabla que se lee así deja verla a `estook.es_el_sistema()` (0146).

285. **Una regla escrita no basta si no se busca.** Al día siguiente de la 284, la caja tenía que leer como el
     sistema el prefijo de los tickets del local, para su serie de sin internet (0159), y la política de
     `facturacion.serie` tampoco dejaba verla al sistema: llegaba `sinInternet: null` y la caja habría dado
     justificante para siempre sin decir por qué. Lo cazó la prueba contra la base, que miraba justo lo que
     llega. **Antes de leer como el sistema una tabla que no se leía así, se busca su política**, y la prueba
     mira el valor que llega, no solo que no falle.

286. **Antes de subir, todas las pruebas de pantalla, no una muestra.** En Estook Pay · 1 (0160) se pasaron solo
     las que parecían tocadas, y GitHub cazó dos más: el catálogo contaba 77 errores (había 78) y Clientes
     pagaba Esencial, que ya no se contrataba (2-dic). Pasar las 402 en escritorio tarda diez minutos.
     **Un cambio en el dominio o en el catálogo de errores se prueba con todas las pantallas antes de subir.**

287. **Si lo último de la rama es el commit de «Las fotos nuevas», el PR se queda en naranja para siempre.**
     La vuelta que lanza ese trabajo es «a mano» (`workflow_dispatch`): pasa en verde, pero GitHub no la enlaza
     al PR y las comprobaciones obligatorias se quedan «Waiting for status to be reported». Pasó en la #226 y
     en la #231 (2-dic). **Se arregla con un commit nuestro encima, y antes `git pull`** para traer las fotos.

288. **Un estado del proveedor que no se traduce no es «revisando».** En Pay · 2 · 1 se tradujo el tono del
     alta de Tapaya a los cinco estados de Estook, pero no su etapa `waitingForSignature`: en real, mientras
     espera la firma del contrato, la app habría dicho «Necesitamos una cosa más» con la lista vacía. En su
     entorno de pruebas nunca sale (la firma se da por hecha), y lo cazó la revisión final leyendo su OpenAPI
     etapa a etapa (3-dic). Esa misma lectura vio que su guía exige nombrarlo en nuestra privacidad.
     **Al traducir los estados de un proveedor se recorre su lista entera (etapas y pasos), y lo que su entorno
     de pruebas se salta se prueba simulándolo.**

289. **El Fogón de mentira no rechaza lo que rechaza el de verdad.** Leer un contrato (y las nóminas, y la
     carta) le mandaba a Anthropic las instrucciones con un bloque vacío, el del resumen del local, que esas
     tres no llevan. Anthropic no admite un bloque de texto vacío y contestaba con un error, que llegaba a la
     persona como «Fogón no ha podido contestar»: **el contrato no se pudo leer nunca en producción**. Las
     pruebas pasaban porque el Fogón de mentira contesta a todo. Lo vio Richi subiendo un contrato (3-dic, noche).
     **Lo que se le manda a un proveedor se arma en una función con su prueba (`lasInstrucciones`), y una
     función nueva de Fogón se prueba una vez con el de verdad antes de darla por buena.**

290. **El cristal encierra lo que va fijo a la pantalla, y una mesa redonda no es un cuadrado.** En el rediseño
     del TPV (0162), Cobrar se abría desde la columna de cristal del plano y salía aplastado dentro de ella:
     el efecto del cristal (`backdrop-filter`) hace que lo `fixed` de dentro se mida desde la columna, no
     desde la pantalla. Y el texto de las mesas redondas se salía del círculo con una mesa abierta 20 horas.
     Lo vio Richi en producción (4-dic), no las pruebas ni yo: solo se había mirado con datos bonitos y
     abriendo Cobrar desde la mesa, no desde la columna. **Lo que ocupa toda la pantalla se pinta en el cuerpo
     de la página (`createPortal`), y antes del PR se abre cada pantalla desde todos los sitios que la abren,
     en los cuatro tamaños, con datos difíciles.**

291. **Un `<dialog>` abierto tapa todo lo que no sea otro `<dialog>`, y la letra no crece en lo fijo.** En
     la entrega 4 del cristal (0162), en el móvil, Cobrar desde la hoja del pedido se abría debajo de la
     hoja y no se veía: la hoja es un `<dialog>` (va en la capa de arriba del navegador) y la ventana de
     Cobrar de la entrega 3 ya no lo era. Las pruebas no lo vieron porque cobran desde la tablet y el PC.
     Y con la letra grande, lo medido en píxeles fijos (anchos de columna, avisos, baldosas) no crecía: el
     texto se cortaba con «…» o se montaba. **Al cambiar una ventana de hoja a cristal, se abre desde la
     hoja del móvil; y lo que lleva texto se mide con la letra (`letra-[…]`, `calc(…*var(--escala))`) y se
     mira en las tres letras.** Una baldosa con proporción solo crece con `overflow: clip`, no con `hidden`.

292. **Un fallo de compilación puede salir disfrazado de otro.** En el repaso del 6-dic (0162, sección 11),
     al mover un bloque de Ajustes quedó un JSX roto. La compilación de Estook TPV no dijo dónde: el
     complemento que escribe la dirección del QR busca `dist/index.html` al acabar y, como no existía,
     **el único error visible era «ENOENT» en ese complemento**. La vista del navegador se quedó en blanco y
     el compilador vigilante se paró sin avisar. **Después de cada cambio a mano en un fichero, se pasa
     `tsc` antes de mirar la pantalla; y si la compilación habla de un fichero que falta, se busca primero
     un error de antes.**

293. **Lo que protege el hijo no sirve si el padre lo quita.** Al cobrar lo último desde dentro de la
     mesa (0164), la mesa se cerraba y su pantalla cambiaba entera a «ya no está abierta»: con ella se
     iba la ventana de cobrar, que sí sabía quedarse hasta «Listo» (0144). Venía de antes del
     rediseño; las pruebas cobraban desde el plano, no desde la mesa. **Cuando una pantalla cambia
     entera por un dato que llega (cerrada, borrada, sin permiso), se mira si dentro hay algo a medias
     que deba terminar antes, y se prueba desde cada sitio que lo abre.**

294. **Lo que se dibuja a proporción tiene que caber también por lo alto, y se mira en el aparato de
     quien lo usa.** El editor de la sala (0165) se comprobó en 1366 × 768 y cabía; en el portátil de
     Richi, con Windows al 150 %, la ventana es de 1333 × 690 y la última fila de mesas quedaba fuera:
     la sala, a 16 por 10, tomaba todo el ancho sin mirar el alto. **Lo que guarda su proporción se
     encaja en los dos lados (`min(100cqw, 160cqh)`), y cada pantalla se recorre con capturas en el
     portátil de Richi, la caja, la tablet, el móvil y la pantalla de cocina antes de dar nada por
     bueno.**

295. **Un botón apagado que espera un paso que el propio botón podría dar es un fallo de diseño.**
     «Cobrar» se apagaba mientras hubiera platos sin mandar, y el camarero tenía que adivinar que
     primero tocaba «Mandar». Richi: «¿por qué pondrías algo que no se puede usar?». Ahora «Cobrar»
     manda lo que falta y abre el cobro (0166). **Antes de apagar un botón se mira si lo que falta lo
     puede hacer él mismo, sin riesgo y sin preguntar; solo se apaga cuando hace falta una decisión
     de quien lo usa, y entonces se dice cuál.**

296. **Lo que está bien en un sitio puede estar mal en el de al lado.** En la #248 «Cobrar» pasó a mandar
     a cocina lo que faltaba («que al pagar se envíe directamente a cocina», 0166), y se hizo en todas
     partes. En la venta rápida es así; en una mesa se manda y se paga al final, y Richi se encontró la
     cocina con lo que la mesa aún no había pedido. Al revisarlo salió además que «Liberar la mesa»
     dejaba irse una mesa sin cobrar. **Antes de cambiar lo que hace un botón se mira cada sitio donde
     sale (sala, barra, venta rápida, comandero); si lo pedido puede valer para uno y no para otro, se
     pregunta para cuál; y lo que toca dinero se protege también en la base (guardianes que no dejen
     cobrar dos veces ni de más).**

297. **Lo que se retiene a propósito también hace esperar a alguien.** La 0163 decidió que un pase que
     espera a que la sala lo marche no se retrasa nunca, porque se retiene adrede; la Mesa 4 pasó casi
     cuatro horas en «Marchar P2» sin ponerse roja. El cliente no sabe de quién es la culpa: espera.
     **Cada estado en el que alguien espera lleva su tope y su rojo, también los que dependen de la
     sala; y un botón que no se entiende sin explicación («No ha pasado») o que sale apagado sin
     servir, no se pone: se quita o sale solo cuando sirve.**

298. **Lo que falta en un local no se arregla quitando la función.** La 0168 escondió «Cuenta» donde no
     hay impresora para la cuenta; IKATZ no tiene, y la cuenta desapareció de la mesa, de la comanda y
     del cobro. Richi: «¿por qué no sale la cuenta?… mira cómo afecta cada cambio a lo demás». **Antes
     de esconder algo por cómo es un local (sin impresora, sin cajón, sin cocina) se mira qué local de
     verdad está así y qué hace entonces el camarero; si la función sigue haciendo falta, se da de otra
     forma (en la pantalla), nunca se quita.**

299. **Un aviso sin su porqué no avisa: confunde.** La Mesa 4 salía «Todo listo» en rojo por una bebida
     sin servir que la mesa no nombraba; el «!» quería decir retraso y también «más de seis horas»; y
     la entrada contaba las cosas por hacer de otra manera que «Ahora». Richi: «unos listo en verde,
     otros listo en rojo… no entiendo». **Cada aviso sale de una sola regla, dice siempre por qué, tiene
     un solo dibujo que significa una sola cosa, y lo que se cuenta en dos sitios se cuenta con la misma
     función.**

300. **Lo que la base de pruebas convierte por su cuenta, producción no lo convierte.** El total de un
     cierre es `bigint`; `postgres.js` lo da como texto, PGlite lo daba como número. En las pruebas la
     semana sumaba bien; en producción se pegaba («0» + «8105» + «51544») y el Panel de IKATZ decía «Hoy
     2061925 % de 0 €». **Las pruebas leen la base como producción (`bigint` y `numeric`, como texto), y
     cada cifra de la base se convierte a número a propósito, con un fallo claro si no es un entero.**

301. **«Igual que el editor» quiere decir con el mismo código, no parecido.** El servicio repartía lo que
     sobraba de pantalla entre los huecos (0162) y las mesas salían más separadas que en el editor;
     Richi: «tiene que ser una copia literal, ya te lo había dicho tres veces». **Lo que tiene que verse
     igual en dos sitios se dibuja con las mismas funciones y el mismo componente, y una prueba compara
     las dos geometrías; si algo pide verse distinto, se pregunta antes.**

302. **El sistema no ve a las personas.** El aviso de la caja de otro día unía la caja con quien la abrió
     (`estook.persona`); el reloj lee en nombre del sistema, y las políticas no le dejan ver las personas:
     la consulta se quedaba sin filas y el aviso no salía, sin ningún error. **Lo que lee el reloj no se
     une a `estook.persona` (se dice el cajón, no quién la abrió), y cada aviso nuevo del reloj tiene una
     prueba que lo ve salir.**

303. **Lo que depende de la hora no se manda contado: se manda de qué depende.** La API daba los
     minutos de cada mesa ya contados, y la pantalla solo volvía a leer cuando algo cambiaba: el plato
     tachado se quedaba en «4 min» hasta que Richi recargaba, y el bloqueo miraba cada 5 segundos.
     **Un tiempo que corre se cuenta en el aparato, cada segundo y al volver a la pantalla, con un solo
     reloj para toda la app; la API manda cuándo empezó y a qué hora leyó, y la cuenta la hace la misma
     función en la API y en el aparato.**

304. **La misma cifra no puede salir con dos bases.** El objetivo de ventas salía «64.450 €» en la tarjeta
     de Objetivos (con IVA) y «58.591 €» en la de Ventas (sin IVA): el mismo objetivo con dos cifras,
     y parecía mal escrito. **Cada cifra de dinero se enseña en toda una
     pantalla con la misma base, y donde se escribe con otra (la casilla del objetivo, con IVA) se dice
     al lado cuál es y cómo se verá.**

305. **Las e2e en local prueban la última compilación, no el código.** El TPV y la app de las e2e se
     sirven con `vite preview`, que enseña la carpeta `dist` tal como quedó. En la 0171 las e2e del TPV
     pasaron en verde contra una compilación de la mañana, sin nada de lo nuevo; se vio al buscar
     «Cuenta pedida» en una foto y no estar. **Antes de las e2e en local se compila lo cambiado
     (`pnpm prueba:e2e:completa`, o `build` de cada app con `VITE_API_URL` de la API de pruebas), y lo
     nuevo se busca en pantalla al menos una vez.** Recompilado, salió un fallo que la compilación vieja
     escondía: la prueba de la barra cerraba su pantalla en cuanto veía el tachado pintado, con la
     petición aún de camino (lo tachado se pinta al momento y sube detrás). Una prueba que cierra un
     aparato espera antes a que Estook tenga lo que ese aparato mandó.

306. **Un tope de la base mira una cifra; con una segunda cifra, hay que decir cuál.** Con los descuentos,
     el cobro guarda lo de la carta y el cliente paga menos. La comprobación del servidor miraba lo que
     paga el cliente, y la base, lo de la carta: un cobro de 3.050 € con un 10 % pasaba el servidor y la
     base lo habría rechazado con un error sin explicar (se vio al repasar, antes de subirlo). **Cuando un importe pasa a tener dos caras (de carta y
     pagado), cada tope se revisa en el servidor y en la base, y los dos miran la misma.**

307. **Lo que valida la caja de centro sin internet va con la versión de la caja.** El efectivo dejado en
     el comandero lo guarda la caja para Windows, que lo comprueba con su copia de `@estook/dominio`: un
     campo nuevo (el descuento) lo rechaza una caja de antes, aunque la API y el TPV ya lo sepan. **Cada
     cambio en lo que viaja por el centro sube la versión de la caja, y el aparato que se lo manda dice
     qué hacer si la caja es de antes**, en vez de un fallo sin más.

308. **Lo que funciona en la maqueta puede no funcionar empaquetado: se mira lo construido, no solo el
     código.** En la maqueta, `ticket.js` se cargaba antes que `web.js` y el ticket de la mesa 3 salía. Al
     empaquetar la web, Vite puso delante lo común a todas las páginas y el ticket llegaba tarde: la
     impresora salía vacía, sin un solo error (se vio al mirar la web construida, antes de subirla). **Un
     guion llano que necesita lo de otro no da por hecho el orden: se pinta cuando están los dos, y la
     web se revisa construida (`pnpm build` y servida tal cual), no solo en desarrollo.**

309. **Lo que se busca por su etiqueta busca un trozo: un texto nuevo puede robarle el nombre a otro.**
     El separador de la puerta nueva decía «o con tu correo» también para el lector de pantalla, y
     `getByLabel('Tu correo')` encontraba dos cosas: unas treinta pruebas en rojo sin haber tocado la
     casilla (se vio al pasarlas, antes de subirlo). **Lo que es solo adorno va sin nombre
     (`aria-hidden`), y un texto nuevo que contiene la etiqueta de otro campo se busca antes en las
     pruebas.** En la misma entrega, el contador de tamaño sumaba dos veces el mismo fichero de letra
     porque dos `@font-face` lo pedían: medir cuenta lo que se descarga, no lo que se nombra.

310. **Cambiar el aspecto de una pantalla es pasar todas las pruebas que la abren, no solo las que la
     nombran.** Con la puerta nueva pasé las pruebas que buscan sus textos, y en GitHub fallaron otras
     dos que la miran por dentro: el contraste de cada letra y el logotipo con cada tema. Como no todo
     el rojo eran fotos, la integración no rehízo las fotos sola, y Richi perdió una vuelta. Las dos
     eran de la prueba y no de la pantalla salvo una: el texto tenue de la maqueta no llegaba al
     mínimo de contraste. **Antes de subir un cambio de aspecto se pasan todas las e2e del ordenador
     (`npx playwright test --project=escritorio`), y lo que solo queda en rojo son las fotos.**

311. **Lo que se prueba contra una copia de mentira no prueba los límites del de verdad.** Con los
     precios de la 0160 faltaban catorce precios en Stripe, y la API los buscaba todos de una vez: Stripe
     solo deja diez y contestaba que no. Nadie podía pagar, y las pruebas, con el Stripe de mentira,
     seguían en verde (lo vio Richi al probar una cuenta). **Lo que se le pide a un servicio de fuera
     se mira en su documentación, con sus topes, y la prueba simula esos topes**, no solo la respuesta
     buena.

312. **Lo que se ve en el móvil se revisa en el móvil, pantalla a pantalla, antes de entregarlo.** La
     web pasó sus pruebas y se miró en el ordenador; en el móvil, de la mitad para abajo, todo era
     enorme: el menú, los precios, las tarjetas, un aparato que no cabía. Lo vio Richi. **Antes de
     entregar algo que se ve, se hacen capturas del móvil de cada página, pantalla a pantalla, y se
     miran todas**: lo que no cabe o sobra se ve de un vistazo.

313. **Una variable que cambia en la raíz de la página la recalcula entera en cada fotograma.** La
     luz del fondo de la web cambiaba `--luz` en `<html>` durante 1,2 s en cada parte; en un Android
     medio, eso y el grano que se movía sin parar daban tirones que Richi veía como «vibra». No se
     veía en el ordenador. **Lo que se anima se escribe solo en el elemento que lo usa, y el
     rendimiento se mide con el procesador frenado (`Emulation.setCPUThrottlingRate`) y el dedo
     simulado antes de suponer la causa.**

314. **Lo que falla se arregla; no se quita.** Arrastrar la barra lateral se saltaba la intro, y en
     vez de arreglarlo se quitó la barra mientras duraba: quien no tiene rueda se quedaba sin poder
     bajar. Richi: «te dije que lo arreglases, y has optado por quitarla». **Si algo no funciona, se
     hace funcionar; quitarlo es otra decisión, que se pregunta.** Lo mismo con el vídeo: «por
     partes» resolvía el deslizamiento rápido a costa de que dejara de seguir a la mano.
315. **Una prueba que lee los ficheros de git no ve los nuevos.** La de los enlaces pasó en el
     ordenador y cayó en GitHub: `docs/lo-que-hay-en-la-app.md` llevaba un enlace roto, pero aún no
     estaba añadido a git y la prueba solo miraba `git ls-files`. **Ahora mira también los nuevos**
     (0182). Y al mover enlaces con reemplazos encadenados, el segundo puede deshacer el primero:
     se comprueba el resultado, no el reemplazo.

316. **La API de pruebas corre con Node quitando solo los tipos, y no todo TypeScript se quita.** Un
     `constructor(readonly estado: number)` (los errores del conector de Uber, 0183) pasó `pnpm tipos`
     y todas las pruebas de vitest, pero tiró la API de pruebas al arrancar las e2e
     (`ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`). **Ahora el servidor lleva `erasableSyntaxOnly`**: lo que
     Node no sabe quitar (`readonly` y `private` en el constructor, `enum`, `namespace`) falla ya en
     `pnpm tipos`. Se vio fallar con el constructor de antes (tres errores).

317. **Lo que mide si algo cabe tiene que volver a medir cuando cambia el texto, no solo el tamaño.** El
     título del móvil se medía al montar la barra y con un `ResizeObserver` de la barra; al ir de Ajustes a
     Para llevar, el título cambiaba y la barra seguía igual de ancha, así que salía «Para» en vez de «Para
     llevar». Lo vio Richi. **Ahora un `MutationObserver` mira lo que hay dentro** (sin los atributos, que
     son los que pone la medición, para no medir sin fin), y la e2e de Para llevar comprueba en el móvil
     que el título cabe entero. Se vio fallar sin el arreglo. **Y lo del móvil se prueba también en el
     iPhone pequeño** (`CON_WEBKIT=1 npx playwright test --project=movil-safari`): en sus 320 px el
     título no tenía ni un píxel, y solo lo vio la integración continua.

318. **Un número que se repite en dos sitios se vigila con una prueba que los compare.** La 0164 sumó una
     regla fiscal (el pan al 4 % para llevar) y `bd:comprobar-api` siguió esperando 17: el 13-dic dio en
     rojo una base que estaba bien. **Ahora `fiscal.prueba.ts` lee el número de `comprobar-api.mjs` y lo
     compara con las reglas de la base de las pruebas**; se vio fallar con el 17. Si se suma una regla, se
     cambia allí en el mismo pull request.

319. **Lo que firma la caja sin internet lo vuelve a mirar Estook al subirlo: las dos entradas, iguales.**
     En la 1 · 2 la caja ya ponía la letra y el menú en cada línea, pero la entrada de Estook, estricta,
     no los conocía y habría rechazado al subir todo lo cobrado sin internet; y aceptaba menos platos por
     menú (300) que la caja (999). **Ahora `lo-que-firma-la-caja.prueba.ts` pasa por la entrada de Estook
     lo más grande que firma la caja**; se vio fallar con el tope de 300. Un campo nuevo en lo que firma
     la caja se añade en el mismo pull request a las dos.
320. **Una palabra suelta no dice qué es un plato.** «Taza» proponía «Otro artículo», y «Chocolate a la
     taza» se habría cobrado al 21 % también en la mesa. Lo que se vende para tomar no es un objeto: la
     palabra de objeto solo cuenta si el nombre no dice también una bebida (café, chocolate, cerveza…;
     `para-hacienda.prueba.ts`, vista fallar).
321. **Un dato que cambia de sitio se busca en todo lo que lo lee.** Con el menú repartido, el precio pasa
     del menú a sus platos en el ticket, pero en la cuenta sigue en el menú: lo devuelto de un plato de
     dentro no restaba nada en Lo vendido, que leía la cuenta. **Ahora se resta del menú**
     (`lo-vendido.prueba.ts`, vista fallar).
322. **Un tipo de IVA no se saca de importes ya redondeados.** Los informes sacaban el IVA de lo vendido
     del total entre la base de los tickets: un ticket de 20,00 € (base 18,18) daba un 10,01 %, y el
     objetivo de la semana, quitado con ese tipo, salía mal. **Se saca de lo que lleva cada tipo** (el
     desglose), y entonces un local que solo vende en la sala da un 10 % justo. Lo cazó la batería
     entera, no las pruebas de la entrega: los informes viven lejos de lo que se toca.
323. **Cobrar no es entregar.** La venta rápida se cobra al pedir, y el cobro cerraba la cuenta: lo del
     local iba a la cocina y no salía en ningún sitio del TPV, y lo de llevar saltaba a «Entregados» sin
     estar hecho. **Ahora sigue abierta, pagada, mientras la cocina la tiene** (0186;
     `para-llevar-del-local.prueba.ts`, vista fallar). Lo que se paga antes de servirse se sigue igual que
     lo que no se ha pagado.
324. **Un estado guardado se queda viejo si depende de otra cosa.** La reserva se marcaba «sentada» al
     sentarla y nadie la cambiaba al cerrar su mesa: cobrada y liberada, seguía «Sentada». **Ahora la
     consulta dice cuándo se cerró su mesa** (0186; `las-reservas.prueba.ts`, vista fallar).
325. **Cambiar el tipo de algo lo cambia en todo lo que mira ese tipo.** La 1 · 2 de la 0185 abrió la venta
     rápida «Para llevar» como pedido para llevar por el IVA, y así entró en el tablero de llevar, que la
     daba por entregada al cobrarla. Antes de cambiar un tipo, un estado o un dato, se busca **quién más lo
     lee** (el efecto rebote, `CLAUDE.md`).
326. **Una prueba que deshace una migración tiene que volver a sembrar.** Las semillas ponen las categorías
     de cada local después de migrar; al deshacer la 0165 para probar «antes de migrar», la base se quedaba
     sin las de antes y la prueba miraba otra cosa. **Se vuelve a llamar a `sembrar_categorias`** tras
     deshacerla (`el-almacen-en-tres-grupos.prueba.ts`).
327. **Lo que propone la pantalla lo tiene que proponer también el servidor.** El fallo 2 de la 0185 vivía en
     la pantalla (`categoriaFiscal ?? 'alimento'`), y el servidor, si no le llegaba, también lo daba por comida:
     cualquier pantalla nueva que creara productos repetiría el fallo. **Ahora lo decide el servidor** cuando no
     llega (`loQueEsElProducto`), y la pantalla manda siempre lo que se ve (vista fallar con el servidor de
     antes: 5 rojas).
328. **Una prueba no depende de la hora a la que se pasa.** La del IVA por modo montaba el menú para el
     14-dic con el reloj de verdad: pasada de madrugada, la jornada del cobro (que corta a las 3:00) aún era
     la del 13 y el calendario del menú ya era el 14, y el cobro decía «no está hoy en ese menú». **Ahora
     la API de la prueba lleva su reloj** (el 14-dic a mediodía, que corre). Lo cazó la batería entera
     pasada a las 0:20.
329. **Lo que no está pagado no llega a la cocina, en la venta rápida.** «Cobrar» abría la cuenta, la pedía y
     la mandaba, y después cobraba: si el cobro se cancelaba, la cocina ya la tenía. **Ahora la manda el cobro**
     al quedar pagada entera (0187; `para-llevar-del-local.prueba.ts`, vista fallar con la orden de mandar
     quitada del cobro).
330. **Un botón llama a la orden de lo que hace, no a la de otra pantalla.** «Pedido entregado» y «Entregado»
     llamaban a `liberar_mesa`, la de la sala, que pregunta por lo que queda por servir: en una bolsa nadie
     marca las bebidas, y no se podía entregar. **Ahora tienen la suya**, `entregar_el_pedido` (0187).
331. **Un efecto que abre una ventana con cada lectura no deja cerrarla.** La de conectar Uber se abría otra
     vez cada vez que se releían los ajustes (cada segundo): la «X» no hacía nada. **Un efecto así depende de un
     sí o un no que cambie de verdad**, no del objeto que se relee (0187).
332. **Si la documentación de fuera da dos caminos, se miran los dos antes de decir «no hay».** Uber nombra dos
     rutas para las tiendas del dueño; se usaba una, volvió vacía y la pantalla dijo «no tiene ninguna tienda».
     **Ahora se pregunta a las dos** (0187; `uber.prueba.ts`, vista fallar).
333. **Una migración que cambia lo sembrado busca quién lo cuenta** (lo mismo que la 318, otra vez: el efecto
     rebote, 0186). La 0165 repartió las dos categorías de bebidas del catálogo de referencia en seis (de 22 a 26) y `bd:comprobar-api` siguió esperando 22: el 15-dic dio en rojo una base que estaba bien. **Ahora
     `el-catalogo-que-cuenta-la-api.prueba.ts` compara los seis números del catálogo** (alérgenos, productos,
     categorías, recetas, líneas y objetivos) con la base de las pruebas; se vio fallar con el 22.
334. **El fallo de un servicio de fuera dice lo que dijo el de fuera, y habla de lo que se estaba haciendo.**
     Conectar Uber reutilizó el traductor de los fallos de los pedidos: Richi leyó «no deja conectar este
     pedido» al conectar una tienda, y el código y el porqué de Uber se perdieron, así que no se pudo saber
     qué pasaba sin adivinar. **Ahora conectar tiene su mensaje, con el código y el texto de Uber, y se apunta
     en el registro** (0189; `uber-eats.prueba.ts`, vista fallar). **Y en todos los que usan el mismo
     traductor**: se arregló solo conectar, y Richi vio lo mismo al pausar; Glovo tenía una copia igual.
     Ahora los dos hablan de lo que se hacía y enseñan lo que dijo el de fuera (`uber-eats` y `glovo.prueba.ts`).

335. **Una maqueta aprobada lleva a la vista cuándo se construye.** La 0185 aprobó cuatro el 13-dic; dos se
     construyeron y las otras dos (las bebidas y la carta online) quedaron en la cola, detrás de M29 · 2 y de
     Glovo · 2, sin que ESTADO lo dijera. Richi vio la Carta igual y pensó que no se iba a hacer. **ESTADO dice
     siempre qué maquetas aprobadas faltan y en qué puesto van; lo aprobado y sin empezar no se adelanta con
     otra cosa sin decirlo** (0190).

336. **Si el dato existe, no se adivina.** La 1 · 3 (14-dic) puso cada bebida del almacén en su categoría
     (Cervezas, Refrescos…), pero «Monta tus bebidas» siguió eligiendo la página del TPV por el nombre: la
     Mahou Roja, que no dice «cerveza», fue a «Bebidas». **Al añadir un dato nuevo, se busca todo lo que
     antes lo adivinaba y se le hace leerlo** (el efecto rebote, al revés); adivinar queda solo para lo que
     no lo tiene, y con su prueba (0190, apartado 8).

337. **Un porcentaje dice en qué viene.** El food cost llega del servidor **en puntos** (31,7 es un
     31,7 %), y hay dos funciones con el mismo nombre: `comoPorcentaje` del dominio multiplica por cien
     (espera una fracción) y la de Escandallos no. Carta › Bebidas › Lo que deja usaba la del dominio con
     `1 − food cost`, y una Fanta salía a «−3070 %» desde la Ampliación (25-nov) sin que ninguna prueba lo
     viera, porque la pantalla no tenía ninguna. **Una cifra calculada en pantalla sale de una función con
     su prueba, y el nombre del parámetro dice la unidad** (`foodCostEnPuntos`). Lo vio Richi el 16-dic.

338. **Una lista que se recarga no se lleva su buscador.** En Almacén › Productos, cada letra escrita pedía la
     lista otra vez, y mientras llegaba la pantalla entera se cambiaba por «Cargando»: la casilla de buscar se
     iba con ella y volvía sin el cursor, así que había que pulsarla otra vez para cada letra. Las pruebas no lo
     veían porque escribían de golpe (`fill`). **Una consulta que cambia con lo que se escribe guarda lo de
     antes mientras llega lo nuevo** (`placeholderData: keepPreviousData`), y su prueba teclea letra a letra.
     Lo vio Richi el 16-dic.

339. **Antes de la PR se pasa lo mismo que pasa GitHub.** M29 · 2 (17-dic) llegó a la PR con tipos, lint,
     Prettier, textos, vitest y las e2e en verde, y `Calidad` falló en `pnpm dependencias`, que no estaba en
     la lista de `CLAUDE.md`: `escandallos.ts` y `agotados.ts` leían de `la-carta-en-uber.ts`, que lee de
     `mi-carta.ts`, que los lee a ellos (un círculo de importaciones). **Lo que solo se lee desde varios
     sitios va en un fichero aparte que no importa a nadie de arriba** (`la-carta-en-uber-guardada.ts`), y
     **`pnpm dependencias` va en la lista de antes de la PR**. En este ordenador las carpetas `dist-rama`
     lo llenan de ciclos que no son: se dejan fuera con
     `--exclude '(\.prueba\.tsx?$|(^|/)dist/|dist-rama)'`.

340. **Un dato que se ve en dos sitios se cuenta con la misma función.** El precio de Uber de un plato se
     escribe en su ficha y en la columna «En Uber» de Carta online: es el mismo dato, pero cada pantalla
     hacía su cuenta. La ficha decía «Igual que sala» aunque la regla de Carta online lo subiera, y «te
     quedan» salía 13,20 € en una y 13,30 € en la otra (una quitaba el envase y la otra no). Y la 0190 decía
     que una foto pequeña avisa, pero solo avisaba la que faltaba: las croquetas (480 × 269) no salían en
     Uber. **Al poner un dato nuevo a la vista, se busca dónde más se enseña y se usa la misma función del
     dominio en todas** (`precioEnLaPlataforma`, `loQueTeQueda`); y **lo que dice la decisión se busca en la
     pantalla, punto por punto**, antes de dar la entrega por hecha. Lo vio Richi el 17-dic.

341. **Un toque apuntado fuera de un comando no sale nunca.** Los toques al segundo se apuntan por petición y
     los da el despachador al acabar un comando (`darLosToques`). Los avisos de Uber Eats y de Glovo, el reloj y
     los avisos de Stripe, Verifacti y Tapaya entran por otras puertas que no los daban: el pedido nuevo de Uber
     apuntaba su toque y la caja no se enteraba hasta su repaso de cada minuto (o al entrar en Para llevar),
     con 90 segundos para aceptar. Las pruebas no lo veían porque leían el tablero preguntando, no esperando el
     toque. Y el «listo» de la cocina se dejaba para el reloj, casi un minuto tarde. **Cada puerta de fuera da
     sus toques al terminar** (`conLosToques`), **lo que hay que decirle a una plataforma sale nada más guardar**
     (`por-decir-a-las-plataformas.ts`), y **la prueba de algo que debe verse al momento mira el toque**, no
     solo lo guardado. Lo vio Richi el 18-dic con un pedido de la tienda de prueba.

342. **Una copia se queda vieja, y un aviso que hay que acordarse de dar no se da.** Richi cambió «Specials» por
     «Hamburguesa» en la Carta y el TPV seguía igual, también al recargar: la página del TPV guardaba su copia
     del nombre (ya había pasado con el color y el icono, 0114). Y ninguno de los más de cincuenta comandos que
     tocan la carta avisaba al TPV. **Lo que se enseña en dos sitios se lee del mismo, o la base lo mantiene
     igual con un disparador**; y **el aviso sale de lo que se escribe, en un solo sitio** (el despachador, con las
     tablas de `la-carta-avisa.ts`), no de que cada comando se acuerde: una prueba falla si la pantalla empieza a
     leer una tabla que no avisa. Al mirar el precio salió algo peor: **lo vendido sin internet se volvía a
     calcular al subir con la carta de hoy**, y si el precio había cambiado o el plato ya no estaba, el cobro no
     subía nunca. **Lo que ya pasó se sube como pasó**: con su precio y su nombre, sin volver a preguntar si hoy
     se podría. Lo vio Richi el 18-dic.

343. **Lo que se suma por plato se suma por el plato, no por cómo llegó.** En «Lo que más sale» el chuletón salía
     dos veces: la venta de Uber se guardaba solo con el nombre, y el Panel juntaba por «el plato, o si no, el
     nombre». No se duplicaba ninguna venta, pero estaban partidas en dos filas, una con 0 €. El «si no» de una
     agrupación **no puede ser otra clave: es lo mismo sin reconocer**. Quién es cada cosa se decide en un solo
     sitio (`que-plato-es.ts`) y todos lo leen. Y **una entrada nueva de ventas se prueba junto a la de siempre**:
     cada una por su lado, las dos pruebas estaban en verde. Lo vio Richi el 19-dic.

344. **Primero se guarda quién es, y después se manda.** La venta rápida se quedó cargando: la petición no tenía
     tope, y el número de la cuenta se guardaba al contestar. Al recargar se mandó todo otra vez con otro número,
     y Estook dijo, con razón, que esos platos ya eran de otra cuenta. La clave de un comando solo protege si
     **la segunda vez es la misma que la primera**, también después de recargar. Así que: el número se apunta en el
     aparato antes de mandar; toda petición tiene un final; y «ya estaba hecho» **no es un error: es por dónde se
     sigue**. Lo vio Richi el 19-dic. Y al poner el final apareció otra cosa: **cortar no es saber que no se hizo**.
     Si lo que se corta es un cobro, antes de seguir sin internet se pregunta otra vez con la misma clave; si no,
     la caja que firma sus tickets haría dos. En la misma entrega, el aviso del móvil cogió para su local un nombre
     de la dirección (`?en=`) que Carta online ya usaba: **un nombre nuevo en la dirección se busca antes en toda la
     app**. Lo paró la prueba de pantalla de Uber, que parecía no tener nada que ver.

345. **La respuesta de lo primero no puede borrar lo segundo.** En Carta online cada cambio guarda todos los ajustes
     y la pantalla pintaba lo que contestaba el servidor. Al poner el envío y, acto seguido, el mínimo, la respuesta
     del guardado anterior quitaba el envío de la pantalla, y el siguiente guardado mandaba «envío: nada». Se perdía
     sin ningún error. **Lo que se guarda al tocarlo se manda de uno en uno, sumado a lo último que se quiere, y solo
     se pinta la respuesta del último** (`guardarEnOrden.ts`); o se bloquea mientras guarda, como los Ajustes del TPV.
     Salió el 19-dic en GitHub, una vez de muchas. **Un rojo que no tiene que ver con tu rama se mira igual**: aquí,
     el primero era de la prueba y este era de la app.

346. **Lo que falla fuera y solo se apunta en el registro no lo sabe nadie.** Del 14 al 19-dic no salió ni un correo de
     Estook: Resend dejó de dar por verificado el dominio, y la pantalla decía «todavía no está disponible». Se vio
     por casualidad, al ir a apoyar una entrega entera en el correo. Un servicio de fuera que no se arregla solo
     **tiene que avisar, y por un camino que no sea el que ha fallado**: el correo avisa por el móvil (0200). Y antes de
     construir sobre un servicio, se mira que hoy funciona.

347. **Una cámara da lo que se le pide, y si no se le pide nada, da lo mínimo.** El lector abría la cámara sin decir con qué
     calidad. Android usa su propio lector y se salvaba; Safari daba 640 × 480, y a 15 cm cada raya de un código no
     llegaba a un píxel. «A veces no lee» era «casi nunca puede». Se vio **simulando la distancia**, no cambiando
     cosas a ver si iba. Y `applyConstraints` no suma: pedir solo la luz quita la calidad y el zoom. La prueba, con
     una cámara de mentira que da poco si no se le pide más.

348. **Una prueba no puede depender de algo que pasa al azar, ni la app esperar a algo que puede no llegar.** La foto de la
     entrada llevaba debajo unas brasas que salen al azar: cada vuelta era otra, y GitHub la subía una y otra vez. Se
     hace **sin movimiento**, como la pinta Estook cuando el aparato lo pide. Y el lector esperaba a que el vídeo
     dijera que había arrancado: el motor de Safari de Linux no lo dice nunca, y se quedaba en «Abriendo la cámara…».
     Ahora no espera: mira si hay imagen. La cámara de mentira de la prueba tampoco avisa, para que no vuelva.

349. **A una IA se le pide que copie, no que calcule ni que decida.** Leyendo un albarán se le pedía el producto, los formatos y
     los importes ya convertidos, y al no saber cuántos eran la app ponía un 1: un dato inventado que entraba en el
     almacén con la misma cara que uno leído. Ahora copia lo que ve y las cuentas las hace Estook; **lo que no cuadra
     se pregunta**. Y se mide: 565 líneas, ninguna mal sin avisar. Dos cosas que solo se vieron al medir: en un papel
     torcido bajaba las cifras una fila (lo caza la suma), y la foto más grande no acertaba más.

350. **Un verde heredado tiene que mirar de quién lo hereda.** Al subir solas las fotos nuevas, la integración continua se
     saltaba «Calidad» dando por hecho que el commit de debajo la había pasado. En la #306 había fallado (dos líneas de
     ESTADO demasiado largas): el commit de las fotos la puso en verde, y el fallo se vio ya en `main`. Ahora lo
     pregunta, y si no estaba en verde se prueba entera. Y lo de siempre: **las pruebas se pasan después del último
     cambio, también si es un documento**.

351. **Lo que se finge en una prueba tiene que moverse como lo de verdad.** La cámara de mentira del lector estaba quieta del
     todo, y así uno de cada cinco códigos no se lee nunca: la prueba pasaba o fallaba según el número que saliera al
     azar, y repetirla no arreglaba nada. Medido con 300 códigos: moviéndose menos de un píxel, como en una mano, se
     leen todos. **Un rojo que va y viene no se repite hasta que salga verde: se busca qué cambia de una vez a otra.**

352. **Una prueba que falla de vez en cuando puede estar contando algo que le pasa a la gente.** En Ajustes → Avisos, la prueba
     tocaba «Notificaciones» y a veces no se abría. No era Safari: al cargar, lo de arriba llegaba en dos veces y la
     empujaba 400 píxeles, así que el toque caía en otra cosa, como a quien la abre con prisa. Ahora lo de debajo sale
     cuando lo de arriba ya tiene su alto. Y cada prueba **pone al empezar lo que necesita**: ésta lo reponía al acabar,
     y si se cortaba, el segundo intento fallaba siempre.

353. **Darle más tiempo a una prueba no es averiguar por qué falla.** La que borra un canal del chat fallaba con el ordenador
     cargado; se dio por lentitud, se le puso el triple de tiempo y volvió a fallar. La foto de la pantalla lo decía: al
     borrar, la app refrescaba la conversación que ya no estaba y enseñaba «Esta conversación no está» hasta acabar.
     **Primero se sale, después se refresca.** Antes de alargar un tiempo se mira qué había en la pantalla.

354. **Un permiso que no existe no da error: dice que no a todos, callado.** La 0176 nació con `app.inventario`, que se quitó en la 0048, y
     la política no dejaba subir la foto a nadie. Ahora una prueba lee todas las políticas y comprueba que cada permiso que nombran está en
     el catálogo (`permisos.prueba.ts`).
355. **Una herramienta que comprueba también puede mentir en rojo.** `comprobar-api` daba por mala una API que estaba bien cuando la entrada
     estaba parada por intentos o con un correo inventado. Lo que comprueba se prueba igual que lo comprobado.
356. **«Hoy» es el día del local, no el del reloj.** La prueba de registrar a mano usaba la fecha del ordenador; pasada la medianoche el bar
     sigue en la jornada de ayer y fallaba a esas horas. Las fechas de una prueba salen de la jornada del local.
357. **Que la página no se salga de lado no quiere decir que todo quepa.** En un iPhone de 320 px, el texto de un botón cabía porque su icono
     se encogía hasta desaparecer, y la unidad «malla (2 kg)» se cortaba en «malla (2 …». La medida de la página no lo veía. Ahora se mide
     también lo de dentro de cada botón, los textos recortados y los iconos aplastados; y ningún icono de un botón se encoge. **Y arreglar uno mueve a los demás**: con el icono fijo, «Registrar compra» se quedó pegado al borde en la cabecera de Compras; se mide ahí también, de 320 a 430.
358. **Un rojo que cambia de prueba en cada pasada no es de esas pruebas: es de lo que comparten.** El 21-dic cayeron «Incidencias» y
     «el enlace de un vendedor», que solas pasaban. La API de pruebas tiene una sola conexión y atiende de una en una; cada vez que una
     prueba abría otra pantalla, el navegador soltaba el lote del Panel y la API lo seguía contestando para nadie, con lo nuevo detrás.
     Ahora lo que nadie espera se quita de la cola, y van cuatro navegadores y no seis, que hacían lo mismo esperando el doble ([0011](decisiones/0011-la-api-en-las-pruebas.md)). **Se encontró frenando la API a
     propósito**: con un freno, lo que falla de vez en cuando falla siempre, y se ve si el arreglo arregla.
359. **El día en que algo se apunta no es el día en que pasó.** El precio de una compra se guardaba desde el día en que se registraba. Con las compras al día daba
     igual; al poner al día una semana entera el domingo, la primera que se apuntaba parecía «de hoy» y las siguientes, viejas: quedaba el precio del lunes y no
     el del viernes. Las pruebas de atrasos registraban un solo papel. **Lo que llega con retraso se prueba con varios y en desorden.**
360. **Una ventana hecha a mano no gana a una hoja del navegador.** El PIN del encargado se pintaba con un número de capa muy alto, pero la hoja del plato la abre el
     navegador en su propia capa, por encima de todas: el PIN quedaba detrás y no se podía tocar, y con el teclado del ordenador sí iba, así que nadie lo vio. Ahora
     se abre igual que las hojas. **Lo que se abre encima de otra ventana se prueba tocándolo**, y no solo mirando que exista.
361. **Una regla de seguridad también es una consulta, y se paga cada vez.** «Tickets y facturas» tardaba medio segundo con cuatro tickets y no acababa con un año: la
     regla de lo que cuelga de un documento decía «que esté en la lista de los documentos», y esa lista eran todos los de todas las empresas, preguntando el
     permiso uno a uno. La consulta estaba bien escrita, y por eso no se veía. **Una regla busca por su índice (`exists` con el id) y pregunta el permiso una vez**; lo
     vigila `que-un-ano-no-pese.prueba.ts`.
362. **Con pocos datos todo va bien: se mide con un año.** Las pruebas tienen decenas de líneas y un local tiene 232.000 al año. «Lo que hay» leía el libro entero
     para quedarse con la última línea de cada producto, y lo hacían Hoy, el Panel y todo el Almacén. **Antes de dar por buena una lectura de algo que crece cada día,
     se prueba con un año de datos**, y se mira qué crece con lo guardado y no con lo pedido.
363. **Un botón que cambia algo de otra persona necesita también su vuelta atrás.** Las vacaciones aprobadas no las podía cambiar nadie, y una propuesta sin contestar se quedaba
     ahí para siempre: se había pensado en quien pide y en quien contesta, y no en quien no contesta. **De cada estado se mira quién puede sacarlo de ahí**, también si la
     otra parte no hace nada; lo recorre entero `equipo-al-completo.spec.ts`.
364. **Una función de permisos en `language sql` se prepara desde cero cada vez que se la llama**, si es `security definer`. Las reglas de cada fila las llaman en cada consulta, y casi
     la mitad del trabajo de la base era ese. **Las que usan las reglas van en `plpgsql`**, que recuerda cómo se hacen (0205); lo vigila `que-un-ano-no-pese.prueba.ts`.
365. **Una función con fechas puede ir bien cinco veces y a la sexta tardar diez segundos.** Postgres prueba cinco veces con los datos de verdad y después puede quedarse con un camino para
     «cualquier fecha», que lee el año entero. **Lo que se busca entre dos fechas lleva `plan_cache_mode = force_custom_plan`**, y se prueba al menos diez veces en la misma conexión.
366. **Con la seguridad por filas, la base no usa un índice si lo que busca sale de dentro de un texto** (`o.id = (referencia ->> 'anula')::bigint`): lee la tabla de todos los restaurantes. Con uno
     solo no se nota; con doce, Movimientos tardaba tres segundos. **El número se saca antes** (`lateral … offset 0`), o se añade el local o el producto. Y **se mide con varios restaurantes
     en la misma base**, no solo con uno de un año.
367. **Una tabla que acaba de crecer, la base aún no la ha contado, y cree que tiene una fila.** Al añadir «y el producto es de este local» a una consulta que ya decía el del apunte, miraba cada apunte contra cada
     producto y tardaba minutos, solo con un local recién llenado: con un año contado iba perfecta. **El local se pone una vez**, y una consulta nueva se prueba también sin contar (`que-un-ano-no-pese.prueba.ts`).
368. **Que la API conteste antes no es que la pantalla vaya fluida.** La 0205 midió los toques en un navegador pequeño y dio la velocidad por buena; en la pantalla de Richi, el ratón llegaba tarde. El freno era
     el desenfoque del cristal, calculado en cada imagen mientras latían los pulsos. **La fluidez se mide aparte**: en imágenes por segundo, a pantalla grande, con las mesas abiertas y también sin tarjeta gráfica.
     Lo que late cambia solo `transform` y `opacity` (`estilos.prueba.ts`).
369. **Un tope que se lee, se compara y se apunta no cuenta bien si llegan varios a la vez.** Las pruebas de siempre lo daban por bueno porque su base atiende de uno en uno. **Lo que cuenta o se gasta coge su
     candado antes de leer** (`los-intentos.ts`), y se prueba con muchos a la vez contra un PostgreSQL de verdad (`pnpm bd:intentos`, en «Migraciones reversibles»).
370. **Una regla de quién puede sobre quién se busca en todas las puertas que acaban en lo mismo.** Dar un PIN y una contraseña miraban quién manda más; invitar, traer un fichero y poner un correo, no. **Al
     poner una regla se busca la función que hace el efecto** (`ponerPinNuevo`, quien escribe `persona.correo`) y se miran todos los que la llaman (0209).
371. **Lo que escribe el aparato no demuestra quién fue ni desde dónde.** Un nombre, una hora o una dirección que llegan en la petición los pone quien llama. **Lo que da permiso va con algo que solo tenga esa
     persona** (su PIN cifrado, su turno), y un tope cuenta también por lo que no se puede inventar: el destino o el local (0210).
372. **Decir que se es algo no da derecho a serlo.** Una caja recibía los PIN del equipo por decir en su latido que era la de centro. **Lo que da acceso a un secreto lo concede una persona con permiso**, queda escrito
     quién fue, y lo mira la base (0211).
373. **Sumar días no es sumar horas.** La prueba de las vacaciones ponía «dentro de 96 días» con 96 veces 24 horas: entre las 23:00 y las 24:00, el cambio de hora de marzo le daba un día de más, y GitHub
     salía en rojo solo a esa hora (23-dic). **Una fecha se cuenta desde el mediodía de su día**, y en las pruebas de pantalla, con `elDia` (`pruebas/e2e/el-dia.ts`), en un solo sitio.
374. **Una cifra que sale en varias pantallas se comprueba en todas a la vez, y con el caso raro.** Cada una tenía su prueba y todas pasaban; juntas, con un descuento o una devolución, decían cosas
     distintas. **Una prueba compara todas con la cuenta a mano** (`las-cifras-cuadran.prueba.ts`), y una pantalla nueva con dinero entra en ella (0212).
375. **La fecha de un documento no es la jornada.** El ticket de la una lleva la fecha de hoy y es del servicio de ayer. **Al cruzar tickets con ventas, los dos por jornada** (0212).
376. **Una copia que no se ha comprobado no es una copia.** Al poner un momento el código de antes para ver fallar una prueba, la copia no se había hecho (`tar` no entiende `C:`) y la orden siguió: hubo que
     rehacerlo paso a paso (24-dic). **Antes de quitar nada, se guarda en su rama con un commit**, y toda orden que sustituye ficheros se para al primer fallo.
377. **Una fecha de vigencia no sirve si la cuenta no la mira.** El sueldo guardaba desde cuándo valía, y las horas se pagaban todas con el de hoy. **Lo que tiene «desde cuándo» se busca por el día de lo
     que se paga**, y la prueba cambia el valor a mitad (0213).
378. **Lo devuelto resta solo de donde sumó.** Una factura a mano no entra en lo vendido en la sala, y al devolverla restaba de esa cifra. **Al restar algo se mira primero si estaba sumado**, con una prueba
     de cada origen (0213).
379. **Se avisa después de guardar lo que se avisa.** El toque a la caja salía antes de dejar el ticket en su cola: la caja miraba, no había nada, y el papel esperaba al minuto siguiente con el cliente de pie.
     Todas las pruebas pasaban, porque miraban que el papel estuviera, no que alguien lo supiera. **Una prueba de algo que tiene que salir ya mira también el aviso** (0214).
380. **Una prueba filtrada puede fallar por otra cosa.** Al comprobar que las nuevas fallaban con el código de antes, con `-t` se saltaba la que abría la caja: salían en rojo, pero por eso. **Se pasa el fichero
     entero y se lee por qué falla**, no solo que falla (0214).
381. **Leer y después escribir no aguanta a dos personas a la vez.** Mandar leía lo que faltaba y luego lo marcaba: con dos camareros en el mismo instante, los dos lo leían y salía dos veces en papel. Las pruebas de
     siempre no podían verlo, porque su base atiende de uno en uno. **Lo que se hace a la vez en una mesa la toma antes de mirarla**, y se prueba en GitHub con dos aparatos de verdad (`pnpm bd:envios`, 0215).
382. **Lo que va por detrás lo tienen que esperar los demás, no quien toca.** Quitar una espera es fácil; lo difícil es que nadie adelante a lo que va de camino: cobrar, liberar, cerrar el turno, entrar otro. **Al pasar
     algo a segundo plano se busca todo lo que contaba con que ya hubiera acabado** (0215).
383. **Contar intentos no es contar tiempo.** «Cinco intentos» parecían cinco minutos, y con prisa eran segundos: cada comanda nueva volvía a probar con todas. **Lo que no se puede perder se deja por la hora, no por las
     veces**, y si un aviso promete que saldrá solo, una prueba lo comprueba (0216).
384. **Al recortar un texto, lo importante va fuera del recorte.** La alergia iba al final de la nota, y con muchos extras era lo primero que se perdía. **Primero se aparta lo que no puede faltar, y se corta lo demás**, con
     «…» para que se vea (0216).
385. **Un servicio al azar encuentra lo que nadie prueba.** Juntar una mesa con un pase fuera no estaba en ninguna lista. **Hacer cosas al azar y después repasar las cuentas** (cada plato una vez en papel, nada cobrado dos
     veces) da con lo que falta entre dos pantallas que por separado van bien (0216).
386. **«No hay datos» puede ser «ha fallado».** Doce pantallas se quedaban cargando y una decía «La carta está vacía», y no lo estaba. **Una pantalla sin datos mira si hubo un fallo antes de decir nada** (0216).
387. **Un tope puesto en dos sitios se cambia en los dos.** La función dejaba probar una comanda mil veces y la tabla solo admitía veinte: al intento 21 fallaba la cola entera, y con ella los tickets. La prueba daba
     nueve vueltas y pasaba. **Al subir un límite se busca quién más lo comprueba**, y la prueba llega más allá del de antes (0218).
388. **Lo que una impresora no sabe hacer se dice de otra manera, no se calla.** Tachar pide dibujar, y dibujar puede fallar. **El papel lleva siempre lo que se lee en cualquiera** y, aparte, cómo se dibuja: así lo
     imprime también una caja sin actualizar (0218).
389. **Que los datos vuelvan no es que se pueda volver a abrir.** La copia se restauraba cada lunes, se contaba y salía en verde; pero iba sin los permisos y la API no habría leído nada. **Un ensayo acaba usando lo recuperado como lo
     usa la app**, no contando filas (0219).
390. **Una dirección que dice «en pie» tiene que mirar lo que hace falta para trabajar.** `/salud` contestaba bien con la base caída. **Lo que se vigila falla cuando falla lo de detrás** (0219).
391. **Toda espera a alguien de fuera lleva su límite.** Tres servicios lo tenían y otros tres no, y nadie lo veía porque siempre contestaban. Una prueba lee el servidor entero y se para en la petición que no lo lleva (0219).
392. **Lo que se guarda para que conste tiene que salir en el papel.** Quién apuntó un fichaje y por qué estaba en la base y en la pantalla, y no en el registro para la Inspección, que es donde importa. **Al guardar un «quién» y un
     «por qué», se mira cada sitio que enseña ese dato** (0219).
393. **Una prueba que adelanta el reloj cruza la medianoche del negocio.** El servicio al azar dura tres horas y, pasada la una, se salía de la jornada del local. **La prueba pone la hora de corte, no la hereda de cuando se pasa** (la 373, otra vez).
394. **Una prueba que mide una pantalla mide lo que se ve, no la caja que lo envuelve.** La lista de billetes cabía en su columna, y los botones de dentro se salían y se metían debajo del recuadro: la primera medida salía en verde con el fallo puesto. **Se miden los botones y los textos, y se ve fallar con el arreglo quitado** (0220).
395. **El reparto de una pantalla mira el sitio que tiene, no el ancho del monitor.** La misma pantalla vive en una página entera y dentro de una ventana: con `lg:` se rompía en la ventana. **Lo que puede ir dentro de otra cosa, con `@container`** (0220; la misma razón que al contar el cajón, el 23-dic).
396. **Cifrado no es comprobado.** La conexión con la base iba cifrada, y aun así valía el certificado de cualquiera: `require` cifra y no mira con quién habla. **Una conexión que lleva una contraseña comprueba el certificado, y se prueba con un impostor delante** (0221).
397. **El formato se mira en todo el repositorio, no en los ficheros que uno recuerda.** GitHub paró una entrega por una línea sin formato en un fichero que no estaba en la lista hecha a mano. **La lista la da `git diff --name-only main`** (0221).
398. **Subir una librería cambia cosas que los tipos no ven.** React Router 7 compilaba y navegaba, pero al pulsar un sitio dejaba la pantalla vieja puesta, y con ella su ventana abierta. Lo cazó una prueba de pantalla que volvía atrás. **Una versión mayor se da por buena con todas las pruebas de pantalla, no con los tipos** (0221).
399. **Al pasar de prueba a real, lo de prueba sigue en la base.** Se guardaba con qué clave pagó cada cuenta y nadie lo miraba al decidir si estaba al día: el día del cambio, una tarjeta de prueba habría valido para siempre. **Antes de cambiar una clave, se prueba con los datos que dejó la otra, y también la vuelta atrás** (0222).
400. **«En la siguiente factura» no dice cuándo.** Al mes llega en días; al año, en un año. Pasar de mes a año dejaba doce meses sin cobrar, con todas las pruebas en verde. **Lo que se cobra más tarde se prueba con el periodo más largo, no con el corto** (0223).
401. **Un servicio de mentira tiene que imitar también el calendario.** El Stripe de mentira daba por bueno el cambio a anual sin mover la fecha de renovación ni cobrar, y por eso ninguna prueba lo vio. Lo vio el de verdad. **Antes de fiarse de una imitación, se pasa la misma prueba contra el servicio real** (0223).
402. **Lo que falla a veces falla siempre por lo mismo.** «Calidad» salía en rojo una vez de cada tantas, y volver a lanzarla lo tapaba. Con la semilla que fallaba se sacó una prueba de tres pasos que fallaba siempre. **Un rojo que se va solo se persigue hasta hacerlo fijo** (0223).
403. **Lo que se enseña y lo que se hace salen del mismo sitio.** Si la pantalla calcula el importe por su lado, un día dirá una cifra y se cobrará otra. **La vista previa y el cobro usan la misma función y el mismo momento** (0223).
404. **Una comprobación que se corta no es una que falla.** GitHub salió en rojo en el repaso de estilo sin decir ningún fichero: se había quedado sin memoria, porque el código ha crecido. **Un rojo sin nombre se lee hasta el final**, y el tope se pone holgado para lo que hay, sin quitar nada de lo que mira (0223).
405. **Una consulta que contesta bien puede estar leyendo lo de todos.** «Lo vendido» del Almacén daba la cifra exacta y recorría lo vendido por todos los restaurantes; con doce ya tardaba nueve segundos. **Se cuentan las filas que lee, no solo se mira lo que contesta**, y con miles de restaurantes, aunque sean pequeños (0225).
406. **La base de las pruebas no elige como la de verdad.** PGlite trae prohibidas las lecturas enteras, y con eso escoge mal entre dos índices. **Quien mire planes en una prueba, que ponga `enable_seqscan = on`** (0225).
407. **El sistema no lee quién trabaja dónde.** El reloj guardaba las cifras preguntando por las membresías, no veía ninguna y no hacía nada, sin fallar. **Lo que hace el reloj a nombre de alguien se pregunta con `quien_recibe`, y se prueba que ha hecho algo** (0225).
408. **Un dato de mentira con otra forma mide otra cosa.** El año de ventas de laboratorio apuntaba el almacén de una manera que la app no usa, y la consulta más lenta parecía otra. **Antes de medir, se compara una fila de mentira con una hecha por la app** (0225).
409. **Lo que se compara con un aparato de fuera cuenta como ese aparato.** El datáfono resta lo devuelto el día que se devuelve, aunque se cobrara ayer; restarlo del día en que se cobró habría vuelto a descuadrar. **Antes de hacer la cuenta se mira cómo la hace el otro** (0226).
410. **Lo que se pinta por adelantado no se guarda como si fuera lo de verdad.** El Panel se dibuja antes de saber lo guardado, y añadir algo en ese rato guardaba solo eso. **Lo que se toca antes de tiempo espera, y se hace encima de lo que había** (0226).
411. **Lo que promete una pantalla lo decide quien luego lo niega.** Al dar un PIN, la app miraba el puesto que se estaba dando y decía «con esto entra en Estook»; el servidor miraba todos los suyos y decía que no. **La
     regla se escribe una vez, en el dominio, y la pantalla cuenta lo que esa regla va a hacer** (0228).
412. **Lo que llega tarde tiene su sitio guardado desde el principio.** Una ventana que crece cuando llega un dato mueve el botón justo bajo el dedo, y el toque se pierde sin dejar rastro. **Se ve con una prueba que hace llegar
     el dato entre bajar el dedo y levantarlo**, no repitiéndola cien veces (0228).
413. **Preguntar el permiso fila a fila no se nota con un local.** Con veinte, la base preguntaba «¿puedes ver este fichaje?» cincuenta mil veces, y tardaba tres segundos. **El permiso se pregunta una vez por restaurante, y se mide con el grupo más grande que se vaya a vender** (0230).
414. **Las pantallas que miran un importe se prueban con importes conocidos.** Con los datos de ejemplo, cada foto salía distinta y no se podía poner al lado de su maqueta. Contestando a la app con los restaurantes de la maqueta, lo que no era igual saltó a la vista: el gris, el orden y un aviso estrujado en el móvil (0230).
415. **Una lista de planes escrita a mano se queda corta sin avisar.** El plan nuevo estaba en el precio, en la base y en la pantalla, y faltaba en la frase que lee el nombre que manda Stripe: se habría cobrado y no se habría abierto. **Los planes salen siempre de la lista del dominio, y la prueba de un plan nuevo empieza por el aviso de Stripe**, no por escribirlo en la base (0231).
416. **Lo que se niega por la hora se prueba también con lo que llega tarde.** La noche en que un local se cierra no se abre una mesa nueva, y esa puerta paraba también las que un aparato había abierto sin internet: la mesa se perdía, y detrás su cobro, con el ticket ya dado al cliente. **Una puerta nueva se mira con la cola de un aparato sin conexión delante**: lo que ya ha pasado en el local, entra (0234).
417. **Para saber que se ha llegado a una pantalla se mira algo que solo esté en ella.** Una prueba buscaba un título que también estaba en la anterior: pasaba en verde sin haber salido de allí (0238).
418. **De madrugada, «hoy» son dos días.** Hasta la hora de corte, el local sigue en el día de ayer, y el calendario no. Dos pruebas del APPCC cogían el día del calendario y solo fallaban entre las 00:00 y las 05:00. **En una prueba, el día se le pregunta al local** (0238).
419. **Una prueba que vigila calla si no se le da un dato.** La que cuenta las filas leídas daba por buenas las consultas nuevas del APPCC porque no había ni un lote ni una temperatura que leer. Con datos en veinte restaurantes salieron siete segundos de espera. **Una tabla nueva entra también en los datos de las pruebas de velocidad** (0239).
420. **Lo que solo falla un día de la semana parece culpa de lo último que se tocó.** La prueba del Centro fallaba todos los lunes, y otra, de tres a tres y cuarto de la noche; salió en rojo en una rama que no las tocaba. **Ante un rojo raro se pasa la prueba con el reloj puesto en otras horas y otros días** (0239).
421. **Lo que ya venía de camino no dice que haya vuelto la señal.** Al irse la conexión, entraba un instante después una respuesta pedida antes, y la app la tomaba por «ya hay internet»: enseñaba lo de hacía un rato sin decirlo, hasta un minuto. GitHub lo cazó dos veces seguidas y en este ordenador no salía nunca. **Un rojo que solo sale en GitHub se busca en su rastro, con las horas delante**, y la prueba hace llegar tarde esa respuesta a propósito (0239).
422. **Un tope de tiempo que se sube vuelve a quedarse corto.** «Calidad» se cortó a los 25 minutos sin que fallara nada, la segunda vez con el mismo arreglo de siempre. **Lo que crece se reparte en trozos que van a la vez**, y la comprobación obligatoria los junta con su nombre de siempre: ni se quita una prueba ni se toca la regla de `main` (0239).
423. **El mismo dato, por dos caminos, se compara en la misma prueba.** Lo vendido por una camarera se contaba en un sitio para su gerente y en otro para ella, y no salía igual: un pedido de Uber Eats se guarda a nombre de quien lo acepta, y uno de los dos lo sumaba. Cada cuenta tenía sus pruebas, en verde. **Lo que dos personas ven de lo mismo se prueba junto**, y salió al mirar las dos pantallas con datos de un mes (0241).
424. **Un tope puesto por si acaso, que no avisa, un día quita datos.** La lista de días entre dos fechas paraba en 400 para no dar vueltas sin fin. Nadie pedía tantos, hasta que un año se comparó con el anterior, que son 730: el año salía sin sus últimos meses y la pantalla no decía nada. **Un tope de seguridad se pone lejos de lo que se puede pedir**, y lo que suma muchos trozos se prueba contra la suma de todos (0242).
425. **Un permiso que falta no da error: quita filas.** La gestoría tenía su pantalla y sus ficheros, y la base no le dejaba leer los albaranes ni los fichajes: su trimestre salía sin el IVA de las compras y sin las horas, y ponía «Nada en este trimestre». La prueba miraba que se descargara, y se descargaba. **Lo que dos puestos ven igual se compara entero, uno contra otro**, y salió al entrar como gestoría con datos de un mes (0243).
426. **Lo que resta busca su sitio igual que lo que sumó.** Una venta cuenta en la jornada en que se paga la mesa, y su devolución la buscaba por la hora en que se pidió. Solo se separan de madrugada: quien pide a las dos y paga a las cuatro, con el local cambiando de día a las tres, veía 20,00 € vendidos y ni un euro devuelto. **Dos cuentas que tienen que casar sacan el día del mismo dato, y la prueba se pone a la hora en que podrían separarse.**
427. **Que dos piezas existan no quiere decir que quepan juntas.** La guía de Stripe dice que una suscripción admite diez fases, y el descuento escalonado iba a ir ahí. Pero la bajada de plan ya usaba ese mismo calendario, y solo hay uno: con su simulador en local todo pasaba, y el Stripe de prueba lo rechazó. También salió ahí que cambiar un descuento con un pago a medias anula ese pago. **Lo que toca dos cosas de un servicio de fuera a la vez se prueba contra él antes de elegir cómo hacerlo** (0247).
428. **«Todavía no lo sé» no es lo mismo que «no hay».** Para funcionar con la API de antes, la pantalla miraba si llegaban las comisiones, y mientras cargaba la lista creía que no las había: quien tocaba rápido «Nuevo vendedor» lo creaba sin que se le preguntara la comisión. En este ordenador las pruebas pasaban, por ir justo en ese hueco; GitHub lo vio en los tres navegadores. **Lo que depende de un dato espera a tenerlo, y se prueba haciéndolo llegar tarde** (0248).
429. **Una unidad que solo se sabe leyendo la función acaba mal usada.** `eurosConSimbolo` recibe céntimos y para la pantalla si no le llegan enteros. Quien hizo la hoja del pedido cancelado le pasó euros, y con 0 € no se notaba: solo se rompía con un plato que tuviera coste, que es el caso de verdad. Salió al cometer el mismo error en el reparto. **Al encontrar un fallo propio se busca el mismo en lo que ya había**, y una prueba lo mira ahora en todo el TPV (0255).
430. **Deshacer una migración también se prueba con datos dentro.** La 0213 traía un aparato nuevo, y su fichero de deshacer borraba esos aparatos. En vacío pasaba. Con un pedido entregado fallaba, porque el ticket dice desde qué aparato salió, y un ticket no se borra. Ahora los convierte en el comandero de su dueño. **Antes de borrar filas al deshacer, se mira quién las señala, y la prueba deshace después de haberlas usado** (0256).
431. **Lo de fuera se prueba también con lo de fuera.** El callejero pasaba todas sus pruebas, que usaban lo que contesta en Logroño. Preguntándole de verdad por otras ciudades, en Palma y en La Coruña no salía nada, porque solo entiende el nombre oficial, y «mayor 12» proponía primero la plaza Primero de Mayo. **Antes de dar por bueno un servicio de fuera, se le pregunta de verdad con casos distintos, y los que fallan pasan a ser pruebas** (0257).
432. **Una librería nueva se pregunta lo mismo que a la vieja, y se comparan las respuestas.** Al pasar a zod 4, los tipos y sus pruebas salían en verde, y la tablet del APPCC habría dejado de apuntar: un dato que podía faltar pasaba a ser obligatorio. Salió al mandar las 746 órdenes a las dos versiones. **Lo que valida, calcula o guarda se compara entre la de antes y la nueva, con todo lo que entra de verdad**, no solo con lo que ya se probaba (0258).
433. **Un rojo se compara con lo mismo, hecho en el mismo sitio.** Dos pruebas del reparto fallaban con las librerías nuevas y pasaban con las de antes, y parecía culpa de ellas. La diferencia era la carpeta: una tenía un `.env.local` con el Supabase de verdad, y la caja esperaba un aviso de producción que a la API de pruebas no le llega. **Antes de culpar al cambio se mira qué más es distinto**, y lo que se construye para probar no lee los ajustes de verdad (0258).
434. **Quitar un «no se puede» obliga a pensar en quién más está en la mesa.** La caja rechazaba un cobro si había un efectivo esperando, y se cambió para que lo diera por hecho. Con uno solo pagando iba perfecto. Con dos, cobrar con tarjeta al segundo borraba en silencio el dinero que el primero llevaba a la caja. Salió al auditarlo, antes de publicarlo. **Lo que pasa a resolverse solo se prueba con dos personas a la vez, y nunca quita dinero que no sea el suyo** (0260).
435. **Un tope que se llena se parte; no se vuelve a subir.** El repaso de estilo se quedó sin memoria el 26-dic y se le dieron 6 GB (la 404). Cinco días después se volvió a cortar, en un pull request que solo traía documentos: cargaba todas las aplicaciones a la vez y no soltaba ninguna. Ahora va por partes, cada una en su proceso, y la que más gasta se queda en la mitad. La última mira «todo lo demás», y una prueba vigila que nada se quede fuera.
436. **Quien cambia de identidad en la base no lee a la vez que nadie.** La tienda online leía varias cosas al mismo tiempo, y una de ellas se ponía el permiso de quien lleva la carta: las demás, a medio leer, pasaban a verse con ese permiso y la tienda salía sin las opciones de los platos. No fallaba nada, solo faltaba. **Lo que cambia quién eres va solo, antes o después de lo demás**, y una prueba busca en todo el servidor que nadie lo meta en un grupo (0265).
437. **Una prueba que se queda esperando parece un programa que se cae.** Al recargar la página del pedido, la prueba buscaba un botón que ahí no está; se cortaba por tiempo y el navegador decía «la página se ha caído». Se buscó un fallo grave que no existía. **Antes de creer una caída se reproduce suelta, sin la prueba**. Y hacerlo sirvió: en el mismo sitio salió uno de verdad, una franja clara al encoger la página mientras se deslizaba sola (0265).
438. **Una prueba que falla solo un día al año también dice algo.** El 31-dic, a las tres de la tarde, una prueba que llevaba meses en verde se puso en rojo: busca un sitio donde sea la una de la madrugada, y allí ya era 1 de enero. El consumo real miraba el día del calendario, y el almacén y las ventas, la jornada: la madrugada de cada día 1 enseñaba el mes nuevo, vacío, en vez de lo de esa noche. **«Hoy», en un local, es su jornada, y un rojo que no se repite se entiende antes de volver a pasarlo** (0265).
439. **Lo que solo pasa en un sitio, se prueba en ese sitio.** El pull request de los pedidos online salió en rojo por dos cosas que aquí no se habían pasado. El vigilante de Deno leía las importaciones con una búsqueda de texto y tomó por una de ellas la frase «Who you are buying from»; y una prueba solo hace cierto paso en el móvil, y se habían pasado las del ordenador. **Antes de subir se pasa también `pnpm grafo`, y de cada pantalla cambiada, sus pruebas en el móvil** (0265).
440. **Lo nuevo se prueba también con quien no ha tocado nada.** Los idiomas de la carta iban bien en el local de las pruebas, que ya tenía sus ajustes guardados. En uno recién creado, el servidor contestaba lo de serie sin los idiomas, y la pantalla no enseñaba los interruptores. Salió al hacerlo entero en la pantalla con un local nuevo. **Lo que lee unos ajustes se prueba con ellos guardados y sin haberlos guardado nunca** (0266).
441. **Una medida que no encuentra nada que medir da verde.** La prueba decía que nada se salía de la carta del QR en los cuatro diseños, y esa página no tiene la etiqueta que buscaba: no miraba nada. **Al medir en un sitio nuevo se comprueba primero que mide**, y se miran las fotos (0266).
442. **Una regla general de estilo no puede pesar más que la de cada cosa.** La que quita los márgenes de serie en la tienda online llevaba `:is`, que pesa más que una clase, y dejaba sin margen todos los avisos: el texto, pegado al borde. Llevaba así desde el primer día, y las pruebas solo miraban que nada se saliera. Se vio en una foto. **Lo que pone a cero va con `:where`, que no pesa, y al cambiarlo se comparan todas las pantallas antes y después** (0267).
443. **Lo que queda por hacer después de guardar tiene que poder encontrarlo otro.** Al aceptar un pedido pagado, el cobro se hacía justo después de guardarlo, y solo lo sabía esa petición. Si el servidor se cortaba en ese segundo, nadie volvía: ni cobro ni aviso. Ahora el reloj busca los que se quedaron a medias, y la prueba corta a propósito. **Con dinero de por medio, cada paso se lee de la base, no de la memoria de quien lo empezó** (0267).
444. **Lo que hace un cliente se prueba también cortándolo a mitad.** Pedir, pagar y ver cómo va estaban probados de principio a fin, siempre en la misma página y con internet. Nadie la cerraba. Quien lo hacía perdía su pedido de vista, y quien pagaba y volvía en otro navegador encontraba la tienda como si nada. Lo vio Richi con una pregunta. **En cada paso se prueba qué pasa si justo ahí se cierra, se va la red o vuelve por otro sitio** (0268).
445. **El mal que se encuentra en una prueba se busca en todas, también en las de pantalla.** La 418 ya decía que de madrugada «hoy» son dos días, y se arregló solo en el APPCC. El 1-ene, GitHub pasó las pruebas a las tres de la noche y cayeron tres de pantalla: las horas del equipo, las nóminas y las compras. Antes se habían arreglado siete del servidor por el cambio de año, sin mirar estas. Parecía otra vez cosa de las pruebas, y **dos destapaban un fallo de Estook**: la madrugada del día 1, lo comprado hoy no salía en «Todo lo comprado», que se abría en el mes anterior, y el botón «Ver las de diciembre» abría noviembre. **Una prueba que falla a una hora rara se mira entera antes de cambiarla**: lo que va por jornada, con `laJornada`; lo que lleva la fecha de un papel, con `elDia`.
446. **Un paso para una persona se comprueba igual que el código.** A Richi se le dijo «abre otro local desde Ajustes», y ese botón no existe. Al escribir los siguientes, mirándolos uno a uno, salieron cinco cosas que no se sabían: el cobro exige ser Dirección, sin facturación no hay ticket, Tapaya no repite un CIF, la caja del navegador no imprime y fuera de su horario no se pide. **Antes de darlo, se mira que la pantalla existe, que su cuenta puede y que lo de fuera lo admite; y lo que no se ha podido mirar, se dice** (regla 10 de `CLAUDE.md`).
447. **Una prueba que pregunta por «este mes» tiene que valer el día 1.** La de los veinte restaurantes esperaba una cifra del mes, y a las cinco de la mañana del 1-ene aún no había ninguna caja cerrada en enero. Estook lo decía bien, «Todavía sin datos»; la que fallaba era la prueba, y con ella la integración de `main`. Habría pasado cada día 1. Con ella cayó también la de Gestión, en la pantalla: «ayer» era de diciembre y Cuentas abre en enero. **Lo que va por semanas, meses o años se prueba también en su primer día**, y `pnpm prueba:semana` pasa ya por el día 1 con su jornada empezada (0269).
448. **Lo que imita a un servicio de fuera tiene que decir también que no.** El Tapaya de las pruebas dejaba cerrar siempre la página de pago. El de verdad no deja si ya está pagada, y Estook se quedaba esperando a poder cerrarla: el dinero de quien paga y cancela seguía retenido, con todas las pruebas en verde. Salió al leer su documentación error a error. **Al imitar un servicio se escriben sus negativas, no solo sus aciertos**, y cada una lleva su prueba (0269).
449. **Lo que vive en la dirección vuelve a salir.** En los Ajustes nuevos la hoja abierta es el ancla de la dirección (`/ajustes/cuenta#salir`), para poder enlazarla y recargar. Quien salía y volvía a entrar se encontraba otra vez la pregunta de si quería salir; y quien miraba un restaurante cerrado y volvía, caía en la sección y no en su lista de locales, porque al recordar de dónde venía se guardaba la ruta sin el ancla. En las fotos no se veía: lo cazaron dos pruebas que ya existían, al hacer el camino entero. **Lo que se abre con la dirección se cierra antes de irse, y al recordar un sitio se recuerda con su ancla** (0272).
450. **Antes de pedirle algo a alguien se mira si su cuenta puede hacerlo.** La Puesta en marcha se había probado con el local de ejemplo, que lo lleva todo. Con una cuenta de cada plan salieron tres cosas: a quien acababa de dejar Pro se le pedía poner la caja, en Pausa se pedían once pasos que la API no deja dar, y sin TPV se hablaba de tickets. Al arreglarlo casi se escribe que el teléfono sale en los pedidos a proveedores, y no sale. **Lo que se enseña según el plan se mira entrando con una cuenta de cada plan**, y lo que una frase promete se busca en el código (0272).
451. **Lo que se construye con una maqueta se compara también por dentro y con la letra cambiada.** Las pantallas de los Ajustes nuevos se habían puesto al lado de la maqueta; las hojas que se abren encima, no. En el móvil su letra salía demasiado pequeña, porque una regla de estilo posterior pisaba la buena, y los interruptores no iban en su sitio. Y un tope copiado de otra pantalla hacía que «Normal» y «Grande» se vieran iguales, justo donde se elige la letra. Lo primero se vio en una foto; lo segundo, en una prueba de siempre que en el ordenador pasaba. **Se compara cada cosa que se abre, en los dos tamaños, y las tres letras se miran distintas** (0272).
452. **Lo que se mide en la pantalla se mide también en la más estrecha y con el motor de Safari.** Los Ajustes nuevos se pasaron en el ordenador y en un móvil de 375 px, todo en verde, y GitHub salió en rojo: en un iPhone SE, de 320 px, «Siempre, menos de 23:00 a 08:00» ocupaba dos líneas, llegaba un momento después y empujaba 14 px la fila de debajo. **Antes de subir, las pruebas de lo que se ha tocado se pasan también con `CON_WEBKIT=1` y `--project=movil-safari`** (0272).
453. **Un fallo «de vez en cuando» no se da por lentitud: se repite hasta ver quién lo hace.** «Se vuelve a la pantalla del Centro desde la que se entró» llevaba días pasando al segundo intento en el Safari de GitHub, y aquí fallaba siempre. No era el navegador: tras cambiar de sitio se navegaba **un turno antes** de que React supiera dónde se estaba, y la pantalla de antes, que no conoce «Comparar», devolvía a la portada. Igual podía pasarle a quien toca el aviso de un restaurante. Ahora `cambiarDeSitio` espera ese turno. **Lo que una guarda mira tiene que estar pintado antes de navegar** (0272).
454. **Lo que un texto promete se comprueba contra el código, y una lista se comprueba entera.** La privacidad decía que la IA no recibe nombres de personas, y al leer un contrato o unas nóminas le llegaban el nombre, el DNI y el sueldo: la frase era verdad cuando se escribió, y dejó de serlo con la ficha del trabajador (0153). Y a la lista de lo que tiene que probar Richi le faltaban 26 pruebas: cada entrega apuntaba la suya abajo y nadie la ponía en el orden. **Al añadir algo que sale a una empresa de fuera, se mira qué dicen los textos legales**; y dos pruebas vigilan ya que toda empresa esté en la lista (`losProveedores.prueba.ts`) y que toda prueba pendiente esté en el orden (`las-pruebas-pendientes.prueba.ts`) (0274).
455. **Deshacer una migración también tiene que dejar trabajar.** La 0219 borra el punto de los fichajes, y su vuelta atrás volvía a pedirlo: quien tuviera el turno abierto en ese momento no habría podido fichar la salida. La prueba de ida y vuelta estaba en verde, porque la hacía con la base vacía. **Lo que se deshace se prueba con gente dentro: un turno abierto, una mesa a medias, una caja sin cerrar** (0279).
456. **Lo que hace Estook solo se prueba sin nadie dentro.** Al mudarse una empresa en «Tarjeta y facturas», Stripe avisa y Estook tenía que cambiarle el IVA. La ficha se cambiaba y el IVA no: sin una persona en la sesión, la tabla de las suscripciones no se deja leer, y «no hay fila» se entendía como «no tiene suscripción». No fallaba nada, y no se quejaba nadie (0281). **Lo que llega por un aviso o por el reloj se prueba por esa misma puerta, y «no lo veo» no es «no hay».**
457. **Lo que se deja sin poner también sale en una pantalla.** Estook daba de alta a cada local en Tapaya sin decirle qué nombre enseñar al pagar, y no fallaba nada: Tapaya ponía el de la sociedad. Lo decía su documentación, en una línea de los ajustes de su panel («Leave it blank to use the merchant's legal name»), y no en la página de pagar, que es la que se había leído. **De un servicio de fuera se lee también qué pone él cuando no se le dice nada**, y una lista de preguntas se contrasta con su documentación antes de la reunión: de 28 sobraban 14 (0282).
458. **Una prueba que falla «a veces» suele depender de la hora o de la prisa.** Cuatro daban rojo en GitHub y al repetir pasaban. Dos miraban el reloj: de madrugada, la jornada del local no es la fecha de hoy, y el día 1 cambia mientras la prueba corre. Otras dos iban más rápido que la pantalla: tocaban una hoja que todavía subía, o medían un pie que ya se había quitado. **El local de la prueba se pone en una zona donde es mediodía, el día se lee de los datos, y una hoja se toca cuando ha acabado de entrar** (`dondeSonLas`, `enSuSitio`). Y con el alta pasó lo de siempre: se había probado entera con el dueño, y nunca con quien trabaja para él (0283).
