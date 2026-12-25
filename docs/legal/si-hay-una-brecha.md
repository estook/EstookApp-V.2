# Si hay una brecha de datos

> **BORRADOR.** Qué se hace si alguien ve, pierde o cambia datos personales sin permiso. Lo piden los artículos 33 y 34 del [RGPD](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32016R0679). Lo revisa el asesor con el [contrato de encargado](contrato-de-encargado.md) (cláusula 8).

**Cuenta como brecha**: una empresa ve datos de otra, se pierde un portátil con acceso, se publica una clave, se borran datos sin copia. **No cuenta**: una caída sin pérdida de datos.

1. **Apuntar la hora en que se sabe.** Desde ahí corre el plazo.
2. **Cortar**: cambiar la clave ([`config/claves.md`](../../config/claves.md)), cerrar las sesiones o parar la API. **No borrar los registros**: son la prueba.
3. **Escribirlo en la carpeta privada**, nunca en el repositorio, que es público: qué pasó, desde cuándo, de qué locales, qué datos, cuántas personas, qué se ha hecho.
4. **Avisar.** Depende de quién es el responsable de esos datos:

| De quién son los datos                                             | Quién avisa a la Agencia de Protección de Datos                         | Plazo                                                                               |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Del equipo o de los clientes de un restaurante (Estook, encargado) | **El restaurante.** Estook le avisa a él con lo del punto 3 (art. 33.2) | Estook, «sin dilación indebida» [48 horas en el borrador]; él, 72 horas             |
| De quien contrata Estook, de la web o del soporte (responsable)    | **Estook**, en la [sede de la Agencia](https://sedeaepd.gob.es)         | 72 horas (art. 33.1), salvo que sea improbable que haya un riesgo para las personas |

5. **Avisar a las personas** si el riesgo para ellas es alto (art. 34): qué ha pasado y qué pueden hacer, sin tecnicismos.
6. **Guardar el registro de la brecha**, se avise o no (art. 33.5), y arreglarlo con una prueba.

**Falta**: quién lo hace si Richi no está, y el teléfono de un abogado.
