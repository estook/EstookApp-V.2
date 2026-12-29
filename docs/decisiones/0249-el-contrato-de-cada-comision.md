# 0249 · El contrato de cada comisión, en PDF

**29 de diciembre de 2026.** Lo pidió Richi ([0248](0248-la-comision-y-los-pagos.md), apartado 7, punto 1). Es una parte de una pantalla ya aprobada, con su mismo aspecto. **Migración 0208 y la API.**

## 1 · Qué cambia

| Qué                       | Antes                      | Ahora                                                                                                |
| ------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------- |
| **La pestaña Comisión**   | La comisión de ahora       | Con su contrato debajo, o «Falta su contrato». Y las de antes, cada una con sus fechas y con el suyo |
| **Dar de alta y cambiar** | Cómo cobra y cuánto        | Y «Su contrato»: se elige el PDF, o se sigue sin él                                                  |
| **La Auditoría**          | No sabía nada de contratos | Dice quién subió el contrato de un vendedor y quién lo abrió, sin el nombre del fichero              |

## 2 · Las reglas, y quién las impone

| Regla                                                                         | Dónde se impone                                                        |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| **Nunca es obligatorio.** Si falta, se dice y se sube después                 | La pantalla lo dice; la API lo deja pasar                              |
| **Uno nuevo no borra el anterior**, y uno guardado no se cambia ni se borra   | La base                                                                |
| **Solo PDF, de hasta 10 MB**, el tope de una nómina                           | La pantalla, la API (mira que sea un PDF de verdad), la base y el cubo |
| **Solo lo ve un administrador**, con un enlace que caduca a los cinco minutos | La base y la API. El cubo es privado                                   |
| Cada contrato va con su comisión, y no con la de otro                         | La base: la dirección del fichero lleva su comisión                    |

## 3 · Lo que decidió la IA

1. **El contrato es de la comisión, no del vendedor.** Así, si se renegocia dos veces, se sabe cuál firmó con cada una.
2. **Antes de guardarlo después, se enseña cuál es y se pregunta**, porque ya no se puede quitar. Al dar de alta no hace falta: se puede quitar hasta crear el vendedor.
3. **También se puede subir el de una comisión de antes, y el de un vendedor de baja**: es cuando más falta hace tenerlo.
4. **Si el fichero no se puede guardar, no se crea nada a medias**: se dice, y se puede seguir sin él.
5. **Cuánto se guarda**: mientras trabaje con Estook y 6 años más, como los demás papeles de un negocio ([conservación](../legal/conservacion-de-datos.md)). Lo confirma el asesor, y borrarlo solo llega con el trabajo nocturno de M27.

## 4 · El efecto rebote, mirado

- **La API antes que la migración**: las comisiones siguen igual, y no se pide ni se enseña ningún contrato.
- **Las pantallas nuevas con la API de antes**: lo mismo.
- **La copia de los lunes** ya recorre todos los cubos, así que lleva también los contratos, cifrados.
- **La cuenta de las comisiones no lee nada de esto**, y fuera del admin no cambia nada.
