# 0264 · Los logos de Uber Eats y Glovo, los de verdad

**31 de diciembre de 2026.** Pedido por Richi al ver la maqueta de los pedidos online: «usa logos reales de Uber Eats y Glovo, que te adjunto, en todos los sitios donde salgan, TPV y app». **Sin migración y sin API**: solo pantallas.

## 1 · Qué había

Letras que se les parecían, escritas en seis sitios por separado: el cuadro negro con «Uber Eats», el amarillo con una «g», una «U» suelta en la pestaña de la Carta. En Delivery y en las salidas del almacén ni eso: una moto, la misma para los dos.

## 2 · Qué hay ahora

**Una sola pieza, `LogoDePlataforma`** (`packages/ui`), con los dos logos que dio Richi. La usan la app y la caja:

| Dónde          | Dónde sale                                                                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Estook TPV** | Para llevar entero: lo nuevo, el talón de cada pedido, su ventana, los entregados y la tienda; el pedido cancelado; Ajustes › Integraciones y sus ventanas     |
| **Estook**     | Carta online (la pestaña, la subida y sus ventanas); Servicio › Delivery, en cada canal y en cada pedido; Almacén, en lo que ha salido; Ajustes, al conectarlo |

- **El dibujo y los colores no se tocan.** Solo se recorta el fondo liso de alrededor: a 24 puntos se comía el nombre.
- **En el talón va sin su cuadro**, porque el talón ya es de su color. El amarillo de Glovo pasa a ser el de su logo (`#ffce14`), también en el código que se canta.
- **Se guardan al instalar**: sin internet, los pedidos siguen llevando su logo. Son 22 KB los dos.
- **Just Eat se queda dibujado**: sale solo como «Próximamente» y no hay original. Cuando lo haya, es cambiar un fichero.

## 3 · Lo que se queda con palabras, y por qué

- **La cocina**: «PEDIDO CANCELADO · UBER EATS» se lee de lejos, y la cocina no se toca.
- **Los tickets y las comandas de papel**: la impresora es de un solo color.
- **La campana**: su dibujo dice qué pasa (un pedido cancelado), no de quién es; el nombre va al lado.
- **Negocio y Cobros**, donde los dos van juntos en una misma cifra («Uber Eats y Glovo»).

## 4 · Que no vuelva a pasar

Una prueba (`herramientas/logos-de-las-plataformas.prueba.ts`) vigila tres cosas: que la app y la caja lleven el mismo fichero, que se guarde para cuando no hay internet, y que nadie los vuelva a escribir con letras. Los originales están en [`packages/ui/marca`](../../packages/ui/marca/LEEME.md); si cambian, se sustituyen ahí y se ejecuta `node herramientas/logos-de-las-plataformas.mjs`.
