# 0194 · La carta online: lo que abre el QR, con sus cuatro diseños

**Fecha:** 18 de diciembre de 2026
**Estado:** **en producción** (#294, la 0170 migrada y la API desplegada; comprobado el 18-dic), igual que la
maqueta aprobada. Lo que vio Richi en IKATZ, en la [0195](0195-la-carta-online-el-menu-y-el-logo.md).
**Sale de:** la [0185](0185-el-iva-de-cada-plato-las-bebidas-y-la-carta-online.md), apartado 6 (la entrega 3),
adelantada de M12; el puesto 3 del orden de la [0190](0190-la-carta-en-su-sitio-y-a-domicilio.md).
**Su maqueta:** [`la-carta-online.html`](../maquetas/la-carta-online.html), con la segunda vuelta del 18-dic.
**Encaja con** la pestaña Uber Eats de Carta online ([0192](0192-m29-2-uber-eats-en-carta-online.md)), que no cambia.

## 1 · Lo que pasaba

`estook.com/carta/<local>` enseñaba la carta que subió el local (PDF o fotos) o «La carta, muy pronto aquí».
La carta que el local ya lleva en Estook (sus platos, precios y alérgenos) no se podía enseñar a sus clientes.

## 2 · Lo que dijo Richi (18-dic)

1. **Los precios, siempre los de la sala**: la carta online es para verla, con información, no para pedir.
2. **Para llevar se enciende o se apaga**, con el envío a domicilio y el pedido mínimo (por ejemplo, 2 € y
   20 €), **en pequeño al final de la carta**. Es lo del propio local con sus repartidores: **Uber y Glovo ponen
   lo suyo aparte**.
3. **El inglés ahora**, solo de esta carta; toda la app en otros idiomas, más adelante.
4. **Lo que no esté dibujado se explica antes o va a la maqueta**: la segunda vuelta de la maqueta lo dibujó.
5. Aprobada: «me gusta todo, dale duro». Preguntó si en el móvil «Ver tu carta» enseña la vista previa: **sí**,
   a pantalla completa, tal cual la verá el cliente y con el diseño elegido.

## 3 · Cómo queda

### 3.1 · Carta › Carta online (la app)

- **Tu enlace y tu QR**, compacta: el QR pequeño, la dirección, «Copiar» y «QR». Dentro de «QR», lo de siempre:
  el QR grande, «Imprimir el cartel», «SVG para la imprenta» y «PNG».
- **Qué se enseña**: «El QR abre» la carta de Estook o la que subiste (la de Ajustes › Tu local, que vive aquí
  desde la 0190). De la de Estook, cada sección de Comida y cada tipo de Bebidas con su interruptor, y el Menú
  del día, los alérgenos, lo agotado en vivo y otros idiomas (con «Inglés · Revisar»).
- **Los botones**, cada uno con su interruptor: Reservar mesa (solo con las reservas encendidas), Alérgenos y
  dietas, Llamar y Su web (los de Ajustes › Tu local). Y **Para llevar**, con el envío y el mínimo.
- **Diseño**: Desenfadada, Con fotos, Clásica y De noche. Cada cambio se guarda al momento.
- **En el ordenador**, a la derecha, el teléfono con la carta tal cual. **En el móvil**, «Qué se enseña» y «Los
  botones» plegados, y «Ver tu carta» la abre a pantalla completa.
- **La carta en inglés**: una hoja con el castellano y el inglés de cada texto; lo que corriges tú, Fogón ya no
  lo toca. Quien no lleva la carta (`app.carta`) ve lo de antes: el QR y la carta subida.

### 3.2 · La carta del cliente (`estook.com/carta/<local>`)

- Los cuatro diseños de la maqueta, con el logo, el color de marca, el horario de hoy y la nota de Google.
- **El idioma del móvil** (ES · EN para cambiarlo), **lo agotado apagado al momento** (se pregunta cada
  20 segundos y al volver a la pestaña, sin leer la carta entera) y el filtro de alérgenos y dietas.
- El plato abierto con su foto, su descripción y sus alérgenos; sin foto, como una hoja desde abajo.
- **Para Google**, los datos del restaurante y su carta (`Restaurant` con su `Menu`, en JSON-LD).

### 3.3 · La base y la API

- **La 0170**: `estook.carta_online` (lo que elige cada local, con seguridad por filas) y
  `traduccion.del_texto` (el castellano del que salió cada traducción).
- **La API**: `la_carta_online`, `guardar_la_carta_online`, `corregir_el_ingles`, `traducir_la_carta` y
  `los_agotados_de_la_carta`; `la_carta` trae la carta online sin nada de dentro (ni costes, ni recetas).
- **Sin la 0170 todo sigue como antes** (la API puede desplegarse primero, lección 225).

## 4 · Lo que decidió la IA, para que Richi lo mire

1. **La carta pública se lee como quien lleva la carta** del local, y solo sale lo que se enseña.
2. **El horario de hoy sale de Google** (el de la ficha del local); sin él, no se dice nada.
3. **Lo más pedido**: los 3 primeros de cada sección en los últimos 28 días. **Los menús**: solo los de hoy.
4. **Los ids que salen en la carta son públicos** (no dicen nada de dentro), para preguntar lo agotado.
5. **«Guardar» en el inglés da por bueno lo que se ve**; Fogón gasta **un crédito por cada 40 textos**, y el
   reloj traduce lo nuevo **cada hora**.
6. **Una sección es de beber** si lo dice su tipo; si no lo dice, si lo son la mayoría de sus platos: «Cervezas»
   recién creada ya va con las bebidas (en De noche salía con la comida; con su prueba).
7. **El plato sin foto se abre como una hoja** desde abajo, sin un hueco vacío.
8. **Sin alérgenos apuntados**, la carta dice «No tiene alérgenos apuntados. Si tienes una alergia, pregunta al
   personal.», y no «no lleva ninguno»: eso solo lo puede afirmar el local.
9. **La letra de la Clásica**: la del sistema que se le parece (Palatino o Georgia), sin descargar ninguna.
   **Richi, el 18-dic: «la letra está bien así, déjala así»**: se queda la del sistema ([0196](0196-tu-enlace-de-la-carta.md), apartado 5).
10. **«Ver tu carta» en el móvil**, con una barra arriba «Así la ve tu cliente» y «Cerrar», que no tapa el ES · EN.
11. **El QR compacto**, y lo de imprimir y bajar dentro de «QR», como la maqueta, sin quitar nada.
12. **El nombre del local es el título de la carta** (h1), en los cuatro diseños: lo leen el lector de pantalla
    y Google.
13. **Si el QR abre «la que subiste» y se quita**, enseña la de Estook, en la carta y en la vista previa.
