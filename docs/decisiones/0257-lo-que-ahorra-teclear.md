# 0257 · Lo que ahorra teclear: la calle, el envío y el pedido mínimo

**30 de diciembre de 2026.** La entrega 4 de [la propuesta del reparto](0253-el-reparto-del-local-la-propuesta.md), aprobada por Richi con [su maqueta](../maquetas/el-reparto-del-local.html). **No lleva migración**: solo la API. Con ella, del reparto solo queda cobrar con el propio móvil, que espera a Tapaya.

## 1 · Qué cambia

| Dónde                                     | Qué se ve                                                                                                                                     |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **La hoja del cliente, «Calle y número»** | Al escribir «mayor 12», hasta tres calles de tu municipio con su código postal. Un toque la pone. Si no sale, se escribe a mano, como siempre |
| **La misma hoja, a domicilio**            | «Envío a domicilio, 2,00 €» y «Pedido mínimo, 15,00 €», si el local los tiene puestos                                                         |
| **El pedido**                             | El envío, sumado en el total. Si no llega al mínimo: «Pedido mínimo a domicilio: 15,00 €. Faltan 4,50 €.» **Avisa y deja seguir**             |
| **Su ventana y su cuenta**                | «Envío a domicilio», en su renglón. En la cuenta va aparte, y se quita con un toque si se le invita                                           |
| **Si al final «Lo recoge»**               | El envío se quita solo. Si vuelve a ser a domicilio, se vuelve a sumar                                                                        |
| **Ajustes › Reparto**                     | Tres renglones con − y +: lo que se tarda, el envío y el pedido mínimo                                                                        |

**Son los mismos de Tu carta online**, no otros: se cambian en un sitio o en el otro. Por eso **el envío que ya estuviera puesto allí se empieza a cobrar en los pedidos a domicilio del TPV** en cuanto se despliegue la API.

## 2 · El IVA del envío

**El de lo que se envía.** La ley mete los portes en lo que se cobra por el pedido: no son un servicio aparte. Si todo es comida, al 10 %. Si hay comida al 10 % y cerveza al 21 %, el envío se reparte entre los dos según lo que vale cada uno, y el ticket lo desglosa.

**Un ejemplo**: una hamburguesa de 12,50 €, una botella de 12,50 € y 2,00 € de envío. Un euro del envío va al 10 % y el otro al 21 %.

La ley está leída y citada en [lo investigado](../legal/lo-investigado.md), A35, y **dice también lo que no se ha podido leer**: hay una consulta de Hacienda que pregunta justo esto, y su contestación entera no se ha podido abrir.

## 3 · Cómo está hecho

- **El envío es una línea de la cuenta**, sin plato. Por eso sale solo en el ticket, en el cobro por partes, en los descuentos y en las devoluciones, con el mismo camino que todo lo demás.
- **No es un plato**: ni baja del almacén, ni va a la cocina, ni sale en la comanda, ni en lo que más se vende, ni en el coste de los platos. **Sí** cuenta en las ventas y en la gestoría.
- **Su número es el de la cuenta**: así no se puede sumar dos veces, aunque un pedido suba dos veces al volver internet.
- **La calle la busca Estook, no el aparato**, en CartoCiudad, el callejero del Instituto Geográfico Nacional: gratis y sin clave. Viajan lo escrito y el municipio del local; **ni el nombre, ni el teléfono, ni el piso**. La búsqueda no se guarda ni se apunta en ningún registro.
- **Nadie espera**: empieza a buscar cuando se deja de escribir un momento, espera dos segundos como mucho, y si no contesta no dice nada.
- **Sin internet** no propone calles; el envío se suma igual, con lo último que se leyó.
- **Con la API de antes**, el TPV nuevo no enseña ni manda nada de esto.

### Encontrar el pueblo

En la 0253 se apuntó que el callejero fallaba en Bilbao y San Sebastián. Solo entiende el nombre oficial: «Donostia/San Sebastián», «A Coruña», «Palma». Ahora se le pregunta primero cómo se llama, se elige el de la provincia del local, y si no sale se busca en su código postal. **Probado contra el de verdad en catorce ciudades el 30-dic**: propone la calle en trece, entre ellas Bilbao, San Sebastián, La Coruña, Palma y Vitoria. En Ibiza no salió la que se probó.

## 4 · Lo que decidió la IA, y se puede cambiar

1. **El aviso del mínimo va encima del total**, en ámbar. La maqueta dice que avisa y deja seguir, pero no dibuja el aviso.
2. **La cita del callejero**, «CartoCiudad · CC BY 4.0 scne.es», en pequeño debajo de las calles. No está en la maqueta, y es la única condición para usarlo.
3. **El mínimo mira lo que se pide**, sin contar el envío.
4. **Los − y + van de 0,50 € en 0,50 €** el envío y de 1,00 € en 1,00 € el mínimo. El primer toque pone 2,00 € y 10,00 €. Desde Tu carta online se puede poner cualquier importe.
5. **Quitar el envío no pide permiso**: es del local, no de la cocina. Queda apuntado quién lo quitó.
6. **Al pasar un pedido a una mesa, o al juntarlo con otro**, el envío no va: ya no hay viaje, o es uno solo.
7. **Los pedidos que ya estaban apuntados** al cambiar el precio del envío se quedan con el que se le dijo al cliente.

## 5 · El efecto rebote, mirado

- **Pedido listo, salir a repartir y entregar**: no se paran porque el envío «no esté mandado».
- **El cambio y el efectivo de quien reparte**: el total ya lleva el envío, así que lo que cobra y lo que trae cuadran solos.
- **Partir la cuenta por platos**: el envío se puede cobrar aparte, y conserva el IVA de todo el pedido, no el de lo que se paga con él.
- **Sin internet**: el ticket provisional lleva los mismos tipos que el de Estook.
- **Uber Eats y Glovo**: nada. Su envío lo cobran ellos.
- **Lo que se vende, los platos y las jornadas de Negocio**: el envío no sale entre los platos y el total de ventas no cambia de sitio.
- **La cocina, la barra y sus papeles**: no lo ven.
- **Tu carta online**: enseña y guarda lo mismo que antes. Cambiarlo en el TPV se ve allí.
