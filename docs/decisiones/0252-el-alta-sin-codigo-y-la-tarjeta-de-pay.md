# 0252 · El alta del vendedor, sin código, y la tarjeta de Pay

**30 de diciembre de 2026.** Lo pidió Richi al usar el admin y la web. **Sin migración.** Lleva API, sin prisa: la pantalla nueva ya funciona con la de antes.

## 1 · Qué cambia

| Dónde                               | Antes                                                                                                        | Ahora                                                                                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Nuevo vendedor**, «Cómo cobra»    | Un interruptor, «Código sin descuento», que creaba solo su primer código                                     | Solo cómo cobra. **Ningún código nace solo**: se hace en su ficha, con «Generar su primer código», donde «Sin descuento» es la primera |
| **La tarjeta de Pay**, web y app    | «El TPV con los pagos con tarjeta ya dentro», «Lo pagado con tarjeta se apunta solo en la cuenta» y el APPCC | «El plan Pro, con los pagos con tarjeta integrados en Estook», y solo lo que añade: cobrar con tu teléfono Android, con Tap to Pay     |
| **El nombre corto de Pay**          | «Pagos incorporados»                                                                                         | «Pagos integrados»                                                                                                                     |
| **Las demás tarjetas**              | Contaban cómo funciona por dentro: «Haces una foto al albarán y la compra queda apuntada»                    | Dicen qué se ofrece, en corto: «Registro de compras con una foto del albarán»                                                          |
| **Los planes con Estook TPV**       | No decían en qué aparatos                                                                                    | «Compatible con Windows y Android», en Pro y en Pay                                                                                    |
| **El carrusel de los precios**, web | Las tarjetas de los lados, borrosas, y tardaban en aclararse al pasar                                        | Más pequeñas y apagadas, pero siempre nítidas                                                                                          |

## 2 · Qué decisiones cambia

- **La [0245](0245-el-admin-los-vendedores-y-lo-que-nos-queda.md) y la [0247](0247-los-codigos-y-el-descuento-general.md)**: el código sin descuento ya no se crea con el vendedor. Los que ya existen siguen igual.
- **La [0239](0239-el-appcc-para-sanidad.md)**: el APPCC se dice en Gestión, Esencial y Pro. En Pay lo dice «Todo lo de Pro», y sigue en los cuatro de la tabla de Precios.
- **La [0235](0235-elegir-plan-rehecha.md) sigue**: ni «cobras con Estook», ni «sin datáfono», ni una palabra de comisiones. El cobro es del restaurante.

## 3 · Lo que decidió la IA

1. **Dice «teléfono Android»**, porque en iPhone no se puede cobrar (0160).
2. **Las frases nuevas de las demás tarjetas**, con la norma que dio Richi: «la gente no sabe el contexto de la app, solo debe saber qué ofrecemos». Fuera también que la caja de Windows manda el cobro al teléfono: es cómo funciona.
3. **La pantalla del admin de antes no falla**: si pide el código, la API no lo rechaza y no lo crea.

## 4 · El efecto rebote, mirado

- Los textos de los planes los leen la web, «Elige tu plan» y la tabla de Precios: cambian los tres.
- La ficha de un vendedor sin códigos ya sabía decirlo, con su botón.
- El descuento de un código, la comisión y a quién se apunta cada cliente no cambian.
