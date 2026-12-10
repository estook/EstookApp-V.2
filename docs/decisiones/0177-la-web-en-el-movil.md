# 0177 · La web en el móvil: la intro a su ritmo, todo a su tamaño

**Fecha:** 10 de diciembre de 2026
**Estado:** en `la-web-en-el-movil`, en su PR. Sin migración y sin tocar la API.
**Sale de:** Richi, 10-dic, con la 0176 ya publicada: diez cosas de la web, sobre todo en el móvil.
«Tiene que ser intuitivo, verse todo perfecto y fácil; ahora confunde mucho a la gente mayor.»
**Cambia:** la web de la [0174](0174-la-web-nueva.md). Se aparta de la maqueta aprobada en lo que pidió
Richi, y en nada más.

## 1 · La intro, por partes y a su ritmo

**Antes:** seguía al dedo. Deslizando fuerte se pasaba en un suspiro, y para verla bien había que
hacerlo «con mucho tacto».

**Ahora:**

- **La página se queda quieta mientras dura.** Cada deslizamiento, sea fuerte o suave, con el dedo,
  la rueda o el teclado, lleva a la parte siguiente: la primera frase, la segunda, la tercera, y el
  fuego hasta la portada. Cada parte se reproduce a su ritmo, siempre el mismo.
- Si alguien se queda mirando una frase, **a los 3 segundos sigue sola**. Así nadie se queda
  atascado.
- Una tanda de movimientos seguidos cuenta como un solo gesto: la inercia del panel táctil, o un
  dedo que sigue arrastrando, no se salta partes.
- Deslizando hacia arriba, vuelve a la parte anterior.
- Un salto grande hecho a propósito (la barra lateral, el tabulador hasta el pie o buscar en la
  página) no se bloquea: cierra la intro y deja la página donde se quería ir.
- **«Saltar la intro» ya no la corta.** La reproduce entera en unos 4 segundos y deja la portada
  lista.
- **«Desliza para encender», más grande en el móvil**, en una cápsula que se ve sobre el fuego.
- Al terminar, como antes, la intro se cierra y no se vuelve a ella al subir, salvo con «Ver la
  intro otra vez».

**Las frases nuevas.** Estook vende gestión y ahorro, no una cocina a tope:

1. «¿Sabes lo que pierdes en cada venta?»
2. «Mermas, descuadres y platos a pérdida.»
3. «Estook lo controla. Tú ahorras.»

Las tres son ciertas: las mermas, el cierre de caja y lo que cuesta cada plato (los escandallos)
están en la app.

## 2 · El ticket, con lo que de verdad lo hace distinto

«Un ticket de verdad» pasa a **«Directo a Hacienda.»**: «Con VERI*FACTU llega a la Agencia Tributaria
al cobrar, o va firmado con tu certificado. Y con un QR para pedir la factura.» Son los dos modos que
Estook tiene de verdad: [0127](0127-con-verifactu-sin-envio-o-fuera.md),
[0136](0136-t6-2-1-el-motor-y-el-ticket.md) y [0158](0158-t6-3-sin-envio.md).

## 3 · El iPhone, sin temblar

En la [0176](0176-el-contacto-con-formspree-la-web-quieta-en-el-movil-y-el-pago.md), Lenis pasó a
llevar también el dedo. En Android eso lo arregló; en el iPhone, la navaja siguió temblando.

**La causa más probable:** Safari coloca lo fijo (`position: sticky`) por su cuenta, y si el
desplazamiento lo mueve el código, lo fijo va un fotograma por detrás.

**Lo que se hace:** en el iPhone y el iPad desliza Safari, que lo lleva todo a la vez. Lo de la 0176
contra la barra del navegador se queda. Android, sin cambios.

**No se ha podido probar en un iPhone de verdad.** Lo comprueba Richi (pasos).

## 4 · Todo a su tamaño en el móvil

La intro, las muchas apps, la navaja y el pedido se quedan como estaban: a Richi le gustan. De ahí
para abajo, todo más recogido (`web.css`, el bloque «El móvil, a su tamaño»):

- **El menú desplegable:** de 34 a 24 px. Además, **la X de cerrar ya se cruza en el centro** (las
  tres rayas estaban más separadas de lo que medía su giro).
- **Los títulos:** 29 px los de sección y 36 px los de página, con menos hueco entre secciones.
- **«Y además»:** las tarjetas, de lado, deslizando con el dedo, en lugar de una larga columna.
- **Fogón:** sus cuatro cosas, de dos en dos.
- **Precios:** la tarjeta del plan y el precio, más pequeños, y el carrusel más bajo.
- **Las preguntas y Descargas:** tarjetas más compactas, sin huecos vacíos.
- **«Donde tú quieras», fuera en el móvil.** En el ordenador se queda. Lo de sin internet lo cuenta
  «¿Y si se va internet?», en las preguntas.

**El inicio en el móvil pasa de unos 18.300 px de alto a unos 12.900**: casi un tercio menos de
deslizar.

## 5 · El pedido, más corto, y «Se va internet» solo

- **«Un pedido, de principio a fin»** pide menos recorrido: en el móvil, de 400 a 270 pantallas de
  cada cien (`vh`); en el ordenador, de 720 a 580.
- **«Se va internet» se enciende solo** al bajar por «Donde tú quieras», y se apaga al subir. Si
  alguien toca el interruptor, manda él.
