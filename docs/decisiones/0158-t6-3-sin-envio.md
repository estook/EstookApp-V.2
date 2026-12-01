# 0158 · T6 · 3 · Sin envío (NO VERI\*FACTU)

**30 de noviembre y 1 de diciembre de 2026.** La modalidad «sin envío», con
[su maqueta](../maquetas/t6-3-no-verifactu.html), aprobada por Richi el 30-nov. Migración **0147** (y la
**0146**, el arreglo de M20C · 2 que salió al construirla, en su propio PR). Caja para Windows **1.5.0**. Versión del
sistema fiscal **1.1**. **Cambia:** el Anexo (1.2, 1.3 y 4.14), el plan de Estook TPV (T6 · 3), lo investigado (A26),
el mapa, ESTADO, la declaración responsable y las pruebas pendientes (la 49).

## 1 · Lo que contestó Richi (30-nov)

| Pregunta                               | Respuesta                                                                                                                                                        |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ¿Con el certificado de quién se firma? | **El del restaurante (o de su representante)**, y con su investigación: **nada de guardarlo en la nube**; firmar en la caja, **en Windows y en Android**         |
| ¿Qué pasa si caduca?                   | **Lo cómodo y legal**: avisos antes y, al caducar, **decide el dueño** (poner el nuevo o volver a VERI\*FACTU). **Nada cambia solo**; mientras, con justificante |
| ¿Una entrega o dos?                    | **Todo de una vez**                                                                                                                                              |

Y su investigación pidió además: XAdES EPES según la v0.1.5, **todo** lo de NO VERI\*FACTU y no solo la firma,
revisar la cadena por sistema y obligado, resúmenes cada 6 horas y al apagar, **Verifacti se queda**, nada de la
opción B (el certificado de Estook como representante) y **«no des por cumplido ningún requisito sin la norma y
sin una prueba»**.

## 2 · Lo que dice la ley, comprobado el 30-nov

- **De quién es el certificado**: la especificación de firma de la AEAT (v0.1.5, apartado 3) pide un certificado
  **cualificado**, en vigor y no revocado en la fecha del registro, cuyo titular sea **la empresa que factura o un
  representante autorizado** (un apoderado o un colaborador social).
- **Por qué no en la nube**: la FNMT dice que **el titular es el custodio y el responsable** de su clave (sus
  normas de certificados de ciudadano y de representante, 4.5.1). Un autónomo usa ese certificado para Hacienda, la
  Seguridad Social y el banco.
- **La firma**: XAdES Enveloped, clase EPES, con la política de la AGE (`urn:oid:2.16.724.1.3.1.1.2.1.9`), C14N 1.0
  inclusiva, RSA con SHA-256; sobre el nodo del registro y guardada dentro (especificación de firma, apartados 4 a 6
  y su ejemplo firmado).
- **El registro solo existe firmado**, a la vez que el ticket (aclaraciones a desarrolladores 1.3, punto 5).
- **Cada local puede ser un sistema propio**, con su número de instalación y su cadena, y reinstalar es otro número
  (punto 4). **Sin cambios «dinámicos» de modalidad** (punto 3).
- **La Orden HAC/1177/2024**: la cadena (art. 7), la hora a un minuto (7.f), conservar y exportar (8), el registro
  de eventos con resumen cada 6 horas y al apagar (9), la huella (13, y su documento v0.1.2 con tres ejemplos), la
  firma (14), el requerimiento (18) y el QR sin la frase «VERI\*FACTU» (20 y 21; documento del QR v0.5.0).
- **Las fechas cambiaron**: el Real Decreto-ley 43/2026 (BOE del 25-nov) liga la obligación de los restaurantes al
  plazo de 24 meses del RD 238/2026, contado desde su orden. **La fecha exacta, sin confirmar** (un despacho la pone
  en octubre de 2028). El Anexo 1.2 lo dice así.

## 3 · Cómo está hecho

- **El motor**, en `@estook/dominio` (`sin-envio/`): los registros de alta, anulación y evento en el XML de la AEAT,
  **escritos ya en forma canónica**; la huella; la firma XAdES EPES y su comprobación; la cadena; el QR; cuándo toca
  el resumen y la hora que vale. **Solo `crypto.subtle`**: el mismo código servirá a Estook TPV para Android (T8).
- **El certificado**, en `@estook/certificado`: abrir el `.p12` o `.pfx` (3DES, RC2 o AES), de quién es (el NIF de la
  empresa o de la persona), si es cualificado (QcCompliance), si es autofirmado, si está en vigor, y **preguntar por
  OCSP si está revocado comprobando la firma de la respuesta**.
- **La caja que firma** (`apps/caja-windows/src/el-firmador.ts`, caja 1.5.0): la clave, cifrada con la cuenta de
  Windows en su disco; firma en orden lo que espera, **primero lo guarda y luego sube la copia**; los eventos; la
  revocación cada día; contestar a Hacienda por su servicio web con TLS mutuo; y descargar un periodo.
- **Estook numera como siempre** y guarda **solo una copia** de lo firmado (`facturacion.firma`,
  `evento_de_la_caja`), comprobando antes la firma, la huella y que es ese documento. Al llegar la firma, el documento
  queda **«Firmado»** con su QR de facturas no verificables y sale su papel. Lo de sin envío **no pasa por Verifacti**.
- **Las pantallas**: «Tu certificado» en los Ajustes del TPV de la caja; «Sin envío» en Estook (lo firmado, lo que
  espera, el certificado, los eventos, **comprobar las firmas en el navegador** y Hacienda); la chapa «Esperando a la
  caja»; «Sin envío» ya se elige en «Cómo factura».

## 4 · La ley, punto por punto, con su prueba

| Qué pide                                       | Dónde lo dice                          | Cómo se comprueba                                                                                               |
| ---------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Huella SHA-256 encadenada                      | Orden, arts. 7 y 13 · huella v0.1.2    | `huella.prueba.ts`: los tres ejemplos oficiales de la AEAT dan la misma huella                                  |
| El XML de cada registro                        | `SuministroInformacion.xsd`            | `sin-envio.prueba.ts`: ticket, factura, canje, devolución, corrección y anulación cumplen el esquema            |
| El registro de eventos                         | Orden, art. 9 · `EventosSIF.xsd`       | Cada clase de evento, firmada, cumple el esquema                                                                |
| Lo que se firma es lo que se guarda            | C14N 1.0 (W3C)                         | libxml2 deja cada registro exactamente igual                                                                    |
| Firma XAdES EPES con certificado cualificado   | Orden, art. 14 · firma v0.1.5          | Una biblioteca independiente (`xml-crypto`) da la firma por buena; tocar el registro o sus propiedades la rompe |
| Mirar la cadena antes de cada registro         | Orden, art. 7.i                        | Una cadena rota, una hora por delante o un importe cambiado se detectan                                         |
| La hora, a un minuto                           | Orden, art. 7.f                        | `el-firmador.prueba.ts`: con dos minutos de desfase firma con la de Estook y lo apunta                          |
| Resumen cada 6 horas y al apagar               | Orden, art. 9.2                        | A las 6 horas y al apagar, su evento                                                                            |
| El titular, cualificado, en vigor, no revocado | Firma v0.1.5, ap. 3                    | `certificado.prueba.ts`: otro NIF, sin cualificar, autofirmado, caducado; OCSP bueno, revocado, viejo, falso    |
| Guardarlo sin poder cambiarlo                  | RD 1007/2023, art. 8.2 · Orden, art. 8 | Contra la base: la copia de lo firmado no se cambia ni se borra                                                 |
| Lo tocado o fuera de su sitio no entra         | Orden, art. 7                          | Contra la base: Estook rechaza una firma tocada y una que no encaja en la cadena                                |
| Mandarlos si Hacienda los pide                 | Orden, art. 18 · remisión v1.0.3       | El SOAP con la referencia y «FinRequerimiento»; **contra Hacienda, con un certificado real (prueba 49)**        |
| QR sin la frase «VERI\*FACTU»                  | Orden, arts. 20 y 21 · QR v0.5.0       | La dirección de cotejo de no verificables; el papel sin la frase                                                |
| Sin cambios dinámicos                          | Aclaraciones, punto 3 · RD, art. 16.5  | Sin caja no se elige; el 1 de enero si ese año hubo VERI\*FACTU; el programa nunca cambia solo                  |

## 5 · Lo que decidió la IA

1. **La firma en la caja, cifrada dentro de Estook TPV y no en el almacén de Windows**: así no la puede usar
   cualquiera desde el navegador de ese ordenador.
2. **Una sola caja firma en cada local** (la caja de centro): los comanderos le mandan el cobro y Estook le manda lo
   que se pide desde la web (facturas, «Pide tu factura», correcciones). Si está apagada, espera.
3. **Estook sigue numerando**, y la caja firma en el orden en que se numeró: así VERI\*FACTU no cambia en nada.
4. **Sin el certificado en vigor, el documento espera y sale el justificante**; al volver a VERI\*FACTU, lo que
   esperaba firma lo manda Verifacti. Nada se queda colgado y nada cambia solo.
5. **No se acepta el certificado de un apoderado** (persona física con poder): Estook no puede comprobar su poder. Sí
   el de representante de la sociedad, que lleva el NIF de la empresa.
6. **Sin poder preguntar por OCSP al ponerlo** se deja usar y se apunta; **revocado, no**. Se vuelve a preguntar cada
   día.
7. **El arreglo de M20C · 2** (0146, lección 284) va en su propio PR: la caja de centro no recibía la empresa del
   justificante y, sin internet, no cobraba.

## 6 · Lo que no está hecho, y hay que saberlo

- **Sin internet, también en sin envío sale un justificante** y el ticket se firma al volver, como con VERI\*FACTU.
  **La maqueta aprobada decía que sin internet saldría el ticket de verdad**: eso necesita que la caja numere sola
  (con su propia serie) y que el TPV guarde el impuesto de cada plato sin internet. **Se le pregunta a Richi** si va en
  una segunda vuelta.
- **Estook TPV para Android** firmará con este mismo motor cuando exista la app (T8 · 4, la caja Android de centro).
- **El requerimiento contra Hacienda** solo se puede probar con un certificado real (la prueba 49).
- **La declaración responsable** pasa a la 1.1 («no solo VERI\*FACTU») y **hay que volver a firmarla**, con el
  asesor.
- **La pregunta A3 al asesor** sigue abierta; y que custodie el certificado en la caja le parezca bien.
