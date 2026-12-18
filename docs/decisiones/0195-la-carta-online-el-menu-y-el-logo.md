# 0195 · La carta online: el menú del día aparte, el logo que se adapta y la foto en su sitio

**Fecha:** 18 de diciembre de 2026
**Estado:** **construida en su rama** (`la-carta-online-el-menu-y-el-logo`), **sin migración**.
**Sale de:** lo que vio Richi en la carta de IKATZ, ya en producción ([0194](0194-la-carta-online.md)).
**No cambia** lo aprobado de la [maqueta](../maquetas/la-carta-online.html): lo arregla y lo completa con lo que
pidió Richi.

## 1 · Lo que vio Richi (18-dic, la carta de IKATZ en el móvil)

1. **El menú del día salía en medio de la carta**, como una sección más: «una cosa es la carta y otra el menú del
   día». Y que se pueda **encender o apagar**.
2. **«Primeros» y «Segundos» no parecían títulos**: en la Clásica salían con la misma letra que los platos.
3. **El menú no se traducía al inglés**: su nombre seguía en castellano.
4. **El logo apaisado de IKATZ no cabía** en el círculo del logo: salía recortado («IKA»). «Que se adapte al logo».
5. **En la Desenfadada, al abrir un plato, la foto salía descolocada.**
6. Y preguntó si el **icono de la pestaña** del navegador puede ser **el logo del local**, y el de Estook si no lo
   tiene o no vale.

## 2 · Lo que se hizo

1. **La carta o el menú del día.** Encima de las categorías, **dos botones**: «La carta» y «Menú del día · 19 €».
   Al pulsar el menú, la carta se cambia por el menú, con su **nombre, su precio y lo que incluye** («Con pan y
   café») arriba, y **cada parte con su título** (PRIMEROS, SEGUNDOS, POSTRE) entre dos filetes, como un menú
   de verdad; el suplemento, al lado del plato; lo agotado, tachado. Los dos botones solo salen **si hoy hay
   menú y está encendido**. Es lo que eligió Richi entre las dos opciones («encima de las categorías»).
   - **El interruptor ya existía**, desde la 0194: Carta › Carta online › Qué se enseña › Más › «Menú del día».
     Apagado, el menú no llega al cliente (lo niega el servidor, no solo la pantalla).
   - En la **Clásica** y **De noche**, con el menú abierto, el título grande de arriba pasa a ser el nombre del
     menú («Menú del día»), y no se repite dentro.
   - Con el menú abierto no sale el botón de «Alérgenos y dietas»: el filtro es de la carta (los platos del menú
     no traen sus alérgenos a la carta del cliente).
2. **El inglés del menú.** Fogón traduce también **el nombre de cada menú** («Set menu»), igual que ya traducía
   sus partes y sus platos, y se corrige a mano en «La carta en inglés». **Sin migración**: la tabla de
   traducciones admite cualquier cosa.
3. **El logo que se adapta** (la regla de la [0083](0083-la-experiencia.md): «lo que suban es como se verá»).
   La carta mide el logo al cargarlo:
   - **casi cuadrado** (de 4:5 a 5:4): va en el marco de cada diseño, como hasta ahora (el círculo de la
     Desenfadada, el cuadrado redondeado de De noche y de la carta subida);
   - **apaisado o alto**, como el de IKATZ: sale **entero, sin recortar**, a su alto (64 px en la Desenfadada, 52 en
     la Clásica, 56 en la carta subida y 36 en De noche, que tiene poco sitio al lado del nombre). En **De
     noche**, sobre una placa clara: un logo oscuro sin fondo no se vería sobre el negro.
   - Mientras se mide no se ve, para que no salte de una forma a otra. Si no carga, las iniciales, como antes.
   - **Con fotos** no lleva logo: lleva la foto de portada, como en la maqueta.
4. **La foto al abrir un plato.** Las reglas que encajan la foto (llenar su hueco y centrarla) solo valían en
   «Con fotos»; en la Desenfadada, la Clásica y De noche, la foto grande salía a su tamaño y se repetía. Ahora la
   regla es común a los cuatro.
5. **El icono de la pestaña, el del local.** La carta del cliente pone el logo del local como icono de la
   pestaña **si carga y es casi cuadrado**. Uno apaisado se aplastaría en ese cuadradito de 16 px: entonces, y si
   no hay logo, se queda el de Estook.

## 3 · Lo que no cambia

La maqueta aprobada, los cuatro diseños, los precios de la sala, Para llevar, los botones y la pestaña Uber Eats.

## 4 · Lo que decidió la IA

1. **4:5 a 5:4 es «casi cuadrado»**: un logo de 500 × 420 cabe en el círculo sin perder nada que importe; uno de
   600 × 180 (como el de IKATZ), no.
2. Los altos del logo apaisado de cada diseño (64, 52, 56 y 36 px) y la placa clara de De noche.
3. **El favicon, solo con un logo casi cuadrado**: recortarlo o encajarlo en un cuadrado con bandas haría falta
   dibujarlo de nuevo en el navegador, y el almacén de las fotos no siempre lo permite.
4. Con el menú abierto, **el título grande de la Clásica y De noche es el nombre del menú**, y no se repite dentro.
5. El filtro de alérgenos se esconde con el menú abierto.
6. **Varios menús el mismo día** (poco común): un botón por menú, al lado de «La carta».

## 5 · Las pruebas

- En la base (`la-carta-online.prueba.ts`): el menú del día de hoy sale aparte de la carta, con sus partes, su
  nombre en inglés de Fogón («EN Menú del día»), y apagado no sale. **Vista fallar sin el arreglo.**
- En el dominio: la forma del logo (apaisado, alto, cuadrado, sin medidas).
- A mano, con los cuatro diseños y un logo apaisado y otro cuadrado, a 320 y 375 de ancho: nada se sale.
