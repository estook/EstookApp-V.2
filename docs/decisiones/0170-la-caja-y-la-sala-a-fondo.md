# 0170 · La caja y la sala a fondo

**Fecha:** 8 de diciembre de 2026
**Estado:** hecho en `la-caja-y-la-sala-a-fondo`, con la **migración 0156** y la **caja para Windows
1.7.0**. Hay que migrar, desplegar la API y publicar la caja. Con la API de antes, el TPV nuevo sigue
funcionando como hasta hoy.
**Sale de:** Richi, 7-dic, con la #251 (0169) fusionada: sus respuestas a las cuatro preguntas de la
0169, el cierre de caja «tal cual lo propones» y seis cosas nuevas.
**Cambia:** la [0169](0169-los-colores-de-la-sala.md) (sección 1: la cuenta ya no se enseña en la
pantalla), la [0167](0167-la-mesa-que-paga-y-se-queda.md) («Liberar la mesa» marcado de fábrica) y la
[0148](0148-el-rediseno.md) (más de seis horas abierta).

## 1 · La cuenta, en papel

Richi: la cuenta y el ticket «se enseñan en papel», no en el aparato. La pantalla de la 0169 se quita.

- **«Imprimir la cuenta» sale siempre que hay algo por cobrar** (lección 298), en la mesa, en la
  comanda y en «Cobrar».
- **Sale por la impresora del aparato** (la que se elige en Aparatos) **o, si no tiene, por la de la
  caja** (la primera que imprime «la cuenta y el ticket»). Lo decide la API.
- **Sin ninguna, no se esconde: dice dónde se añade** («Se añade en Ajustes del TPV › Impresoras y
  cajón, o se elige la de este aparato en Aparatos»). La mesa no pasa a «Cobro».
- **Con impresora, dice por cuál ha salido** («La cuenta sale por la impresora «Barra»») y la mesa
  pasa a «Cobro», como al imprimir.
- **Reimprimir un ticket** sin impresora dice lo mismo, en vez de fingir que ha salido.

## 2 · Dónde sale el papel de cada aparato

En **Ajustes del TPV › Impresoras y cajón**, al final, **«La cuenta y el ticket de cada aparato»**:
cada caja y cada comandero con su impresora («La de la caja» de fábrica). Lo ve quien vincula aparatos,
y solo si hay impresoras. Es lo mismo que se elige en Aparatos, a mano en el sitio donde se miran las
impresoras.

**La impresora de dentro del datáfono Android (Estook Pay)** se detectará y saldrá por ella siempre:
va con **T8, la app de Android**, porque solo esa app habla con la impresora del aparato.

## 3 · La caja para Windows 1.7.0, para el local del amigo

Antes de probar en su restaurante, con impresoras y cajones de otras marcas:

- **Busca en redes más grandes**: con la máscara 255.255.252.0 se prueba la red entera, hasta 1.024
  direcciones, primero las de su lado. **Si nadie contesta, otra pasada, más despacio** (1,5 s por
  dirección: una impresora por wifi tarda).
- **El cajón se abre aunque la impresora no tenga papel** (no gasta papel), **nunca por la impresora de
  reserva** (abriría otro cajón, o ninguno) y **nunca tarde**: la orden que lleva más de 20 segundos sin
  salir caduca en la base (`la_cola_de_la_caja`, copiada entera de la 0093).
- **El cajón, por los dos pines** (el 2 y el 5): casi todos se abren por el 2, algunos por el 5; con un
  solo cajón enchufado, el otro no hace nada.
- Los pasos, al día: [`pasos-en-el-local-del-amigo.md`](../pasos/pasos-en-el-local-del-amigo.md).

## 4 · El cierre de caja, día a día (aprobado tal cual)

- **Cada día va por separado, con la hora de corte del local.** Una caja que se olvidó cerrar el sábado
  y sigue cobrando el domingo, al cerrarla, reparte lo cobrado en sus días (`dia_de_la_caja`) y **cada
  día tiene su cierre** en Estook › Cierres de caja.
- **El cajón se cuenta una vez**, todo junto, y la diferencia va al día en que se abrió.
- **Nunca se cierra sola.** Al entrar en el TPV: «La caja del sábado 5 sigue abierta desde las 18:02»,
  con **Cerrarla ahora** y **Ahora no** (a esa persona no le vuelve a salir mientras el TPV siga abierto). La tarjeta de
  la caja en la entrada dice «De otro día». El botón de la caja dice «Cerrar la del sábado».
- **La campana** avisa al gerente, una vez por caja y al móvil (`caja.otro_dia`).
- **Cierres de caja** marca el día con «● De otro día» mientras sigue abierta, y cada día cerrado así
  dice «caja de varios días», lo suyo y dónde está el recuento.
- **Lo de antes no se toca**: una caja cerrada antes de la 0156 no tiene días y cuenta entera en el día
  que se abrió, como hasta hoy.

## 5 · La sala

1. **«Liberar la mesa», desmarcado de fábrica**, y en todos los locales («mejor confundirse y no
   liberarla»). Quien lo quiera, lo enciende en Ajustes › La caja.
2. **Liberar con platos pendientes pregunta** («hay platos pendientes, ¿seguro?»): la lista de lo que
   falta (sin mandar, un pase sin marchar, en cocina, bebidas sin servir) y tres salidas: **No, sigue
   abierta** (la principal); **Ya está servido · liberar** (si solo falta lo que la sala puede marcar);
   y **Liberar igualmente**, eligiendo si la cocina **lo sigue** (se lo llevan) o **lo anula** (su
   tarjeta pasa a «Acabados» sin anular la cuenta, que está cobrada). **La API lo exige también**, para
   que no se salte desde otro aparato ni con un TPV de antes.
3. **El editor y el servicio, el mismo plano** («una copia literal»): el servicio dibuja con las mismas
   funciones y el mismo componente de mesa que el editor. Se quitó el reparto de huecos de la 0162 que
   separaba las mesas; una prueba compara las dos geometrías.
4. **Lo de dentro de la mesa, según su tamaño y su forma**: en columna, el estado y los minutos en una
   línea, o el número a la izquierda en una mesa alargada; la primera manera que cabe sin encoger, y
   solo si ninguna cabe se quita una fila.
5. **«A revisar» a las 2 h 30**, no a las seis horas, y cada local lo cambia en Ajustes del TPV › Colores
   (de 30 minutos a 12 horas). Los 10 minutos de espera se quedan como están (ya se cambian ahí).

## 6 · Las ventas del Panel

Richi vio «Hoy 2061925 % de 0 €» y «Semana 825 / 58.591 €». **Los cierres se pegaban como texto**: el
total del cierre es `bigint`, la base lo da como texto y se sumaba «0» + «8105» + «51544» (lección 300).
Ahora se convierte a número antes de sumar y, si no es un entero de verdad, falla claro. Además:

- **Una devolución anulada ya no resta** en el Panel, como en Negocio › Ventas.
- **Solo cifras con sentido**: sin un objetivo de hoy de verdad (menos de 1 € o del 2 % de la semana),
  la línea «Hoy» no sale; pasado el 999 %, dice «Más de 10 veces»; y la barra de la semana no sale si
  lleva más de 20 veces el objetivo.
- **Las pruebas leen el `bigint` como producción** (antes PGlite lo daba como número y la prueba pasaba).

## 7 · Lo que decidió la IA (lo lógico no se pregunta)

1. **La cuenta sin impresora no se esconde ni se enseña en la pantalla**: dice dónde se añade la
   impresora (lección 298 y la respuesta de Richi, a la vez).
2. **La impresora de la cuenta: la del aparato y, si no, la primera de la caja.**
3. **«Liberar la mesa» pasa a desmarcado en todos los locales**, no solo en los nuevos: venía marcado y
   nadie lo había elegido.
4. **Liberar igualmente quita siempre lo que no se ha mandado**: no ha ido a ningún sitio.
5. **La diferencia del cajón va al día de apertura**, y lo cobrado cada día, a su día.
6. **El aviso de la caja de otro día va al móvil del gerente**: es algo que hacer.
7. **«A revisar», de 30 minutos a 12 horas.**
8. **El cajón caduca a los 20 segundos**: abrirlo tarde, con nadie delante, es peor que no abrirlo.
9. **La segunda búsqueda, solo por las 254 de su lado**: más despacio por 1.024 serían minutos.

## 8 · Lo que se ha comprobado

Las pruebas del dominio, del TPV, de Estook, de la caja para Windows y de la API contra la base, en
verde: la cuenta sin impresora, con la del aparato y con la de la caja; liberar con cada cosa pendiente
y desde un TPV de antes; la caja de tres días repartida en sus días, su aviso y la entrada; el cajón sin
papel, sin reserva y caducado; la búsqueda en una red grande y en dos pasadas; y los cierres sumados como
en producción (la prueba salía en rojo antes del arreglo). En el navegador, con una caja abierta el
domingo y una mesa con platos en cocina: el aviso al entrar, «Cerrar la del domingo», la tarjeta «De otro
día», la nota al cerrar, la cuenta sin impresora y con la «Barra», y la sección de cada aparato. **Cierres
de caja en Estook no se ha visto en el navegador** (el local de pruebas no tiene la app de servicio);
lo cubren sus pruebas.

## 9 · Lo que queda por contestar

1. **Pagar antes de comer con un pase sin marchar** (A, B o C; la IA recomienda la A). Sin construir.
2. **El objetivo de IKATZ**: 58.591 € a la semana.
3. **La hora de corte**: hoy las 5:00 de fábrica; Richi habló de las 6:00.
4. **Los taburetes** solo enseñan el número y el color.
5. **«A revisar» va antes que «Con retraso»**, y a las 2 h 30 una cena larga con un plato tarde va a
   «A revisar».
6. **De las impresoras**: las Star en su modo propio, el USB, «Volver a buscarla» y la ayuda «¿No sale?».
