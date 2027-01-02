# 0280 · El logo del local en el ticket

**2 de enero de 2027.** Lo último de la fila 1 del camino, como la [maqueta](../maquetas/lo-que-se-informa.html) que aprobó Richi y como dicen la [0277](0277-sin-modo-sin-declarar-el-sii-y-el-logo-del-ticket.md), 3, y la [0278](0278-lo-que-se-informa-corto.md). **Con la migración 0220, con la API y con la caja 1.20.0.**

## 1 · Lo que queda hecho

- **Ajustes › Datos y marca › Logo en el ticket**, para quien lleva los Ajustes del TPV y con un plan con Estook TPV. Un ticket de ejemplo que cambia al momento, el tamaño (pequeño, mediano o grande), el sitio (arriba o al final) y «Probarlo» en la impresora.
- **Sale en el ticket y en la factura.** El QR de Hacienda va siempre el primero (Orden HAC/1177/2024), y los datos del local no se mueven.
- **Si una impresora no puede, se dice antes de guardar**, con su nombre.
- **Sin logo subido**, se dice y se lleva a subirlo. Es el mismo de «Logo y color».

## 2 · Cómo no retrasa nunca un ticket

1. **El ticket no lleva el logo: lleva dónde puede ir.** Ni al cobrar ni al componerlo se pregunta por él.
2. **Los puntos se hacen una vez, en Ajustes**, ya en blanco y negro y para los dos papeles (80 y 58 mm).
3. **La caja los baja con su cola y los guarda en su disco.** Dice qué versión tiene, y solo baja otra si ha cambiado. Sin internet también sale.
4. **Si algo falla, el ticket sale sin logo.** El disco roto, unos puntos que no cuadran o la base sin migrar están probados uno a uno.
5. **Una caja de antes de la 1.20.0** no sabe de logos: imprime el ticket como hasta hoy.

## 3 · Lo que ha decidido la IA

1. **El justificante sin internet también lo lleva.** Es lo que se da en lugar del ticket. La cuenta, la cocina y las devoluciones, no.
2. **Una impresora que no pasó la prueba de las letras sale sin logo**, y se dice. Son las añadidas antes de la caja 1.10.0. Mandarle una imagen a una que no las entiende saca un metro de símbolos.
3. **Un logo blanco sale en silueta**, en negro. Si en negro no queda nada, se dice y no se deja poner.
4. **Al cambiar el logo del local, cambia el del ticket**, con su tamaño y su sitio, si quien lo cambia lleva los Ajustes del TPV. Si no, la fila dice que sale el de antes.
5. **«Probarlo» imprime un papel que dice que no es un ticket**: nada que se pueda confundir con uno.
6. **«Logo y color» decía que el logo salía en el ticket, y no era verdad.** Ahora lo dice solo si está puesto.

## 4 · Lo que se ha mirado alrededor

- **Quién compone un ticket**: la API, la caja sin internet y el justificante. Los tres marcan el mismo sitio, porque usan las mismas piezas.
- **Reimprimir** un ticket de antes: sale como se emitió, sin logo. Su papel ya estaba hecho.
- **Sin logo, el papel es byte a byte el de siempre**: hay prueba, en ESC/POS.
- **La caja que se vincula a otro local** no imprime el logo del anterior.
- **El orden al publicarlo**: la caja, la última. Si se publicara antes que la API, imprime igual: la de antes no conoce lo que le pregunta la 1.20.0, y la caja se lo pide como siempre.

## 5 · Lo que falta por ver

**[con la de verdad]**: cómo queda en el papel de una impresora. Se ha comprobado lo que se le manda y, en las que dibujan, la imagen entera con el programa de la caja. Lo prueba Richi en la 150.
