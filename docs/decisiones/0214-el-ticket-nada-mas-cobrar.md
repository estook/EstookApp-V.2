# 0214 · El ticket, nada más cobrar

**24 de diciembre de 2026.** Decidido por Richi. Con la API; sin migración y sin caja nueva.

Richi, al ver la maqueta de cobrar sin esperar: **«Jamás hagas cosas para parar el ritmo del trabajo. Tú cobras y el ticket sale automáticamente. El cliente se queda ahí de pie esperando»**. Y pidió revisar todo lo que haga esperar.

## 1 · Lo que pasaba

- **La caja no se enteraba del ticket.** El aviso a la impresora se daba antes de dejar el papel en su cola: el ticket esperaba a que la caja mirase ella sola, **una vez por minuto**. Era la espera más larga, y nadie la había visto.
- **La pantalla de cobrar esperaba a Verifacti**, hasta ocho segundos.
- **La cocina esperaba a Uber y a Glovo** al marcar «Listo», y cualquier botón que deja un aviso, a que salieran el móvil y el correo.
- **Comprobar el NIF** de una factura podía tardar veinte segundos.
- **En una mesa ya pagada, el botón de imprimir no hacía nada.**

## 2 · Las reglas

- **Nadie espera a un servicio de fuera con un cliente delante.** La pantalla contesta en cuanto lo suyo está guardado; lo demás sigue por detrás. **Vale para todo lo que se construya.**
- **El ticket sale solo al cobrar**, en cuanto Verifacti da su QR, que es al momento. **No se espera a Hacienda**: Verifacti se lo manda después.
- **A los tres segundos, como mucho, hay papel.** Si Verifacti no ha contestado, sale el justificante con su código, como cuando está caído (Anexo 4.11). Lo que conteste después se apunta, y no sale otro papel.
- **A mano, desde la comanda**: en una mesa pagada, el botón «Cuenta» pasa a ser «Ticket» y lo saca otra vez, marcado «COPIA». Si pagó a partes, los de todos.
- **Anular un ticket quita su dinero de la caja, sin preguntar nada.** Si el cliente pagó, su dinero sale; si fue un error, nunca entró: la cuenta es la misma. Con efectivo se abre el cajón. Si su caja ya se cerró, su Z no cambia y lo resta el día.
- **Si Hacienda no admite la anulación**, el ticket sigue valiendo y su dinero vuelve a contar.

## 3 · Por qué no sale antes de hablar con Verifacti

El registro del ticket se hace «de forma simultánea o inmediatamente anterior» a darlo ([Real Decreto 1007/2023, art. 9](https://www.boe.es/buscar/act.php?id=BOE-A-2023-24840)), y ese registro lo hace Verifacti al recibirlo. Sus [preguntas frecuentes](https://www.verifacti.com/recursos/preguntas-frecuentes/verifactu) dicen que sin haberla llamado no se entrega factura. Imprimirlo a ciegas dejaría, el día que Verifacti esté caído, tickets que Hacienda no conoce.

**Las demás marcas**: Square imprime el recibo solo al cobrar, si se elige «Automatically», y deja reimprimirlo desde el historial ([su ayuda](https://squareup.com/help/us/en/article/6139-print-receipts)). De Revo y Last.app no hemos encontrado escrito qué hacen cuando Hacienda o su proveedor tardan.

## 4 · Dónde vive

- `despachador.ts`: `porDetras`, lo que sigue con la respuesta ya dada (en Supabase, `EdgeRuntime.waitUntil`).
- `emitir.ts`: `ESPERA_DEL_PAPEL_MS` y `alDejarElPapel`, el aviso a la caja con el papel ya guardado.
- `lo-anulado.ts`: lo que se anula, uno para la caja, el cierre, los cobros y el Panel.
- `para-llevar.ts`: `imprimir_el_ticket_de_la_mesa`.
- **Las pruebas**: `la-caja.prueba.ts`, con el servidor de antes en rojo.

## 5 · El efecto rebote, mirado

- **Lo anulado**: el X, el Z, los días de una caja, Cierres de caja, el cierre del día, Negocio › Cobros (sale en la lista como «Anulado» y no suma) y «Cómo se cobra» del Panel.
- **Lo cobrado sin internet** no se imprime otra vez al subir, y **sin envío** (NO VERI\*FACTU) el ticket sigue saliendo cuando lo firma la caja.
- **Las facturas** esperan a Verifacti tres segundos como mucho: se miran o se imprimen justo después.

## 6 · Lo que decidió la IA

- **Tres segundos** para el papel y **cinco** para comprobar un NIF.
- **Quitar la pregunta de la maqueta** al anular, porque era un paso de más. La maqueta se queda como historia.
- **El ticket de la mesa, marcado «COPIA»**, como al reimprimir.

## 7 · Lo que no se ha podido comprobar

- **Con Verifacti y una impresora de verdad**: los tiempos se han probado con un Verifacti de mentira al que se le hace tardar.
- **Si se corta el aviso al momento** entre Supabase y la caja, esta sigue mirando una vez por minuto, como hasta ahora.
