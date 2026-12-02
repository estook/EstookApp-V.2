# 0159 · T6 · 3 · El ticket de verdad sin internet, en «sin envío»

**1 de diciembre de 2026.** Lo que quedó abierto en la [0158](0158-t6-3-sin-envio.md) (apartado 6): la
[maqueta aprobada](../maquetas/t6-3-no-verifactu.html) decía que, sin internet, en «sin envío» saldría **el
ticket de verdad**, y se construyó con justificante. Migración **0148**. Caja para Windows **1.6.0** (la 1.5.0
se publicó con la 0158, sin esto). **Cambia:** el Anexo (4.14), la 0158, los pasos de T6 · 3, las pruebas pendientes
(la 49), ESTADO y las lecciones (285).

## 1 · Lo que dijo Richi (1-dic)

> «Si es necesario e importante hazlo por supuesto… si lo exige la ley, o es importante o ayuda al hostelero.»

Lo exige la ley y ayuda al hostelero, así que se ha hecho.

## 2 · Lo que dice la ley, leído el 1-dic en el BOE

- **RD 1007/2023, art. 9** (el reglamento de los sistemas de facturación, texto consolidado al 25-nov-2026): los
  sistemas tienen que generar el registro de alta «de forma simultánea o inmediatamente anterior a la expedición
  de cada factura». **No hay excepción por falta de internet**; lo más parecido es el art. 5.b, una resolución de
  la AEAT caso por caso, que no sirve para un corte de una tarde.
- **RD 1619/2012, art. 11.1** (el reglamento de facturación): la factura se expide «en el momento de realizarse
  la operación» cuando el cliente no es una empresa (el día 16 del mes siguiente es solo para empresas).
- **Art. 12 del RD 1007/2023**: en «sin envío» cada registro va firmado. **Art. 6.1.a del RD 1619/2012**: series
  distintas cuando hay razones que lo justifiquen; Estook ya usa una por tipo de documento.

**Con VERI\*FACTU** el justificante tiene su porqué: el registro lo genera Verifacti al volver (0157). **En «sin
envío» no**: el sistema de facturación es la propia caja, que tiene el certificado y su cadena. Puede hacer el
registro y el ticket en el momento, como pide la ley, y el cliente se lleva su ticket con su QR.

## 3 · Cómo queda

- **Sin internet, en «sin envío» y con el certificado en vigor**, la caja de centro **numera, firma e imprime el
  ticket** en el momento, también si cobra un comandero a través de ella. Lo guarda en su disco **antes** de
  imprimirlo. Sin papel, la pantalla enseña el ticket.
- **Lo numera en una serie suya**: la del ticket del local con «-C» (de caja) delante del año,
  **«T-LUR-C-2027-000012»**. Estook no numera nunca en ella, así que no se pisan aunque Estook siga numerando en la
  de siempre. Al volver internet, Estook le dice el último número de cada una y la caja sigue por el mayor.
- **Una sola cadena**: lo que la caja firma con internet y lo que firma sin él va **uno detrás de otro**, nunca a la
  vez (si no, dos registros quedarían enganchados al mismo anterior). Lo mismo los eventos.
- **Al volver internet**, la caja sube cada ticket **con su documento**, en el orden de su cadena. Estook comprueba
  la firma, la huella y que el registro dice lo mismo que el documento (la serie y el número, la fecha, la cuota y
  el importe, recalculados con el motor fiscal). La base mira que sea su serie, que sea **el número siguiente**, que
  la caja firmara con su certificado en vigor en ese momento y que encaje en la cadena. Repetido igual, no hace
  nada.
- **El cobro sube desde su aparato, como siempre**, con la marca del ticket que se dio. Estook **lo une a ese
  ticket y no hace otro**. Si la caja aún no lo ha subido, el cobro espera («Espera a que la caja suba el ticket…»)
  y se vuelve a intentar, en su orden.
- **Cuando sale el justificante, como hasta ahora:** si la caja no firma, si «sin envío» no estaba en marcha, si el
  certificado no vale (caducado o revocado), si Estook aún no le ha dicho su serie (una API de antes), o si el
  cobro no se puede emitir tal cual (más de 3.000 €, o no cuadra al céntimo). Con VERI\*FACTU, siempre justificante
  (0157).

## 4 · Lo que decidió la IA

1. **La serie con «-C» delante del año**, no un prefijo nuevo que el dueño tenga que poner: sale sola y se lee
   bien («C de caja»). La base la reconoce con cualquier prefijo de tickets que haya tenido el local, por si lo
   cambiaron mientras no había internet.
2. **El impuesto, el de restauración del local**, que la caja ya tenía para el justificante (0157). **En la 0158
   escribí que hacía falta guardar el impuesto de cada plato en el TPV: no era verdad.** Estook cobra todo con el
   impuesto del local, y el ticket sin internet lleva el mismo.
3. **El cobro se une al ticket por el código que nace al cobrar** (`J-…`), en una tabla propia
   (`facturacion.ticket_sin_internet`) y no en la del justificante: el cliente no recibió un justificante.
4. **El sistema ve las series** (la caja las lee con su llave, sin persona), como la empresa en la 0146 (lección
   285).
5. **Lo que no se puede emitir tal cual da justificante** en vez de parar el cobro.

## 5 · Lo que hay que saber

- **Un caso muy raro, sin arreglo automático**: si el aparato que cobró se apaga justo entre que la caja firma el
  ticket y que el aparato apunta su número (milésimas), al subir el cobro Estook no sabría que ya había ticket y
  haría otro. El cliente tendría dos tickets de una venta; el de Estook se anula desde Tickets. Si la caja sube
  antes, no pasa: Estook lo encuentra por su código.
- **Si el dueño vuelve a VERI\*FACTU mientras no hay internet**, la caja no lo sabe hasta que vuelve y sigue
  firmando «sin envío» con su certificado. Esos tickets son válidos (su sistema iba sin envío) y suben igual.
- **Se prueba sin certificado real**: el registro de un ticket sin internet cumple el esquema oficial de la AEAT, su
  firma la da por buena otra biblioteca, y la cadena con internet y sin él sale una sola. Con certificado real, en
  la prueba 49 (paso nuevo: cobrar con el wifi quitado).

## 6 · Las pruebas

- `packages/dominio/src/sin-envio/sin-envio.prueba.ts`: la serie, el documento, lo que no se emite, el esquema de la
  AEAT, la firma y el papel (sin «VERI\*FACTU», con el cajón).
- `apps/caja-windows/src/el-firmador.prueba.ts`: firma sin internet en su serie, encadenado, lo guarda antes, lo sube
  con su documento; cuándo da justificante; con internet y sin él a la vez, una sola cadena.
- `apps/caja-windows/src/el-centro.prueba.ts`: el ticket en vez del justificante, repetido el mismo, reimprimir con
  «COPIA», y si el firmador no puede o falla, justificante; dos cobros de la misma mesa a la vez.
- `base-de-datos/pruebas/sin-envio.prueba.ts`: la serie que Estook le dice a la caja, el cobro que espera, lo que no
  entra (otra serie, un número que no es el siguiente, otras líneas, fuera de la cadena), y el cobro unido al
  ticket sin hacer otro ni imprimirlo.
