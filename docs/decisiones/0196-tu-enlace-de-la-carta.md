# 0196 · Tu enlace de la carta: cada local elige el suyo, y el de antes sigue valiendo

**Fecha:** 18 de diciembre de 2026
**Estado:** **construida en su rama** (`la-carta-online-tu-enlace`), con la **migración 0171**.
**Sale de:** la pregunta de Richi sobre la carta online ([0194](0194-la-carta-online.md)): «el enlace es el nombre
del restaurante, ¿y si dos restaurantes se llaman igual?». Y su respuesta: «si no tardas mucho, hazlo ahora».
**Cambia** lo que decía la [0047](0047-lo-que-se-ordena.md) del enlace de la carta («no cambia nunca»): ahora se puede
cambiar, y **el de antes sigue llevando a la carta**, así que un QR impreso nunca deja de funcionar.

## 1 · De dónde sale

El enlace de la carta (`estook.com/carta/ikatz`) lo pone Estook al crear el local, a partir de su nombre. **Nunca
se repite**: la base no deja que dos locales tengan el mismo, y si ya hay un «casa-pepe», el segundo recibe
`casa-pepe-2`. Funciona, pero `casa-pepe-2` no dice nada al cliente. Y hasta ahora **no se podía cambiar**, porque
va impreso en los QR de las mesas.

Las empresas del sector dejan elegir el enlace mientras esté libre (Instagram, Linktree, Shopify), y Shopify,
al cambiar el de una página, **deja el de antes llevando al nuevo**. Aquí se hace eso, y además el de antes **se
queda reservado para siempre**: el QR de la mesa no puede acabar nunca en la carta de otro local.

## 2 · Lo que se hizo

1. **«Cambiar el enlace»**, en Carta › Carta online › Tu enlace y tu QR › «QR», debajo de «Imprímelo una vez». Es
   un botón de texto, discreto, porque casi nadie lo cambia; **solo lo ve quien puede tocar los ajustes del
   local** (`app.ajustes`, el dueño o el encargado con ese permiso). No estaba en la maqueta: es un botón más
   dentro del desplegable del QR, y lo aprobado queda igual.
2. **Una hoja** con el campo «Tu enlace». Se escribe como se quiera («Casa Pepe Sevilla») y **sale como enlace**
   debajo (`estook.com/carta/casa-pepe-sevilla`): sin tildes ni eñes, en minúsculas y con guiones. Mientras se
   escribe, Estook mira si está libre en todo Estook y lo dice al momento («Libre: puedes quedártelo» o «Ese
   enlace ya lo usa otro local»). La nota: «El enlace de antes seguirá llevando a tu carta: los QR que ya tienes
   impresos siguen valiendo». Guardar, y listo.
3. **El de antes sigue valiendo** en las tres puertas que buscan el local por su enlace: **la carta del QR**, **lo
   agotado** (que la carta pregunta cada poco) y **la web de reservas**. Quien abre un enlace de antes ve la carta,
   y **la barra del navegador pasa al enlace nuevo** sin recargar: si la guarda o la comparte, se lleva el de hoy.
4. **Las reglas del enlace**: de 3 a 40 letras; solo letras, números y guiones, sin guion al principio ni al final.
   No vale «estook» ni las palabras de las páginas de Estook (admin, soporte, ayuda, api, app, www, carta,
   factura, reservar), para que nadie se haga pasar por Estook. **Como mucho, cinco cambios por local**, porque
   cada enlace de antes queda reservado para siempre; para más, se escribe a info@estook.com. Volver a uno suyo de
   antes sí se puede, y no gasta ninguno.
5. **El cambio queda apuntado** en el registro del local (quién, cuándo, de cuál a cuál).

## 3 · Cómo está hecho

- **La base (0171).** Una tabla nueva, `direccion_antigua_de_la_carta`: cada enlace que tuvo un local, con su
  local y su empresa. Con seguridad por filas: cada local ve los suyos; los escribe y los lee el sistema, porque
  hay que mirarlos en todo Estook. Y `direccion_libre_para_la_carta` (la que pone el enlace al crear un local),
  **copiada tal cual de la migración 0046, con una línea más**: también salta los enlaces de antes. Sin ella, si «Casa Pepe»
  pasa a `casa-pepe-madrid`, el próximo «Casa Pepe» recibiría `casa-pepe` y los QR de la primera llevarían a la
  carta del segundo.
- **El servidor.** `cambiar_el_enlace_de_la_carta` (con `app.ajustes`): mira las reglas, toma un candado para que
  dos locales no se queden a la vez con el mismo enlace, cambia el local con la seguridad de siempre (la política
  `local_edicion`) y guarda el de antes. `el_enlace_esta_libre` lo mira mientras se escribe. `laDireccionDeAhora`
  convierte un enlace de antes en el de hoy en las tres puertas.
- **Sin la 0171** (la API se puede desplegar antes, lección 225): todo funciona como hoy, y «Cambiar el enlace» dice
  «todavía no está abierto».
- **Las reglas del enlace** viven en el dominio (`comoEnlace` y `loQueLePasaAlEnlace`): las usan la pantalla y el
  servidor, así que dicen lo mismo.

## 4 · El efecto rebote: lo que lee el enlace

- **Lo buscan por el enlace** (y ahora entienden el de antes): `la_carta`, `los_agotados_de_la_carta` y todo lo de
  la web de reservas (`elLocalDeLaWeb`: la web, reservar, buscar tu reserva, cancelar y «Avísame»).
- **Solo lo enseñan** (y enseñan el de hoy, que es lo correcto): la sesión (`quien_soy`, con el QR y el cartel),
  las reservas del TPV, los correos de reservas, el panel de administración y la carta online. Después de
  cambiarlo, la pantalla vuelve a leer la sesión y el QR ya lleva el nuevo.
- **Los QR y carteles impresos** llevan el de antes: siguen llevando a la carta. Para que lleven el nuevo, se
  imprimen otra vez (lo dice la nota de la hoja).

## 5 · Y la letra de la Clásica

Richi, el 18-dic: «la letra está bien así, déjala así». Se queda **la del sistema** (0194, apartado 4, punto 9):
cerrado.
