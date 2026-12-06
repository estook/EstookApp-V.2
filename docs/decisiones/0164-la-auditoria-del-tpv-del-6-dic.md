# 0164 · La auditoría del TPV del 6-dic

**Fecha:** 6 de diciembre de 2026
**Estado:** la primera parte, en `la-auditoria-del-tpv`. El modelo de los aparatos (sección 4) y la
auditoría de todo (sección 5), por contestar.
**Sale de:** Richi, tras la #245: «siento que este rediseño se ha cargado muchas cosas… vamos a
realizar una auditoría de todo», con dos capturas (la sala en el móvil y Cobrar › Dividir).

## 1 · Lo que preguntó Richi y lo que hay

1. **«Descarga la caja para Windows» en el móvil.** La captura era Chrome de un PC con Windows, con
   la ventana estrecha: la franja sale en la caja web de un PC con Windows, y eso era. En un móvil
   Android no sale nunca (mira el sistema, no el ancho). Lo que no cuadraba era el diseño: con la
   ventana estrecha, el TPV se pone como en un móvil (sección 4).
2. **¿Distingue la app cada aparato?** A medias. Sabe **qué hace** (caja, comandero, cocina o barra,
   elegido al vincularlo), **qué sistema lleva** (Android, iPhone, Windows: lo dice en su latido,
   «Android · comandero») y si es **el programa de la caja para Windows**. Pero **cómo se coloca la pantalla lo
   decide el ancho de la ventana**: por debajo de 768 px, móvil; hasta 1023, tablet; desde 1024, PC.
   El programa de Windows no deja la ventana por debajo de 1024 × 640, así que nunca pasa a móvil; en
   Chrome sí.
3. **Cobrar a partes te sacaba de la cuenta.** Cada parte cobrada abría la pantalla del ✓ y había que
   volver a «Seguir cobrando». Arreglado (sección 2). **Lo legal ya estaba bien**: cada parte es su
   ticket (factura simplificada), con la línea «Servicio de restauración · Mesa 3 · parte 1 de 3», y
   «Cuenta» imprime la cuenta entera, que no es un documento fiscal. En el comandero, el efectivo de
   una parte se deja para la caja (0145), como siempre.

## 2 · Lo que se arregla en esta entrega

- **Dividir no te saca**: una parte (o unos platos) que no es la última se confirma arriba, en verde,
  con su ticket y lo que queda («Cobrado · ticket T-…-000005 · Queda 32,00 €», con «Factura»). La
  pantalla del ✓ sale con el último cobro, o si hay cambio que dar.
- **Cobrar lo último desde dentro de la mesa** tapaba el ✓ con «Mesa 6 ya no está abierta»: la mesa
  se cerraba antes de tocar «Listo». **Venía de antes del rediseño.** Ahora la mesa espera a «Listo».
- **Los avisos del aparato, en un solo sitio y de cristal**: sin internet, la caja de centro (el
  permiso de Chrome, ir con datos), el permiso de Windows y descargar la caja. Antes salían solo en la
  sala, tres de ellos con el aspecto de antes. Ahora van **debajo de la barra de arriba en todas las
  pantallas** (sala, venta rápida, Para llevar, Tickets, la caja, Reservas, Fichar y Agotados), todos
  iguales (`LaFranja`). Descargar la caja no sale en Ajustes, que tiene su propio botón.
- El número del ticket ya no se parte por el guion en el móvil.

## 3 · Lo que el rediseño quitó o cambió

Se compararon los textos de todas las pantallas del TPV antes del rediseño (#237) y ahora. De los 52
que ya no están, **ninguno es algo que se hiciera y ya no se haga**: o cambió de sitio («Para cobrar»
está en «Ahora»; «Fichados ahora», en la tarjeta «Han fichado»), o cambió de nombre («Todo junto» es
«Marcha y pasa», 0163), o lo pidió Richi («Aquí | Llevar» es «Para llevar»). Lo que sí estaba roto
salió al usarlo: lo de la sección 2. Esto mira las pantallas, no los cálculos: eso va en la sección 5.

## 4 · Propuesta: que cada aparato diga lo que es (por contestar)

Hoy el ancho manda; para lo que viene (Estook TPV para Android con Pay, los móviles de cobro de
Tapaya) hace falta que **cada aparato sepa lo que es**, elegido al vincularlo, como ya pasa con la
función:

| Aparato                       | Hace         | Forma           | Cobra con tarjeta |
| ----------------------------- | ------------ | --------------- | ----------------- |
| TPV Android (con Pay)         | caja         | tablet          | sí, con Tapaya    |
| TPV Windows                   | caja         | PC              | datáfono aparte   |
| Comandero Android             | comandero    | móvil           | no                |
| Comandero tablet              | comandero    | tablet          | no                |
| Móvil de cobro (Pay)          | comandero    | móvil           | sí, con Tapaya    |
| Pantalla de cocina o de barra | cocina/barra | tablet o grande | no                |

**Lo que cambiaría**: la caja va siempre con el diseño de caja (en Chrome, si la ventana es estrecha,
el de tablet, nunca el de móvil); el comandero, con el de su forma; la cocina y la barra, con su
pantalla, que crece en las grandes. El ancho solo ajusta dentro de cada uno. Lleva una migración
(la forma y si cobra con tarjeta, en el aparato) y una pregunta más al vincular.

## 5 · La auditoría de todo (por contestar)

Por áreas, una entrega cada una, como la Auditoría 3: (1) cobros y facturación, (2) escandallos,
stock y food cost, (3) roles y permisos, (4) seguridad de la base y de la API, (5) aparatos y
versiones (Android, Windows, web, cocina, barra, Pay), (6) lo que se conecta con Estook y (7) los
documentos contra el código.
