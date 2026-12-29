# 0246 · El aspecto del admin y la Auditoría en frases

**29 de diciembre de 2026.** Construye la **entrega 1** de la [0245](0245-el-admin-los-vendedores-y-lo-que-nos-queda.md), con [su maqueta](../maquetas/el-admin-y-los-vendedores.html), **aprobada por Richi**. **Sin migración; con la API.**

## 1 · Qué cambia

| Qué                         | Antes                                                                         | Ahora                                                                                                                                         |
| --------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **El menú**                 | Una tira arriba con las nueve secciones, que se deslizaba y escondía la mitad | A la izquierda, por grupos: Negocio, Vender, Servicios y Estook. En el móvil, una barra abajo con Clientes, Vendedores, Ventas y **Más**      |
| **El ancho**                | Una columna de 1.024 px                                                       | Todo el que hay, hasta 1.480 px. Los vendedores, de tres en tres; Fogón y Facturación, con sus dos primeras tarjetas en fila                  |
| **Las letras y los grises** | Los de la app: 15 y 13 px                                                     | Un escalón más grandes (16, 14 y 13) y los grises más oscuros                                                                                 |
| **El tema**                 | Solo claro                                                                    | Claro u oscuro, con un botón. Se guarda en ese navegador y **no toca el de la app**                                                           |
| **La Auditoría**            | «Ada ver lo cobrado», con su fecha, su nivel y su dirección en cada línea     | Una frase, con quién y sobre quién por su nombre, por días, con el color de lo que es y con cinco filtros. La dirección, al pasar por la hora |

**No cambia lo que hace ninguna pantalla**: los mismos botones, permisos y datos.

## 2 · Las reglas, y quién las impone

| Regla                                                                                                                                   | Dónde se impone                            |
| --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| **La Auditoría guarda lo mismo que siempre** y no se puede cambiar ni borrar. Solo cambia cómo se lee                                   | La base, como antes                        |
| **Una acción nueva sin su frase es un rojo**: la prueba lee los comandos del servidor y los compara con las frases, en los dos sentidos | `apps/admin/src/datos/auditoria.prueba.ts` |
| El filtro lo hace el servidor, no la pantalla: se trae de cincuenta en cincuenta, y filtrar solo lo traído escondería lo demás          | El servidor, con su prueba                 |
| De un restaurante solo se lee **cómo se llama**, y con las funciones que ya usan Clientes y Facturación                                 | El servidor y la base                      |
| Los colores del admin llegan a 4,5 de contraste, en claro y en oscuro                                                                   | `contraste.prueba.ts`                      |
| El Sistema de diseño enseña las piezas como salen en la app, sin las letras ni los grises del admin                                     | La zona `.zona-admin`, que no lo cubre     |

## 3 · Dónde vive

- **El armazón**, en `apps/admin/src/armazon/`: el menú, la cabecera de cada pantalla y la lista de secciones. Una sección nueva se añade en `secciones.ts`.
- **Los colores y las letras**, en `packages/ui/estilos/admin.css`: las mismas fichas con otros valores, dentro de `.zona-admin`, como ya se hace con Estook TPV.
- **Las frases**, en `apps/admin/src/datos/auditoria.ts`.

## 4 · Lo que decidió la IA

1. **Rentabilidad no sale en el menú hasta la entrega 4**: un botón que no lleva a nada no se enseña. En la maqueta sale con «Nuevo».
2. **Salir**, que la maqueta no tenía, se queda abajo del menú, con el nombre y la hora de la sesión. En el móvil, dentro de «Más».
3. **«Oferta general»** es el nombre de la sección desde ya, aunque el descuento general llega en la entrega 2: hoy tiene la oferta de prueba.
4. **Quien entra varias veces el mismo día ocupa una línea**, con cuántas fueron. Al pasar por la hora se ven todas.
5. **De qué color es cada cosa**: verde lo del dinero (lo cobrado, la oferta y la facturación), violeta lo de los clientes, naranja lo de los vendedores, azul los accesos, y rojo lo que quita algo a alguien (cancelar, dar de baja, quitar el acceso).
6. **Empieza en claro**, aunque el ordenador esté en oscuro, y se elige con su botón. **Es de cada navegador**, no de la persona: guardarlo en la cuenta pedía una migración para muy poco.
7. **El coste de Fogón ya lleva su «€»**, que faltaba.

## 5 · El efecto rebote, mirado

- **El botón principal es de todas las aplicaciones.** El degradado y su sombra van en dos variables que solo existen en `.zona-admin`; en la app, la caja y la web se pinta como antes.
- **El tema de la app** sigue en su sitio: `usarTema` guarda en otro nombre solo si se le pide.
- **La API de antes con la web nueva** (la web se publica al fusionar y la API la despliega Richi): la Auditoría se abre igual, sin los colores ni los nombres nuevos. Los filtros dan error hasta desplegar.
- **Las pruebas de pantalla** que entran en el admin van a cada sección con `irALaSeccion`, también en el móvil.
