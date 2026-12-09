# La web pública · `estook.com`

> **Cómo está (16 de septiembre de 2026; el plan de la de verdad, 2 de diciembre):** una **portada básica**, a propósito
> ([0042](decisiones/0042-registro-abierto-google-y-la-oferta.md)). Existe para que desde
> `estook.com` se pueda **crear cuenta** y **entrar**. La de verdad es la Parte C del
> Plan, y se hace después.

## Lo que hay

| Página      | Dirección                 | Qué tiene                                                   |
| ----------- | ------------------------- | ----------------------------------------------------------- |
| La portada  | `estook.com/`             | Una frase, **Crear cuenta**, **Iniciar sesión**, tres cosas |
| Privacidad  | `estook.com/privacidad/`  | La política de privacidad, básica                           |
| Condiciones | `estook.com/condiciones/` | Las condiciones de uso, básicas                             |

Arriba en todas: el logo (a la portada), **Iniciar sesión** y **Crear cuenta** (este se
esconde en el móvil, porque en la portada ya está en grande). Abajo: Privacidad y
Condiciones.

**Los dos accesos:**

- **Crear cuenta** → `estook.com/app/#/crear-cuenta`. Nombre del negocio, aceptar las
  condiciones, y Google o correo con código.
- **Iniciar sesión** → `estook.com/app/`. Google, contraseña o PIN, y «¿No tienes cuenta?».

**La oferta:** si está encendida en **admin → Oferta**, la portada dice «Prueba N días
gratis» (la prueba pide tarjeta, 0048) y el botón pasa a «Empezar la prueba». Lo pregunta a la API
(`como_se_entra`) al abrir; si la API no contesta, **no se anuncia nada** y la portada
se pinta igual.

## Dónde está el código

| Qué                       | Fichero                                              |
| ------------------------- | ---------------------------------------------------- |
| La portada                | `apps/web/src/Portada.tsx`                           |
| El marco (cabecera y pie) | `apps/web/src/Marco.tsx`                             |
| Privacidad y condiciones  | `apps/web/src/Privacidad.tsx`, `Condiciones.tsx`     |
| El titular y la versión   | `apps/web/src/Legal.tsx`                             |
| Las tres páginas          | `apps/web/index.html`, `privacidad/`, `condiciones/` |

Cada página tiene **su HTML** (`vite.config.ts`, `rollupOptions.input`): así
`estook.com/privacidad/` existe de verdad, y Google la encuentra cuando revise la app.

**Una trampa de Windows:** no pueden convivir `privacidad.tsx` y `Privacidad.tsx` en la
misma carpeta —Windows no distingue mayúsculas y uno pisa al otro—. Por eso las entradas
de cada página están en `src/paginas/`.

## Lo legal · lo que falta

- **El titular:** razón social, NIF y domicilio. Mientras no estén, se enseña el nombre
  comercial y el correo de contacto, **sin inventar nada**. Se rellenan en
  `TITULAR`, dentro de `Legal.tsx`, y se cambia `VERSION_DE_LOS_TEXTOS`.
- **Una revisión de alguien que sepa**, antes de crecer.
- **Stripe** se añadirá a la lista de proveedores de la privacidad cuando se conecte (E2).

## La web de verdad · el plan (Richi, 2-dic-2026)

**Cuándo:** **antes que lo demás, en cuanto salga la caja 1.10.0** (Richi, 9-dic, [0172](decisiones/0172-la-web-primero-el-aviso-de-version-y-sin-internet.md)); antes iba detrás de Estook Pay · 2. Es la parte de
la web de M26, adelantada; el antiabuso y las facturas de la cuota se quedan en M26. Va antes
porque ya hay cosas que apuntan a ella: el «Más información» y el «Ver tarifas» de Pay, la
ficha de Estook TPV en Google Play (T8), que pide una política de privacidad publicada, y
Uber Eats (M29), que pide su dirección. **Primero las maquetas**, como siempre, y luego el
código.

**Lo que pide Richi:** una web de SaaS de verdad, para que la gente se informe y **compre su
plan sola**. Un diseño increíble y avanzado, viva (iconos, animaciones, imágenes y «motion
graphics» donde ayuden), **nada de diseño típico de IA**, todo ordenado como lo hacen las
empresas de software, y **muy buen SEO**, que es lo más importante.

### El menú: cuatro entradas y dos botones (Richi, 2-dic: «15 páginas en el menú, estás loco»; 3-dic: «y Inicio, claro»)

Como las empresas de software serias, **el menú de arriba es corto**:

| En el menú                                             | Qué abre                                                                                                                          |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| **Inicio** (y el logo)                                 | El resumen de todo: qué es Estook, las cinco áreas, el TPV y Pay, cifras, planes en corto y las llamadas a lo demás               |
| **Funciones**                                          | Un desplegable con las cinco áreas (abajo), cada una con su icono y una línea. **Estook TPV y Estook Pay van dentro**, en «Vende» |
| **Precios**                                            | Los tres planes en pestañas                                                                                                       |
| **Contacto**                                           | El formulario                                                                                                                     |
| **Entrar** (botón suave) y **Empezar** (botón naranja) | La app                                                                                                                            |

**Lo demás no va en el menú**: existe como página (Google la encuentra y la enseña) y se
llega desde **las llamadas del Inicio** («Mira qué aparatos valen», «Calcula tu escandallo
gratis», «¿Tienes un bar? Así te ayuda Estook»), desde dentro de otras páginas (las tarifas,
desde Precios y desde Estook Pay) y desde **el pie de página**, ordenado en columnas.

### Todas las páginas, y cómo se llega a cada una

| Página                    | Dirección             | Cómo se llega                                            | Para qué                                                                                                                                                                                                                        |
| ------------------------- | --------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Inicio**                | `/`                   | **Menú**, Inicio, y el logo                              | Qué es Estook, para quién y por qué, en cinco segundos; el producto moviéndose de verdad, las cinco áreas, cifras y los planes en corto                                                                                         |
| **Cada área**             | `/funciones/<área>`   | **Menú**, Funciones                                      | Qué problema resuelve, cómo se ve y cada función con su icono                                                                                                                                                                   |
| **Estook TPV**            | `/tpv`                | **Menú**, Funciones › Vende                              | El TPV entero, con la facturación                                                                                                                                                                                               |
| **Estook Pay**            | `/pay`                | **Menú**, Funciones › Vende                              | Cobrar con tarjeta con el teléfono Android                                                                                                                                                                                      |
| **Precios**               | `/precios`            | **Menú**                                                 | Los tres planes en pestañas: qué es, qué ofrece, aparatos, mes o año, desde tres locales, la tabla comparada y las preguntas. **El «Más información» de Pay lleva aquí** (`/precios#pay`); cada plan, a crear la cuenta y pagar |
| **Contacto**              | `/contacto`           | **Menú**                                                 | Formulario a `info@estook.com`                                                                                                                                                                                                  |
| **Aparatos compatibles**  | `/aparatos`           | Inicio, Precios, Estook Pay y el pie                     | Qué teléfonos, tablets, TPV Android, ordenadores e impresoras valen                                                                                                                                                             |
| **Tarifas de los cobros** | `/tarifas-de-pago`    | Estook Pay, Precios, la letra pequeña de la app y el pie | Las comisiones de las tarjetas, con su ejemplo                                                                                                                                                                                  |
| **Para quién**            | `/para/<tipo>`        | Inicio y el pie                                          | Bares, restaurantes, cafeterías y grupos: lo mismo contado para cada uno                                                                                                                                                        |
| **Preguntas frecuentes**  | `/preguntas`          | Precios y el pie                                         | Por tema: empezar, pagos, datos, aparatos, Hacienda                                                                                                                                                                             |
| **Blog**                  | `/blog`               | Inicio y el pie                                          | Artículos útiles; lo que más visitas trae de Google                                                                                                                                                                             |
| **Herramientas gratis**   | `/herramientas/<una>` | Inicio, el blog y el pie                                 | Calculadora de escandallo y de food cost, sin cuenta                                                                                                                                                                            |
| **Sobre Estook**          | `/sobre-estook`       | El pie                                                   | Quién lo hace y por qué                                                                                                                                                                                                         |

**Los textos legales** (en el pie, todos): aviso legal, privacidad, condiciones de uso,
**condiciones del servicio de pagos** (quién procesa los cobros: Tapaya s.r.o.), cookies,
**el contrato de encargado del tratamiento** (ya hay borrador en `docs/legal/`) y **la
declaración responsable del sistema de facturación** (la pide la ley a quien produce un
sistema como Estook TPV). **Piden la empresa constituida** (razón social, NIF y domicilio) y
la revisión del asesor antes de vender.

### Las funciones, en cinco áreas (no sueltas)

Así se cuentan en Inicio, en Funciones y en cada página de área. **Solo se anuncia lo que
existe el día que se publica**; lo que no esté hecho sale como «Próximamente» o no sale.

| Área                                      | Lo que se cuenta                                                                                                                                                                                                                                            |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Vende** (Estook TPV y Pay)              | La sala dibujada, comandero en el móvil, la cocina y la barra en pantalla, la caja de Windows, cobrar en la mesa, **cobrar con tarjeta con el teléfono Android**, facturas con VERI\*FACTU, sigue sin internet, reservas sobre el plano                     |
| **Controla el coste** (Almacén y Carta)   | Inventario, pedidos a proveedores y recibir la mercancía, mermas, **escandallos vinculados a las ventas** (lo vendido baja del almacén), fichas técnicas, food cost por plato, **lo que se escapa** (lo que falta y no se ha vendido), la carta y los menús |
| **Organiza el equipo** (Equipo)           | Horarios y cuadrantes, **vacaciones y calendario del equipo**, la ficha de cada empleado, el chat del equipo, fichar en la caja                                                                                                                             |
| **Entiende el negocio** (Negocio y Panel) | **Control de ventas y objetivos** por semana o mes, informes, lo que deja cada plato, el Panel con todo en vivo                                                                                                                                             |
| **Fogón, la IA**                          | Preguntarle a tu negocio con tus palabras y que te conteste con tus datos                                                                                                                                                                                   |

**Lo que todavía no existe** y la web no puede prometer como hecho (ESTADO, «Lo que todavía
NO está en la app»): **la carta online**, **la carta para imprimir** (los diseños de carta;
Richi: «el más flojo»), el APPCC y los fichajes completos. Si la web sale antes, van como
«Próximamente».

### El diseño

**Lo que pidió Richi el 9-dic** (0172): una web **cinematográfica, profesional, moderna y sobre todo
impactante**, con movimiento y efectos del estilo de motionsites.ai, nueva y bien pensada, que deje
claro que **Estook no es solo un TPV: es un todo en uno**, desde la gestión más básica hasta las
ventas. **Por contestar con las maquetas:** si lleva vídeo (real de hostelería, con licencia, o hecho
con IA) o todo con código, porque lo de abajo decía «no vídeos pesados» y «nunca imágenes genéricas
de IA». Con qué se hace (GSAP, desplazamiento suave, 3D en el navegador), en la 0172, apartado 7.

- **El producto de verdad, en movimiento**: pantallas reales de Estook animadas con HTML y
  CSS (no vídeos pesados ni capturas planas), que se ven nítidas y pesan poco.
- **Cada área con su color e icono**, degradados y profundidad (la norma de «nada
  monótono»), la letra Montserrat y el naranja de Estook.
- **Animaciones al bajar** por la página, contadas y suaves; si el aparato pide menos
  movimiento (`prefers-reduced-motion`), se quitan.
- **Fotos de hostelería real** (bares, cocina, barra), con licencia, nunca imágenes
  genéricas de IA.
- **Primero el móvil**: la mayoría llegará desde el teléfono.

### El SEO (lo más importante, Richi)

- **Cada página es HTML de verdad, generado al publicar**, no una app que se pinta en el
  navegador: Google la lee entera al momento. (Hoy cada página ya tiene su HTML; la web
  nueva lo hace con todas.)
- **Un título y una descripción por página**, pensados para lo que busca un hostelero
  («programa de gestión para restaurantes», «TPV para bares con VERI\*FACTU», «escandallos»,
  «control de stock para hostelería»).
- **Datos estructurados** (schema.org): la empresa, el programa con sus precios, las
  preguntas frecuentes y las migas de pan, para salir con estrellas, precios y preguntas en
  Google.
- **`sitemap.xml`, `robots.txt`, direcciones limpias y en castellano, `canonical`** y enlaces
  entre páginas. **La app (`/app`, `/tpv`, `/admin`) no se indexa.**
- **Rapidez**: imágenes AVIF o WebP, que cargan al llegar a ellas, poco JavaScript. Google
  premia la web rápida en el móvil.
- **Google Search Console** y la ficha de empresa de Google, con Richi.
- **El blog y las herramientas gratis**, que es lo que más visitas trae con el tiempo.

### Las entregas (orientativas, se cierran con las maquetas)

1. **W · 1**: inicio, planes con sus pestañas y la compra, Estook Pay, tarifas, contacto y
   los textos legales, con todo el SEO de base.
2. **W · 2**: funciones y una página por área, Estook TPV, aparatos y «para quién».
3. **W · 3**: el blog, las herramientas gratis y preguntas frecuentes.

## Las direcciones: `tpv.estook.com` y no `estook.com/tpv` (Richi, 2-dic)

Richi lo pidió para la mudanza (M27): `estook.com` queda para la web, y cada app en su
subdominio. **Se puede, y el mejor momento es antes de vender**, porque hoy solo hay
aparatos de prueba. La propuesta: `app.estook.com` (Estook), `tpv.estook.com` (Estook TPV) y
`admin.estook.com`. **`estook.com/carta/<local>` y `estook.com/factura/<código>` se quedan
donde están**, porque van impresos en QR (en las mesas y en los tickets) y un papel impreso
no se puede cambiar.

**Richi, 2-dic: «lo veo más profesional»**, y como todos los aparatos son de prueba, se
vuelven a vincular y listo. **Se hace en la mudanza (M27), y no antes, por una razón técnica**:
GitHub Pages, donde está hoy la web, solo admite un dominio por repositorio; Cloudflare Pages
admite los que hagan falta. **Las direcciones nuevas sustituyen a las viejas en todas partes**
(Richi: «que los dominios permitidos sean los nuevos»).

**La lista de lo que se cambia** (mirado en el código el 2-dic):

| Dónde                       | Qué                                                                                     | Fichero o sitio                                                                                             |
| --------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **La API**                  | Los orígenes que deja entrar: los nuevos, no `estook.com/app`                           | `NUESTROS_ORIGENES` en `servidor/api/index.ts`                                                              |
| **Volver de Stripe**        | La dirección de vuelta al pagar                                                         | `APP_URL` en `servidor/aplicacion/pago.ts` (y el secreto `APP_URL` de Supabase)                             |
| **Entrar con Google**       | La dirección de vuelta y los orígenes autorizados                                       | `identidad-de-google.ts`, `packages/cliente-api/src/con-google.ts` y **la consola de Google Cloud** (Richi) |
| **Google Business Profile** | Su dirección de vuelta (OAuth)                                                          | La consola de Google Cloud (Richi)                                                                          |
| **Supabase**                | Las direcciones de vuelta permitidas al entrar                                          | El panel de Supabase, «Authentication › URL Configuration» (Richi)                                          |
| **Tapaya**                  | La vuelta tras el alta y la dirección de sus avisos (esta no cambia: es la de Supabase) | `redirectUrl` en el código                                                                                  |
| **Uber Eats**               | Sus direcciones de vuelta y de privacidad                                               | Su panel (Richi, al empezar M29)                                                                            |
| **La caja de Windows**      | La web que abre                                                                         | `LA_WEB` en `apps/caja-windows/src/principal.ts`: versión nueva                                             |
| **Estook TPV**              | El QR de vincular (`estook.com/tpv/vincular/#…`) y sus enlaces                          | `apps/tpv/vite.config.ts`, `Vincular.tsx`, `LaPuerta.tsx`, `LosAparatos.tsx`                                |
| **Estook**                  | El botón de Estook TPV, los enlaces a la web y la vuelta del pago                       | `BotonDeEstookTpv.tsx`, `SinEntrar.tsx`, `usarLaVueltaDelPago.ts`, `TusVentasConEstookTpv.tsx`              |
| **Los correos**             | Los enlaces que llevan                                                                  | `servidor/aplicacion/correos.ts`                                                                            |
| **Los textos**              | «entra en estook.com/admin» y parecidos                                                 | `packages/dominio/src/destino.ts` y los que salgan al buscar                                                |
| **Publicar**                | El dominio de cada parte                                                                | `.github/workflows/publicar.yml` (hoy escribe un solo `CNAME`)                                              |
| **Las direcciones viejas**  | Redirigen a las nuevas durante un tiempo                                                | Cloudflare                                                                                                  |

**Lo que no cambia:** `estook.com/carta/<local>` y `estook.com/factura/<código>`, impresos en QR,
y la dirección de los avisos (Stripe, Verifacti y Tapaya llaman a la API, que sigue donde está).
**Lo que se gana sin buscarlo:** cada app guarda su sesión aparte por estar en su dirección (hoy
la puerta del TPV tiene que usar otro nombre para no pisar la de Estook).

Con Cloudflare Pages cada subdominio es un dominio más: no cuesta más.
