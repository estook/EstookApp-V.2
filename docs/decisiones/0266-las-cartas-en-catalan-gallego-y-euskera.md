# 0266 · Las cartas, en catalán, gallego y euskera

**31 de diciembre de 2026.** Richi: «no necesito una persona que sepa catalán o euskera, que quede decente, compruébalo tú y listo, porque si no, no lo sacamos nunca». Hasta hoy, la [0262](0262-pedir-online-lo-decidido-y-donde-encaja.md) (apartado 5) y la [0265](0265-pedidos-online-parte-1.md) decían que un idioma no salía sin que lo repasara alguien que lo hable. **Esa regla se quita, también para la app y el TPV** ([0263](0263-los-idiomas-en-toda-la-aplicacion.md)). Sin migración: la base ya lo admitía todo. **Lleva la API.**

## 1 · Qué hay

| Dónde                                                   | Qué se ve                                                                                                                                                               |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Carta › Carta online › Qué se enseña › Cambiar**      | «Los idiomas de tu carta»: el castellano siempre, y catalán, gallego, euskera e inglés con su interruptor. Debajo de cada uno, «Revisar la traducción», como la maqueta |
| **La carta del QR**                                     | En el idioma del móvil del cliente, y se cambia arriba. Con dos, el «ES · EN» de siempre; con más, el idioma que se lee y la lista del móvil, como en la tienda         |
| **La tienda online**, el pedido y sus correos           | Lo mismo. A la cocina y al ticket les llega en castellano, como siempre                                                                                                 |
| **Los platos**                                          | Los traduce Fogón al poner el idioma, y cada hora lo nuevo. Lo que corrige el local no lo vuelve a tocar                                                                |
| **Las opciones de un plato** («El punto», «Poco hecho») | También, si el local vende online. Antes salían en castellano aunque se leyera en inglés                                                                                |
| **Los alérgenos**                                       | Con su nombre en cada idioma                                                                                                                                            |

**Lo que cuesta** no cambia: un crédito de Fogón cada 40 textos, por idioma. Lo que se repite («Poco hecho» en diez platos, o la misma croqueta en dos locales) se traduce una vez.

## 2 · Cómo se ha comprobado

No lo ha leído nadie que los hable de siempre, y eso se dice como es. Lo que se ha hecho en su lugar:

1. **Las frases fijas**, unas 160 por idioma, repasadas una a una. Se han corregido más de cincuenta: botones que en catalán van en imperativo, giros calcados del castellano y alguna falta.
2. **Los alérgenos, contra una fuente**, porque ahí un error es peligroso. El catalán, la guía de información alimentaria de la Agència de Salut Pública de Catalunya. El euskera, las páginas de salud del Gobierno Vasco y ELIKA. El gallego, los menús de comedores escolares. El reglamento europeo no existe en estos idiomas.
3. **Que quepan**: las cinco lenguas, en los cuatro diseños, a 320 de ancho, medidas por una prueba.
4. **A Fogón** se le dice la norma de cada idioma (IEC, RAG y Euskaltzaindia), con ejemplos de cartas de verdad, y que no quite ni añada nada.

**Si un cliente avisa de una frase**, se cambia en un minuto: están en dos ficheros, `frases-de-la-tienda.ts` y `carta-online/textos.ts`. Los platos los corrige cada local.

## 3 · Lo que decidió la IA

1. **El idioma de la zona se recomienda y no se pone solo.** La 0262 decía «ya marcado». Al local que ya tiene su carta le cambiaría lo que ve su cliente sin haberlo elegido. Sale «Recomendado en tu zona».
2. **A un móvil en catalán, gallego o euskera, en una carta que no lo tiene, le sale el castellano**, y no el inglés.
3. **En euskera, las horas van sueltas** («itxiera: 22:00»). Declinarlas bien depende de cómo se lee cada número.
4. **La tienda recuerda el idioma que elige el cliente** mientras no cierre la pestaña. Antes, al recargar volvía al de su móvil.
5. **Con la carta subida en PDF**, los idiomas de la tienda online se cambian ahí mismo, y el reloj también traduce sus platos. Antes no.
6. **Con más de diez locales, el reloj empieza cada hora por otros.** Iba siempre en el mismo orden, y los del final no habrían llegado nunca.
7. **Un cliente no se lleva su idioma a la cuenta**: en la caja, la cocina y el ticket no queda ni rastro.

## 4 · Lo que se ha mirado alrededor

- **Una app o una API de antes**: el inglés sigue donde estaba, y lo demás va aparte. Una app sin actualizar pone y quita el inglés sin llevarse los otros. Con la API de antes, la app nueva solo enseña el inglés.
- **La base sin la 0215**: la carta se guarda igual.
- **Lo que lee las opciones de un plato** (Uber Eats, el TPV, la cocina, el almacén) no cambia.
- **Una prueba del reparto** que rozaba los cinco segundos, y podía tumbar GitHub cualquier día, tarda ahora un instante y mira lo mismo.

## 5 · Lo que no va aquí

**La app y Estook TPV por dentro**, en esos idiomas: es la 0263, unas 14.000 frases por idioma, con su puesto casi al final del camino. No es por falta de quien lo repase: es que cada pantalla que cambie hasta entonces se traduciría cuatro veces.
