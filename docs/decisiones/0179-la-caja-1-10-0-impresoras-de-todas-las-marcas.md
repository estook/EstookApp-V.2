# 0179 · La caja 1.10.0: impresoras de todas las marcas, el cajón con su PIN y el aviso de versión nueva

**Fecha:** 10 de diciembre de 2026
**Estado:** aprobada por Richi el 10-dic, con la maqueta tal cual (apartado 7). **Hecha** en
`la-caja-1-10-0`, en su PR (11-dic): migración 0159, la API, la caja para Windows 1.10.0 y Estook
TPV. Sus pasos: [la caja 1.10.0](../pasos/pasos-de-la-caja-1-10-0.md).
**Sale de:** Richi, 10-dic: lo que quedó para la caja en la [0171](0171-todo-en-vivo-google-en-la-caja-y-las-respuestas.md)
(apartado 8) y la [0172](0172-la-web-primero-el-aviso-de-version-y-sin-internet.md) (apartados 2 y 4).
**Lo investigado:** [impresoras y cajones, marca por marca](../impresoras-y-cajones.md).
**Maqueta:** [`docs/maquetas/la-caja-1-10-0.html`](../maquetas/la-caja-1-10-0.html), publicada en
https://claude.ai/artifact/2D9kQnASsLp2xkGTgTpWHc.

## 1 · Lo que pidió Richi (10-dic)

- «Es importantísimo que funcionemos con todas las impresoras y cajas registradoras que hay: no
  podemos permitir que paguen y que no funcione en la suya». **Todos los tipos y marcas**, también
  las incorporadas en aparatos como Sunmi o los TPV Android. **Fácil de añadir y de ponerles nombre**,
  y que **siempre se reconozcan y no se pierdan**.
- El cajón: que se abra y se cierre bien, con muchas marcas, y **saber si está abierto o cerrado** si
  se puede. **El botón del cajón con su dibujo, que desapareció**. Para meter o sacar dinero, con la
  cantidad, para que se calcule todo lo que entra y sale, **pidiendo el código** para saber quién ha
  sido. **El cajón solo se abre al cobrar o con ese botón.**
- Tener en cuenta que Estook TPV será nativo en Android y en Windows. La web no imprime, y por eso se
  pide descargar la app.

## 2 · Las impresoras: cómo se hará

**Cuatro idiomas y cuatro caminos, elegidos solos** (lo investigado, apartados 2 y 3):

- **Idiomas:** ESC/POS (en letra o, si la letra no se lee, como imagen), Star Line, Star Graphic
  (las TSP100, solo imagen) y el controlador de Windows (cualquier impresora con su controlador).
- **Caminos:** la red (cable o wifi), USB por la cola de Windows en crudo (también las que no traen
  controlador: la caja las prepara con «Genérica / solo texto», que trae Windows), el puerto serie
  (que incluye Bluetooth y los cajones USB) y OPOS (el cajón de los TPV todo en uno).
- **Para hablar con Windows**, el programa lleva **un ayudante pequeño** (`estook-ayudante.exe`,
  hecho en C# con el compilador que trae Windows, sin instalar nada): la cola de impresión, los USB
  con su número de serie, los COM y OPOS. Sin módulos nativos de Node, que se rompen con cada Electron.
- **Se reconocen siempre por su huella**: la MAC en la red (la tabla ARP de Windows); fabricante,
  modelo y número de serie en USB; la dirección en Bluetooth. **Si el router le cambia la IP**, la
  caja busca en la red la que tiene esa MAC, sigue imprimiendo y lo apunta («Barra cambió de dirección:
  la caja la reconoció»).

**Añadir una impresora o un cajón** (maqueta, «Añadir una impresora»), en cuatro pasos:

1. **Buscar**: a la vez en la red, USB y Bluetooth. Sale cada una con su marca y por dónde va. Nadie
   teclea una dirección.
2. **La prueba**: sale un papel con dos líneas iguales, la 1 en letra y la 2 como imagen. «¿Qué
   ves?»: «Se leen bien las dos», «Solo la línea 2» (todo irá como imagen) o «No ha salido nada»
   (prueba sola otro idioma, como el de Star, y vuelve a preguntar). Las marcas conocidas van en letra.
3. **Nombre y qué imprime**: el nombre con propuestas (Caja, Cocina, Barra), qué imprime, el ancho
   (por la raya de la prueba) y si tiene un cajón enchufado.
4. **El cajón**: «Ciérralo y toca Abrir», «¿Se ha abierto?». Si no, prueba la otra patilla del
   conector. Si tiene sensor, lo aprende solo.

**Ayuda para conectar**, junto a «Añadir»: por cable de red o wifi, por USB, por Bluetooth, el cajón y
«¿No sale?», en pasos cortos y sin palabras técnicas.

## 3 · El cajón

- **El botón vuelve, con su dibujo**, junto a «Caja abierta» (hoy «Abrir el cajón» está dentro de ese
  menú, en texto, y no se ve). Solo en la caja y con la caja abierta.
- **Abrir el cajón pide siempre el PIN** (también para dar cambio): para qué (cambio, meter o sacar),
  cuánto y para qué, y el PIN. **Queda a nombre de quien teclea el PIN**, no de quien estaba dentro.
  Si esa persona no puede abrirlo, lo aprueba un encargado con el suyo, como hoy.
- **Si el cajón tiene sensor**, el botón se pone en ámbar con el tiempo que lleva abierto, y **al
  minuto avisa** en la franja de arriba («El cajón lleva 1 min abierto · lo abrió Lucía»). Al cerrarlo,
  se quita solo. Sin sensor, el botón no cambia y la caja dice «Se ha mandado abrir».
- **Al cobrar, solo con efectivo o cheque** (ya era así). Con tarjeta no se abre.
- **Sin internet, igual**: se apunta en la caja y sube al volver (0157). El PIN se comprueba en la
  caja, que ya sabe los PIN sin internet (0124).

## 4 · El aviso de versión nueva (lo de la 0172, apartado 4)

- **En la caja**, cuando la versión nueva ya está descargada: un aviso en la campana, «Versión nueva de
  la caja: 1.10.0», con lo que trae y **«Actualizar ahora»**, que cierra y vuelve a abrir el programa
  en unos segundos. **Solo si no queda nada por imprimir ni por subir**; si queda, se pone sola al
  cerrar, como hoy.
- **En las pantallas** (comanderos, cocina, navegador): «Versión nueva lista · Actualizar».
- **En Android**, con T8: el mismo aviso, con el botón que lleva a Google Play.

## 5 · Android (T8)

Las incorporadas (Sunmi, iMin, PAX, Landi, Telpo y demás) y las USB y Bluetooth de un Android **solo
se pueden usar desde la app Android de verdad**, con el SDK de cada fabricante: la de hoy, instalada
desde el navegador, no puede (ni nadie desde un navegador). **La 1.10.0 deja hecha la base**: la
impresora ya sabe en la base de datos por qué camino va y qué aparato la maneja, y el papel se compone
igual para los dos. Con T8 se añaden los caminos de Android sin tocar lo demás. **T8 va donde
estaba** (apartado 7).

## 6 · Lo que decidió la IA (lo lógico no se pregunta)

1. **Una sola lista para impresoras y cajones**: un cajón USB o el de un TPV todo en uno se añade igual
   que una impresora.
2. **La dirección nunca se ve** (Anexo 6.8): «por cable de red», «por USB», «por wifi».
3. **El aviso del cajón abierto, al minuto**: lo que tarda de sobra dar un cambio.
4. **Las marcas conocidas ya van en su idioma** (Epson, Star, Bixolon y Citizen, con su tabla de
   letras), así que a la primera «se leen bien las dos». La prueba sale igual, como en la maqueta:
   confirma que el papel llega. (Corregido el 11-dic: antes decía que no se preguntaba.)
5. **La de reserva sigue como hoy**, y el cajón nunca por la de reserva (0170).
6. **El ayudante en C#** en lugar de módulos nativos: se compila con lo que trae Windows y no se rompe
   al actualizar Electron.
7. **Al construirlo (11-dic):**
   - **Un cajón por puerto serie nunca se pregunta**: muchos se abren con cualquier byte que les llegue,
     así que de él no se sabe si está abierto.
   - **Volver a buscarla, como mucho cada 2 minutos por impresora**: una apagada no frena la cola.
   - **El sensor se mira cada 3 segundos** mientras alguien ve la pantalla, y cada minuto si no hay
     sensor (por si lo enchufan). Con la cola imprimiendo no se le pregunta: vale lo último que dijo.
   - **El botón del cajón solo sale con la caja abierta hoy** y un cajón en ese aparato. Al cobrar en
     efectivo, el aviso dice quién cobró.
   - **«Actualizar ahora» solo con nada pendiente**: ni papeles por imprimir, ni cobros, ni tickets
     firmados por subir. Si queda algo, lo dice, y se pone al cerrar la caja.
   - **Con una caja de antes de la 1.10.0**, «Añadir» solo encuentra las de la red y prueba como antes;
     no prueba el cajón.
   - **Una USB sin controlador** recibe uno genérico de Windows («Generic / Text Only»), que pide
     permiso una vez, y se le habla a través de él.

## 7 · Lo que contestó Richi (10-dic)

1. **La maqueta**: «me gusta, está bien», tal cual.
2. **Con qué se prueba de verdad**: con la Epson del local del amigo. **Todo lo demás, listo para
   conectar** otras, las típicas y las chinas: lo cubren las pruebas que simulan cada idioma byte a
   byte, la prueba «¿Qué ves?» y la ayuda.
3. **T8, donde está** (después de Estook Pay · 2): «sale más rápido montarla sobre lo hecho que
   rehacerlo todo». La app de Android usará las mismas pantallas de Estook TPV (0134: Capacitor), así
   que lo que se cambie hasta entonces no hay que hacerlo dos veces; solo los caminos de las impresoras
   de Android son suyos. La 1.10.0 los deja previstos en la base de datos.

## 8 · Cómo se construye y se comprueba

- **Migración 0159**: en la impresora, el camino, el idioma, las letras, la huella, el ancho de 76 mm,
  el cajón (patilla y sensor) y la clase (impresora o cajón); y el PIN en `mover_dinero`.
- **`@estook/impresion`**: los traductores de Star Line y Star Graphic, ESC/POS como imagen y las tablas
  de letras, con pruebas byte a byte contra las especificaciones.
- **La caja para Windows 1.10.0**: el ayudante, los cuatro caminos, la huella y volver a encontrarla, el
  estado del cajón, y el aviso de versión nueva.
- **El TPV**: el botón del cajón, el PIN, Impresoras y cajón con «Añadir» y la ayuda, y «Versión nueva».
- **Las pruebas**: la caja con impresoras de mentira de cada idioma (en la red, USB y COM simulados),
  todas las del dominio, la API y las pantallas, y **la prueba con las de verdad** que diga Richi.
