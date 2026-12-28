# 0243 · La gestoría: el trimestre, preparado

**28 de diciembre de 2026.** Construye la **entrega 3** de la [0240](0240-servicio-y-negocio-la-propuesta.md), con [su maqueta](../maquetas/servicio-y-negocio.html), **aprobada por Richi**. **Migración 0205 y la API.**

## 1 · Qué se va, qué cambia y qué entra

| Qué                                 | Antes                                      | Ahora                                                                                                                                                                          |
| ----------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Negocio › Dinero › Gestoría**     | No estaba                                  | El trimestre con cuatro cosas que se encienden o se apagan: IVA por tipos, ventas por forma de cobro, compras por proveedor y horas del equipo. Se **envía** o se **descarga** |
| **Los formatos**                    | No estaban                                 | Excel, PDF, A3, Sage, Contasol y Holded. Con un programa va su fichero, un Excel con todo y dónde se importa                                                                   |
| **Lo que ve la gestoría al entrar** | Tenía su permiso y ninguna pantalla (0137) | Una vista aparte, sin las apps del restaurante: el trimestre y los tickets y facturas. **Solo descarga**                                                                       |
| **El octavo cuadro del Resumen**    | Tickets y facturas                         | **Gestoría**, para quien lleva la empresa. A los demás les sigue saliendo Tickets y facturas                                                                                   |

## 2 · Las reglas, y quién las impone

| Regla                                                                                                                                                        | Dónde se impone                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| Lo ven quien lleva la empresa (dirección) y su gestoría. **Un gerente o un camarero, no**                                                                    | El servidor y la base          |
| **Mandarlo es de quien lleva la empresa**: la gestoría descarga y no cambia nada                                                                             | El servidor                    |
| Las ventas van por **la fecha del documento**, que es la que tiene Hacienda, y no por la jornada                                                             | El servidor                    |
| **Una factura que sustituye a un ticket no vende nada nuevo**: va ella y no el ticket. Si el ticket es de un trimestre anterior, no suma otra vez, y se dice | El servidor, con su prueba     |
| Lo anulado no cuenta, salvo que Hacienda no lo admita. Lo que Hacienda no acepta tampoco, y se dice                                                          | El servidor, igual que la caja |
| **El IVA de una compra no se reparte a ojo**: o cuadra con su papel, o va todo a un solo tipo, o sale «sin saber»                                            | El servidor, con su prueba     |
| Un albarán sin factura no suma IVA: sin ella no se deduce ([lo investigado, H2](../legal/lo-investigado.md))                                                 | El servidor                    |
| **La gestoría ve lo mismo que quien lleva la empresa**, fichero por fichero. De los fichajes, solo el nombre y las horas del mes: nunca dónde se fichó       | La base (0205), con su prueba  |
| Un día cerrado a mano está en los cobros y no en el IVA, y se dice cuántos son                                                                               | El servidor, con su prueba     |
| Para un programa no sale un fichero vacío: se dice que no hay nada que pasar                                                                                 | El servidor, con su prueba     |
| Los datos del trimestre **no se guardan**: se preparan cada vez. Solo se guardan el correo de la gestoría y sus cuentas                                      | La base: no hay dónde          |
| **Estook prepara los datos; los impuestos los presenta la gestoría**, y lo dice en la pantalla, en el PDF y en el fichero                                    | La pantalla y los documentos   |

## 3 · Los formatos, de la documentación de cada uno

Está en [lo investigado, H1](../legal/lo-investigado.md): A3, el enlace contable de 512 posiciones; Sage 50, su importador de facturas en asientos; Contasol, las hojas IVR e IVS; Holded, el libro diario.

El Excel general y las hojas de Sage, Contasol y Holded se han abierto con Excel, y sus totales cuadran. **Nadie los ha importado todavía en los programas de verdad**: están hechos y probados contra lo que dice cada manual, posición a posición. Antes de decirle a un cliente que valen, hay que pedir a una gestoría que importe un trimestre de prueba en cada uno.

## 4 · Lo que decidió la IA

1. **Va por trimestres**, como la maqueta, y no por meses, como decía el Plan: es lo que presenta un restaurante. Dentro, los cobros van día a día.
2. **Excel en vez de CSV**, también como la maqueta: se abre con un toque, con varias hojas y con las fechas y los importes ya como fechas e importes.
3. **Los tickets de un día van juntos**, del primero al último, uno por serie. Las facturas y los abonos, cada uno en su línea.
4. **Lo que falta o no se sabe va en «Para revisar»**, en la pantalla, en el PDF y en una hoja del Excel. Si todo está, no sale nada.
5. **El correo de la gestoría se pide la primera vez que se envía** y se queda guardado. Quien lo manda recibe una copia.
6. **Las cuentas de su programa vienen puestas** (430, 400, 700, 600, 477 y 472, a ocho cifras) y solo se ven al elegir un programa. A3 necesita además el código de la empresa, que lo tiene la gestoría.
7. **En Canarias, Ceuta y Melilla salen el Excel y el PDF**: los formatos de los programas son para el IVA.
8. **En el plan de gestión no está**: allí sigue «Para la gestoría», en Cuentas.
9. **Mientras los tickets son de prueba**, el fichero empieza por «prueba-» y lo dice dentro.

## 5 · Lo que queda

La entrega 4 (las reseñas), en la [0240](0240-servicio-y-negocio-la-propuesta.md), apartado 6.
