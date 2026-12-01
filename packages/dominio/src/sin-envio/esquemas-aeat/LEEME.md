# Los esquemas oficiales de la AEAT

Copias de los esquemas con los que se prueban los registros de «sin envío» (T6 · 3, decisión 0158).
**Solo los usan las pruebas** (`sin-envio.prueba.ts`): no van en ningún programa.

Descargados el **30 de noviembre de 2026** de la AEAT y del W3C:

| Fichero                     | De dónde                                                                                                        |
| --------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `SuministroInformacion.xsd` | `https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/` |
| `SuministroLR.xsd`          | La misma carpeta                                                                                                |
| `EventosSIF.xsd`            | La misma carpeta                                                                                                |
| `xmldsig-core-schema.xsd`   | `https://www.w3.org/TR/xmldsig-core/xmldsig-core-schema.xsd`                                                    |

**El único cambio:** en `SuministroInformacion.xsd` y `EventosSIF.xsd`, el `import` del esquema de la
firma apunta a la copia de esta carpeta en vez de a la del W3C, para que las pruebas no necesiten
internet. Si la AEAT publica otra versión, se descargan otra vez y se pasan las pruebas.
