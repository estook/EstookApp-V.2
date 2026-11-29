# 0157 · M20C · 2 · Cobrar sin internet

**29 de noviembre de 2026.** Lo segundo y último de lo que queda de T7 (M20C), con
[su maqueta](../maquetas/m20c-lo-que-queda-de-t7.html) (pestañas 3 a 5), aprobada por Richi el 29-nov. Migración
**0145**. Caja para Windows **1.4.0**. **Cambia:** el Anexo (4.11), el Plan (M20C), el mapa, ESTADO y las pruebas
pendientes (la 48).

## 1 · Lo que contestó Richi (29-nov)

| Pregunta                                                 | Respuesta                                                                                                  |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| ¿Una entrega o dos (la caja sola, y luego el comandero)? | **Una sola**: la caja, el comandero a través de ella y la web, juntos                                      |
| ¿En qué orden salen los números de ticket?               | **En orden dentro de cada aparato**: cada ticket con su hora real; entre la caja y un comandero, se cruzan |
| Y además                                                 | «Estrictamente como pida Hacienda», profesional e intuitivo, sin cosas raras                               |

## 2 · Lo que pide Hacienda, y por qué así

Comprobado el 29-nov en las fuentes:

- **La AEAT** ([preguntas frecuentes de VERI\*FACTU](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/sistemas-verifactu.html),
  al día del 27-nov): un corte de internet «no supone en ningún caso que deba interrumpirse la facturación»;
  los registros se mandan después, **con la «S» en el campo Incidencia**, y no hay plazo máximo fijo. Y
  **la fecha de expedición tiene que ser la de la generación del registro**.
- **Verifacti** ([su documentación](https://www.verifacti.com/docs)): el registro, su huella y el
  encadenamiento **los genera siempre Verifacti**, y la fecha de expedición **tiene que ser la del día en que se
  manda**; la de la venta va en `fecha_operacion`. Ante un corte, su ayuda da por bueno un justificante
  provisional con los datos de la factura y mandar después, en el orden de las ventas (sin confirmar en su
  página entera: lo resume su buscador).

**Por eso, sin internet no se imprime un ticket, sino un justificante.** Un ticket impreso sin internet
llevaría una fecha y un QR que no coincidirían con el registro que Verifacti genere al volver (si vuelve otro
día, ni siquiera la fecha). El justificante dice que no es una factura, lleva lo que llevaría el ticket (también
el impuesto incluido) y un código con su QR para recoger el ticket en cuanto se emite. **El ticket se emite al
volver**, en orden, con la incidencia, con la fecha de ese día y, si la venta fue otro día, con la fecha de la
venta en `fecha_operacion` y en el papel (Reglamento de facturación, art. 7.1). Que la caja genere ella el
registro sin internet sigue siendo lo de más adelante, con el asesor (Anexo 4.11). Sigue pendiente la pregunta
A3 al asesor: el texto del justificante.

## 3 · Lo que se ve

- **En la caja para Windows**, sin internet, se cobra igual: mesas, para llevar, la venta rápida y dividir;
  efectivo, tarjeta en el datáfono, Bizum y cheque. Sale **el justificante** por la impresora de la caja, con el
  cajón si es efectivo. Si la impresora no responde, la pantalla enseña el justificante con su QR y deja
  imprimirlo otra vez («COPIA»).
- **Abrir la caja, abrir el cajón, «Cómo va» y cerrar la caja** también, porque la caja sabe todo lo cobrado.
  Solo quien lleva la caja (sin internet no se aprueba con el PIN de otro). El cierre dice el resultado y que
  Estook la cierra al volver con ese recuento; el Z, entonces, en Estook › Cierres de caja (sin internet no se
  imprime).
- **El comandero** que llega a la caja por el wifi cobra en la mesa con tarjeta o Bizum: el justificante sale por
  la impresora de la caja. **El efectivo se deja para la caja**, y la caja lo cobra también sin internet, con el
  PIN que comprueba ella. **Una mesa no se cobra dos veces**: si otro aparato ya la cobró sin internet, lo dice.
- **El comandero que no llega a la caja** sigue tomando nota y dice dónde cobrar («va con datos móviles, no con el
  wifi del local»). **En la web**, sin internet no se cobra: lo dice y ofrece descargar la caja para Windows.
- **Al volver**, sin tocar nada: «Conexión recuperada · 14 cosas subidas, ninguna repetida · 3 tickets emitidos».
  El cliente recoge el ticket con su QR; mientras no ha llegado, la página dice «Tu ticket aún no ha llegado».
- Hacer una factura, devolver, anular y cambiar la forma de pago esperan a que vuelva internet.

## 4 · Lo que no se rompe

- **Lo cobrado nunca se pierde**: en la caja, lo que espera a subir va a su disco (escrito de forma que un
  apagón no lo deje a medias), no al almacén del navegador. No se deja desvincular un aparato con cobros sin
  subir, y un cobro que Estook no acepta no se quita de «Por subir» sin confirmarlo.
- **Lo cobrado sube aunque internet vuelva al día siguiente**: si el turno de quien cobró ya no vale, lo sube quien
  esté dentro, a nombre de quien cobró (solo sin internet, y si esa persona podía cobrar en el local). Si no hay
  nadie dentro, espera. Lo cobrado se acepta hasta **un mes** después (lo demás hecho sin conexión, una semana).
- **Una venta nace una vez**: la clave del cobro nace en el aparato; subirla dos veces deja un cobro, un ticket y
  una bajada del almacén. Si el cobro llegó a Estook justo cuando se cortó, el código del justificante se une a su
  ticket igual (sin la incidencia: ese envío ya se hizo a su hora).
- **La venta, la caja y el almacén van con la hora del cobro**; el documento se prepara y se manda con la de ahora.
  Al subir no se abre el cajón ni se imprime nada.
- **Lo que necesita a otro aparato espera en su sitio**: el efectivo que dejó un comandero que aún no ha subido, y
  el cierre de la caja hasta que suban los cobros de los comanderos que la caja conoce (`todavia_no`). Se vuelve a
  intentar solo, sin adelantar lo de después.
- **El orden es el de cada aparato** (Richi, 29-nov): cada ticket lleva su hora real y su fecha de venta; entre la
  caja y un comandero, los números se pueden cruzar por minutos. Hacienda numera por la fecha de expedición, que
  es la misma para todos.

## 5 · Cómo está hecho

- **Migración 0145**: `facturacion.justificante.sin_conexion` y `facturacion.apuntar_el_justificante` (lo puede quien
  cobra, solo para el ticket de un cobro, una vez). **No borra nada que lea la API de antes.**
- **API**: `cobrar`, `abrir_caja`, `cerrar_caja`, `mover_dinero` y `dejar_el_cobro_en_la_caja` aceptan lo hecho
  sin conexión (`sinConexionHastaMs`, un mes), con `hecho_por`; `cobrar` exige el justificante sin internet y lo
  rechaza con internet; `cerrar_caja` lleva `con_los_cobros`. El primer envío de lo cobrado sin internet va con
  la incidencia (`elPlan`), y lo que sube tarde no se imprime. El ticket dice la fecha de la venta si es otra.
  El latido de la caja trae lo del justificante (empresa, NIF, domicilio e impuesto). Error nuevo: `todavia_no`.
  Mismos comandos y consultas (402 y 152).
- **La caja para Windows 1.4.0**: el centro lleva el libro de lo cobrado y lo dejado sin internet, imprime el
  justificante (y el cajón), lo reintenta unos minutos, no deja cobrar dos veces una cuenta y dice qué caja está
  abierta; guarda en el disco con `fsync` y cambio de nombre; da a la pantalla un sitio en el disco para lo que
  espera a subir. Su pantalla le habla por dentro aunque la caja no escuche aún en el wifi.
- **Estook TPV**: `cobrarSinInternet.ts` (dónde se cobra, la mesa con lo guardado, el cobro armado con las mismas
  reglas que `loQueCubre`), `laCajaSinInternet.ts` («Cómo va» y el cierre), la cola con lo cobrado y las esperas,
  la subida con quien esté dentro, y las pantallas de cobrar, la venta rápida, el efectivo pendiente, abrir y
  cerrar la caja, el cajón y «Cómo va».
- **La app nueva con la API de antes** (entre fusionar y desplegar): sin internet, el cobro se queda en «Por subir»
  hasta que la API lo acepte; la caja de antes no sabe cobrar sin internet y lo dice.

## 6 · Las pruebas que lo vigilan

- `base-de-datos/pruebas/cobrar-sin-internet.prueba.ts`: la hora del cobro, el justificante unido, la incidencia,
  sin imprimir, la página que lo encuentra, subido dos veces, sin justificante no, a nombre de quien cobró, un mes,
  y lo que espera a otro aparato.
- `packages/dominio/src/cobro-sin-internet.prueba.ts`: el código, el papel (no es factura, QR, impuesto, cajón,
  copia) y la fecha de la venta en el ticket.
- `apps/tpv/src/sinInternet/cobrarSinInternet.prueba.ts` y `subir.prueba.ts`; `apps/caja-windows/src/el-centro.prueba.ts`.
- **La prueba 48**, con la caja de verdad y el cable de internet quitado ([sus pasos](../pasos/pasos-de-m20c-2-cobrar-sin-internet.md)).
