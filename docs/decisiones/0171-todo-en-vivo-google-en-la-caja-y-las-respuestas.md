# 0171 · Todo en vivo, Google en la caja y las respuestas de la 0170

**Fecha:** 8 de diciembre de 2026
**Estado:** hecho en `todo-en-vivo-y-google-en-la-caja`, con la **migración 0157** y la **caja para
Windows 1.8.0**. Hay que migrar, desplegar la API y publicar la caja. Con la API de antes, el TPV nuevo
sigue funcionando: cuenta los minutos desde que leyó.
**Sale de:** Richi, 8-dic, después de la auditoría del rediseño en la otra cuenta: el tiempo que no se
movía, entrar con Google desde la caja para Windows y sus respuestas a las seis preguntas de la 0170.
**Cambia:** la [0170](0170-la-caja-y-la-sala-a-fondo.md) (sección 9, contestada), la
[0142](0142-la-pausa-del-8-nov.md) (la hora de corte ya no se cambia) y la
[0169](0169-los-colores-de-la-sala.md) («A revisar» ya no va antes que el retraso).

## 1 · Todo en vivo

Richi: «he tenido que dar a actualizar para que se moviera el tiempo del plato tachado… tiene que ser
en vivo, todo el rato, en el TPV y en la app»; y lo mismo con la hora del bloqueo, en Windows, en
Android y en la web.

- **Por qué no se movía:** la API calculaba los minutos al leer, y la pantalla solo volvía a leer
  cuando algo cambiaba. Una mesa sin novedades se quedaba con los minutos de la última lectura. Además,
  cada pantalla tenía su propio reloj: unas cada segundo, otras cada 5 segundos, otras cada minuto.
- **El arreglo:** un solo reloj para todo (`usarElReloj`, en `@estook/ui`). Late en cada segundo en
  punto y también al volver a la pantalla (la tablet que se despierta, la pestaña que vuelve). La API
  manda **de qué dependen los minutos** (cuándo se sentaron, cuándo salió el pase, cuándo pidieron la
  cuenta…) y **la hora a la que leyó**. El aparato los cuenta él mismo, con la misma función que la API
  (`laMesaAhora`, en el dominio), y corrige la diferencia entre su reloj y el del servidor. La pantalla
  solo se repinta cuando cambia algo que se ve.
- **Dónde:** el plano, la mesa y «Ahora»; la pantalla de cocina (el tiempo del plato tachado); el PIN
  y el bloqueo (se mira cada segundo, antes cada 5); las reservas y la lista de espera. En la app:
  Equipo hoy, tu fichaje y la pausa, cada segundo; los avisos, el chat y la cabecera, cada minuto.
- **Con una API de antes**, que no manda de qué dependen, se suman los minutos que han pasado desde
  que leyó.

## 2 · Entrar con Google desde la caja para Windows

Richi: «¿cómo van a entrar las cuentas que solo se crearon con Google, sin contraseña?… es
IMPERATIVO». La caja 1.7.0 decía que Google no se podía usar dentro del programa.

- **Cómo funciona (la norma de las apps instaladas, RFC 8252):** «Entrar con Google» abre el
  navegador del ordenador, donde la persona ya tiene su sesión de Google. Al acabar, la página de
  Estook devuelve a la caja (`estook-tpv://google`), y la caja termina de entrar. Va protegido igual que
  en la web: la clave de un solo uso se queda en la caja, y una vuelta que no es la suya no se acepta.
- **No hay que tocar la consola de Google:** la vuelta pasa por la misma página web que ya está dada de
  alta.
- **Mientras tanto, la caja dice «Sigue en el navegador: elige tu cuenta de Google»**, que al acabar
  el navegador pregunta si abre Estook TPV («Abrir»), y «Cancelar».
- **Una caja de antes de la 1.8.0** no sabe volver: lo dice («se actualiza sola: ciérrala y vuelve a
  abrirla») y explica cómo vincularla mientras con el código de 6 cifras de Ajustes › Conexiones, sin
  contraseña.
- **La caja 1.8.0** registra el enlace `estook-tpv://` al instalarse. Se actualiza sola.

## 3 · Pagar antes de comer: la A

Richi: «la A». Si piden la cuenta con un pase por marchar o con platos en cocina:

- **La mesa sigue en lo suyo** («Marchar P2» o «Cocina»), con su color, su botón principal y su rojo
  si se retrasa, y lleva la etiqueta **«Cuenta pedida»**: en la mesa del plano, en la barra y para
  llevar, en la hoja de la mesa y en «Ahora» («Marchar P2 · Cuenta pedida · P1 listo hace 3 min»).
- **«Cobrar» sigue a mano**, en la hoja de la mesa. **Pagada entera**, la etiqueta pasa a «Pagada» y el
  pase sigue avisando. **Pagada a medias**, la mesa enseña lo que falta.
- **Con comida por servir, el botón dice «Cobrar 40,00 € y mantener la mesa»**: la casilla de liberar
  no sale marcada, y liberarla después es una decisión aparte («Liberar», que pregunta).
- **Cuando todo ha salido de cocina**, la mesa pasa a «Cobro», como siempre.

## 4 · El objetivo de ventas

Richi: «era un fallo mío, es el objetivo; revisa que todo esté bien y marque lo correcto».

- **El fallo que había:** el objetivo se escribe con IVA (64.450 €, lo que marca la caja). La tarjeta
  de Ventas del Panel lo enseñaba sin IVA (58.591 €) y la de Objetivos con IVA («objetivo 64.450 €»):
  el mismo objetivo con dos cifras.
- **Ahora las dos lo dicen sin IVA**, como el resto del Panel. El color y la barra no cambian: se
  quita el mismo IVA a lo vendido y al objetivo.
- **En Ajustes › Tu local › Objetivos**, la casilla se llama «Ventas de la semana, con IVA» y dice que
  el Panel lo enseña sin IVA. La propuesta («estas cuatro semanas, de media») también va con IVA.

## 5 · La hora de corte y el cierre de varios días

Richi: «la misma para todos, a las 5:00, y el día se cierra solo. Si la caja se queda abierta varios
días, al cerrarla dice los días, su cierre automático y lo generado cada día, y pide contar».

- **Las 5:00 para todos (migración 0157).** Antes de migrar se miró producción, solo leyendo: 7
  locales a las 5:00 y 9 con otra hora, **ninguno con un solo cobro** (Pizzeriacazzo tiene 10 cierres
  de prueba, que no cambian). La API ya no la guarda (la acepta, para la app de antes), al copiar un
  local también son las 5:00, y la app solo la dice, sin casilla.
- **Al cerrar una caja de varios días, antes de contar**, sale cada día: «Sábado 5 · 12 tickets · Se
  cerró solo el domingo 6 a las 5:00 · 340,00 €»; el último, «Hoy: se cierra ahora, con esta caja».
  Salen también los días sin cobros. Debajo: «Ahora cuenta el dinero de la caja: todo el cajón, una
  vez». Lo demás, como en la 0170.
- **Las semillas de las pruebas** siguen con otras horas: prueban que el motor de la jornada vale para
  cualquiera.

## 6 · Los taburetes: un solo distintivo

Richi: «un solo distintivo en la esquina, con un símbolo reconocible: sin pedir, cobrar, cocina,
pases, cuenta, retraso, todos». En un taburete solo caben el número y el color. Ahora lleva en la
esquina **el icono de lo más importante**, el mismo que en las mesas: el retraso; la cuenta pedida; la
campana de lo que acaba de salir; el efectivo en la caja; pagada; y si no hay nada de eso, el de su
estado (sin pedir, sin mandar, bebidas, cocina, listo, marchar o cobro). Uno solo.

## 7 · Lo primero, el retraso

Richi: con 2 h 40 abierta y el segundo con 8 minutos de retraso, «lo primero que quiero leer es "P2 ·
8 min retraso"; el más importante primero, o los dos si hace falta».

- **El retraso va antes que «A revisar»**: una mesa en rojo sale en «Con retraso» aunque lleve
  abierta demasiado. Su borde de puntos sigue en el plano.
- **En «Ahora», en grande, qué y cuánto**: «P2 · 8 min de retraso», «Bebida · 9 min de retraso»,
  «Cuenta · 12 min de retraso». **Debajo, el porqué y lo demás**: «Sin marchar · abierta 2 h 40 min».

## 8 · Las impresoras: en la entrega siguiente

Richi: todas las marcas (Epson, Star, Bixolon y las demás), todas las USB, y que una impresora que
cambia de IP recupere su sitio en sala, barra o cocina; la ayuda, en sus ajustes, como «Ayuda para
conectar impresoras». La del datáfono Android espera a T8. **Va en su propia entrega**, con la caja
1.9.0, mirando la documentación de cada marca: no cabe hacerla bien a medias.

## 9 · La clave de las fotos (CLAVE_DE_LAS_FOTOS)

«Las fotos nuevas» sube a la rama las fotos de referencia que cambian (lección 265). Para subirlas
necesita una clave de despliegue del repositorio, y el secreto `CLAVE_DE_LAS_FOTOS` tiene que ser su
mitad privada entera. «error in libcrypto» quiere decir que lo guardado no es una clave que se pueda
leer: se pegó mal o incompleta. **Se arregla haciendo un par nuevo y poniendo las dos mitades**. Pide
el sí de Richi, porque es una clave de acceso al repositorio.

## 10 · Lo que decidió la IA (lo lógico no se pregunta)

1. **«Cuenta pedida» también sale en la barra y para llevar**, no solo en las mesas: es la misma
   situación.
2. **El distintivo del taburete va arriba a la izquierda**, donde las mesas llevan el triángulo del
   retraso.
3. **En el cierre de varios días salen todos los días**, también los que no cobraron nada: si no, uno
   parece perdido.
4. **La API sigue aceptando la hora de corte** sin guardarla: así la app de antes, que la manda, no
   falla al guardar la ficha.

## 11 · Cómo se ha comprobado

Todas las pruebas en verde (las del dominio, la API sobre su base y las pantallas), tipos, lint y
formato, y las e2e de escritorio del TPV y del alta, **con el TPV y la app recién compilados** (lección
305: la primera vuelta pasó contra una compilación vieja). Las 41 del TPV, dos vueltas seguidas; antes
falló una, la de la barra, porque cerraba la pantalla con el tachado aún de camino: ahora espera a que
Estook lo tenga (el TPV no tenía fallo). Las pruebas nuevas: el plano en vivo, la mesa
ahora (también «pagar antes de comer»), el distintivo, los días de la caja y el objetivo sin IVA.

**Visto en pantalla** (una cuenta nueva con una mesa y dos taburetes): la Mesa 1 en «Cocina» con
«Cuenta pedida», su hoja con la etiqueta y «Cobrar», y los taburetes con la copa (bebidas) y con el
icono del cobro (cuenta pedida). Desde entonces también salen en la leyenda y en «En marcha».

**Sin ver en pantalla:** el cierre de una caja de varios días (hace falta una caja abierta de otro día;
lo cubren los tipos y las pruebas del dominio) y la vuelta de Google a una caja instalada en un Windows
de verdad (la prueba cubre cómo se lee la vuelta, no el navegador del ordenador).
