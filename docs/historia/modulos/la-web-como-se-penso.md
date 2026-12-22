# La web, como se pensó al principio

> Era la parte C del [Plan](../../maestros/Estook-Plan-de-Desarrollo.md) hasta el 22-dic-2026
> ([0201](../../decisiones/0201-el-camino-hasta-vender.md)). **No manda**: la web de hoy es la de la maqueta que aprobó Richi
> ([0174](../../decisiones/0174-la-web-nueva.md)), y lo que hay está en [`web-publica.md`](../../web-publica.md).

## La parte C

Aplicación aparte (`apps/web`), renderizada en servidor para posicionar. Comparte marca con la app y **nada más**: ni sesión, ni datos, ni base de datos.

### C1 · Tono

Serio y directo. Se le habla a alguien que lleva veinte años con un bar y no tiene tiempo. Se explica qué hace, en qué ayuda y por qué ahorra tiempo y dinero, **con números cuando los hay**.

**Prohibido:** signos de exclamación, «revoluciona», «el futuro de», «potencia», «lleva tu negocio al siguiente nivel», contadores de clientes inventados, testimonios falsos, cuentas atrás, chat emergente a los tres segundos y repetir la misma idea en tres secciones. **Cada sección dice algo nuevo.**

### C2 · Estructura de la portada

1. **Encabezado.** Titular en una línea: _La gestión de tu restaurante, en una sola aplicación._ Dos botones: «Crear cuenta» —«Empezar la prueba» cuando hay oferta (0042)— y «Ver cómo funciona».
2. **El problema, con números.** Tres datos honestos y verificables. Sin dramatismo.
3. **La bifurcación.** Dos tarjetas: _Tengo un local_ / _Tengo varios locales_.
4. **Las siete apps.** Rejilla con icono, nombre y una frase. Al pasar el ratón, captura.
5. **Cómo se conecta con tu TPV.** El bloque que más dudas resuelve, y **arriba, no abajo**: no cambias de TPV, sigues cobrando como siempre.
6. **Los documentos.** Muestras reales que se abren a tamaño completo. **Es el bloque que más convierte**, porque es lo único tangible.
7. **Fogón.** Tres avisos reales de ejemplo, y la frase que lo resume: propone, nunca decide.
8. **En qué se nota.** Cuatro bloques cortos con el beneficio y su porqué.
9. **Precios**, resumidos, con enlace a la página completa. **Con el precio a la vista**, que es donde la competencia no está.
10. **Preguntas frecuentes**, las diez de verdad.
11. **Cierre** con el mismo botón del principio.

### C3 · El resto del sitio

`/un-local` · `/cadenas` · una página por app (ocho) · `/tpv` con la lista de compatibilidad · `/integraciones` · `/carta-digital` · `/fogon` · `/documentos` · `/precios` · `/comparativa` · `/para-gestorias` · casos por tipo de local · `/ayuda` (público, y posiciona) · `/blog` · legales · `/estado` · `/registro` · `/entrar`.

### C4 · Efectos de desplazamiento

Discretos y con propósito. **Nada de elementos que se persiguen por la pantalla.**

Aparición al entrar en pantalla (opacidad de 0 a 1 y 16 px de subida, 400 ms, escalonado de 60 ms, una sola vez) · cabecera transparente arriba y con sombra al bajar 80 px · paralaje muy leve en la imagen del encabezado, 8 % y ni un píxel más · rejilla de apps con elevación de 4 px al pasar el ratón · cifras que cuentan desde cero una sola vez · muestras de documento que se abren a pantalla completa.

`prefers-reduced-motion`: todo aparece sin desplazamiento y sin paralaje.

### C5 · Imágenes y recursos

**Nada de imágenes de banco con gente sonriendo señalando un portátil.**

Procedimiento obligatorio, una sola vez: descargar de Unsplash o Pexels (licencia libre, uso comercial) → guardar el original en `originales/` → convertir a WebP en tres anchos (480, 960, 1600) con calidad 78 → anotar autor, licencia y origen en `creditos.json` → servir con `<picture>`, `srcset`, `loading="lazy"` y `width`/`height` puestos.

**Ninguna cara identificable en primer plano**, para no depender de cesiones de imagen.

Las capturas de la app se hacen desde el entorno de demostración, con el restaurante ficticio, a 2× y recortadas con margen. **Nunca con datos de un cliente real.**

### C6 · Posicionamiento y rendimiento

Una página por app, por tipo de local y por caso de uso, cada una con su título y su descripción escritos a mano · datos estructurados · sitemap y canónicas · el centro de ayuda público, que resuelve y posiciona · la carta digital de cada cliente enlaza a Estook, lo que genera enlaces reales · medición propia, agregada y sin identificar a nadie, para **no necesitar banner de cookies** · objetivo de carga por debajo de 1,5 s en 4G.
