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

**Cuándo:** justo después de Estook Pay · 2 (Richi: «perfecto y correcto»). Es la parte de
la web de M26, adelantada; el antiabuso y las facturas de la cuota se quedan en M26. Va antes
porque ya hay cosas que apuntan a ella: el «Más información» y el «Ver tarifas» de Pay, la
ficha de Estook TPV en Google Play (T8), que pide una política de privacidad publicada, y
Uber Eats (M29), que pide su dirección. **Primero las maquetas**, como siempre, y luego el
código.

**Lo que pide Richi:** una web de SaaS de verdad, para que la gente se informe y **compre su
plan sola**. Un diseño increíble y avanzado, viva (iconos, animaciones, imágenes y «motion
graphics» donde ayuden), **nada de diseño típico de IA**, todo ordenado como lo hacen las
empresas de software, y **muy buen SEO**, que es lo más importante.

### Las páginas

| Página                    | Dirección             | Para qué                                                                                                                                                                                                                                                                                                                              |
| ------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Inicio**                | `/`                   | En cinco segundos: qué es Estook, para quién y por qué. La frase, el producto moviéndose de verdad, las cinco áreas, cifras, cómo se empieza y los planes en corto                                                                                                                                                                    |
| **Funciones**             | `/funciones`          | El índice de todo, agrupado en cinco áreas (abajo). Cada área tiene **su página propia**, que es la que encuentra Google                                                                                                                                                                                                              |
| **Una página por área**   | `/funciones/<área>`   | Qué problema resuelve, cómo se ve (pantallas reales animadas), cada función con su icono, y el plan que la incluye                                                                                                                                                                                                                    |
| **Estook TPV**            | `/tpv`                | El TPV entero: sala, comandero, cocina, barra, caja de Windows, sin internet y la facturación con VERI\*FACTU                                                                                                                                                                                                                         |
| **Estook Pay**            | `/pay`                | Cobrar con tarjeta con el teléfono Android: cómo funciona, qué aparatos valen, cuánto cuesta y el enlace a las tarifas                                                                                                                                                                                                                |
| **Planes**                | `/planes`             | **Los tres planes en pestañas** (Esencial, Pro y Pay): qué es, qué ofrece, aparatos que valen, mes o año, desde tres locales, la tabla comparada y las preguntas. **Aquí lleva el «Más información» de Pay** (`/planes#pay`). El botón de cada plan lleva a crear la cuenta con ese plan elegido y al pago (lo que ya hay de E1 y E2) |
| **Aparatos compatibles**  | `/aparatos`           | Qué teléfonos, tablets, TPV Android, ordenadores e impresoras valen, y para qué                                                                                                                                                                                                                                                       |
| **Para quién**            | `/para/<tipo>`        | Bares, restaurantes, cafeterías y grupos con varios locales: lo mismo contado para cada uno. Buenas para Google («programa para bares»)                                                                                                                                                                                               |
| **Tarifas de los cobros** | `/tarifas-de-pago`    | Las comisiones de las tarjetas, con su ejemplo (apartado 9 de la maqueta de Pay)                                                                                                                                                                                                                                                      |
| **Preguntas frecuentes**  | `/preguntas`          | Ordenadas por tema: empezar, pagos y facturas, datos y seguridad, aparatos, Hacienda                                                                                                                                                                                                                                                  |
| **Contacto**              | `/contacto`           | Formulario a `info@estook.com`, el correo y para qué escribir                                                                                                                                                                                                                                                                         |
| **Sobre Estook**          | `/sobre-estook`       | Quién lo hace y por qué: hecho por gente de hostelería                                                                                                                                                                                                                                                                                |
| **El blog**               | `/blog`               | Artículos útiles: cómo hacer un escandallo, calcular el food cost, VERI\*FACTU para bares, hacer el cuadrante. **Es lo que más visitas trae de Google**                                                                                                                                                                               |
| **Herramientas gratis**   | `/herramientas/<una>` | Una calculadora de escandallo y de food cost, sin cuenta. Atraen visitas y enseñan Estook                                                                                                                                                                                                                                             |
| **Entrar y crear cuenta** | `/app/`               | Lo que ya hay                                                                                                                                                                                                                                                                                                                         |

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

**Qué hay que tocar, para que no se rompa nada:**

- **Cada aparato vinculado tendría que vincularse otra vez**: lo que guarda (el aparato, su
  PIN, los cobros sin internet) va atado a la dirección. Hoy son de prueba; con bares de
  verdad sería una molestia en cada local. **Por eso, antes de vender.**
- **La caja de Windows** abre `https://estook.com/tpv/` (`apps/caja-windows/src/principal.ts`):
  una versión nueva de la caja con la dirección nueva, y la vieja redirigida un tiempo.
- **Las apps instaladas en el móvil** (Estook y el TPV) se instalan otra vez.
- **El inicio de sesión** (Supabase y Google), **Stripe**, **Tapaya** y **Uber Eats** guardan
  las direcciones de vuelta: se añaden las nuevas.
- **La API** solo deja entrar a las direcciones que conoce: se añaden.
- **Las direcciones viejas redirigen** a las nuevas (`estook.com/app` a `app.estook.com`).

Con Cloudflare Pages (la mudanza) cada subdominio es un dominio más del mismo sitio: no
cuesta más. **Se hace en M27, con la mudanza, como pidió Richi.**
