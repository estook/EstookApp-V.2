---
titulo: Arquitectura
tipo: Documento maestro técnico
fecha: Septiembre de 2026 · versión 1.0
nota: Cómo está hecho Estook. Las piezas y dónde vive cada cosa, la pila, el servidor por dentro, quién es quién en el modelo, los aparatos, qué funciona sin conexión, los servicios externos y sus claves, el despliegue, las copias, la escala y lo que no se toca. Documentos hermanos - Manifiesto, Plan de desarrollo, Roles y administración, Auditoría de flujos y el Anexo de TPV y facturación.
---

# Qué es este documento

Dice **cómo está hecho Estook**, en un solo sitio. Nace el 30 de septiembre de 2026 con
la auditoría profunda ([decisión 0055](../decisiones/0055-la-auditoria-profunda.md)),
recogiendo lo que estaba repartido por el Plan (A3, A4 y A5), el Anexo (2 y 3.4), la
Evolución (15 y 11.1) y `ESTADO.md` (lo que no se toca), y lo que decidió la auditoría.

Va dirigido a quien construya Estook, que será en su mayor parte una IA. **Todo lo que
dice está construido, salvo lo que lleva el módulo en el que llega.**

Documentos hermanos: el **Manifiesto** dice qué es el producto; el **Plan**, cómo se
trabaja y en qué orden; **Roles**, qué ve cada persona; la **Auditoría de flujos**, qué
desencadena cada cambio; y el **Anexo**, cómo se cobra y se factura. **Si este
documento y el código no dicen lo mismo, se para y se pregunta**: uno de los dos está mal
y hay que saber cuál.

---

# 1 · Las piezas

> **Estook gestiona. Estook TPV opera. Estook Link conecta. Fogón entiende.**

```
                 EN LA NUBE · Supabase, Unión Europea (Irlanda)
   ┌──────────────────────────────────────────────────────────────────────┐
   │  API (Hono) · despachador: sesión, puertas, permisos, idempotencia    │
   │  Dominio (los cálculos)   ·   Trabajador (la cola)   ·   Fogón (M22)  │
   │  Base: estook · plataforma · facturacion (solo inserción, M20B)       │
   │  Adaptadores: Verifacti → AEAT · Stripe · Resend · Google · datáfonos │
   └───────────────────────────────▲──────────────────────────────────────┘
                                   │  internet, cuando lo hay
   ┌───────────────────────────────┼──────────────────────────────────────┐
   │  EN EL RESTAURANTE            │                                       │
   │  Estook (móvil, PC)     Estook TPV (terminales, comandero, cocina)    │
   │                               │  red del local, también sin internet  │
   │          la caja para Windows · el centro del local (T5, 0119)        │
   │                   impresoras ESC/POS · cajón · balanza                │
   └──────────────────────────────────────────────────────────────────────┘
```

## Las superficies

| Superficie                  | Dónde vive                            | Qué es                                                                                                                                                                                                                                                                                                                                                     | Estado                    |
| --------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| **Web**                     | `apps/web` → `estook.com`             | Vender y contratar, y lo legal                                                                                                                                                                                                                                                                                                                             | En producción             |
| **Estook**                  | `apps/app` → `estook.com/app/`        | La gestión: el Panel y las siete apps. Con conexión                                                                                                                                                                                                                                                                                                        | En producción             |
| **Estook TPV**              | `apps/tpv` → `estook.com/tpv/`        | El servicio: sala, barra, cocina, cobro y caja. **Funciona sin conexión** ([0056](../decisiones/0056-estook-tpv-su-puerta-y-estook-link.md)). **Se recomienda en sus apps nativas** —las dos filas de abajo—, que guardan en la máquina; la web se queda, con su aviso y el botón de descarga ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md)) | M20A                      |
| **Carta digital**           | `apps/carta` → `estook.com/carta/…`   | La carta pública con su QR, sin login; y la tienda online de cada local, `estook.com/pedir/…` (0265)                                                                                                                                                                                                                                                       | En producción (la subida) |
| **Panel interno**           | `apps/admin` → `estook.com/admin/`    | Nuestro, para llevar a los clientes                                                                                                                                                                                                                                                                                                                        | En producción             |
| **Estook TPV para Android** | `apps/tpv-movil`                      | Estook TPV en una app de Android con Capacitor: la impresora de dentro, el cajón, el lector de códigos, el quiosco y **cobrar con tarjeta en el aparato**. Ni una pantalla propia ([0134](../decisiones/0134-estook-tpv-para-android-y-cobrar-en-el-aparato.md)); la del iPhone y el iPad, al final                                                        | M20D · M31                |
| **La caja para Windows**    | `apps/caja-windows`                   | Estook TPV en un programa de Windows (Electron), con el centro del local dentro: impresoras, cajón y sin internet ([0119](../decisiones/0119-t5-la-caja-para-windows.md))                                                                                                                                                                                  | T5 (M19a)                 |
| **Estook Link**             | —                                     | El conector de un TPV ajeno, para quien no cobra con Estook; se decide con M18                                                                                                                                                                                                                                                                             | M19b                      |
| **La API**                  | `servidor/` → Supabase Edge Functions | Toda la lógica, detrás del despachador                                                                                                                                                                                                                                                                                                                     | En producción             |

**Una sola base de código, en web.** Estook TPV es otra puerta del mismo código: comparte
la API, la base, el login, el PIN, los permisos y los paquetes. **No duplica ni una regla,
ni una tabla, ni un botón.** Lo que gana es lo que un TPV necesita y la gestión no:
instalarse aparte, arrancar en su función, trabajar sin conexión y actualizarse cuando lo
decide el local.

**Descartado, por escrito:** rehacer el producto en nativo; un TPV de escritorio con sus
propias pantallas; y una aplicación de TPV con su propio repositorio, su base o su login.
**La caja para Windows no es nada de eso** ([0119](../decisiones/0119-t5-la-caja-para-windows.md)):
enseña la misma Estook TPV y solo añade lo que un navegador no puede hacer.

---

# 2 · La pila, cerrada

| Capa                       | Tecnología                                                                                                                        | Por qué, y dónde está decidido                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Repositorio                | Monorepo con pnpm y Turborepo                                                                                                     | Todas las puertas comparten dominio, tipos y diseño                                                                  |
| Aplicaciones               | React 18, Vite 6 y TypeScript estricto                                                                                            | Terreno conocido y rápido en móvil                                                                                   |
| Estilos                    | Tailwind 4 con las fichas de B1 del Plan                                                                                          | Sin CSS suelto                                                                                                       |
| Datos en pantalla          | TanStack Query 5                                                                                                                  | Caché, reintentos, invalidar por evento                                                                              |
| Enrutado                   | React Router 7, con almohadilla mientras se publique en GitHub Pages                                                              | [0008](../decisiones/0008-enrutado-con-almohadilla.md)                                                               |
| Gráficas                   | Recharts, cargado aparte                                                                                                          | [0064](../decisiones/0064-las-graficas-contestan-una-pregunta.md)                                                    |
| Arrastrar                  | `@dnd-kit`, cargado aparte                                                                                                        | [0039](../decisiones/0039-el-panel-se-monta-como-un-movil.md)                                                        |
| Instalable y sin conexión  | Un _service worker_ por puerta: Estook en la entrega I, Estook TPV desde la 0115                                                  | Abren sin señal; trabajar sin internet en Estook TPV llega con T5 · 2                                                |
| Base de datos              | PostgreSQL 17 en Supabase, en la Unión Europea (Irlanda)                                                                          | Relacional, seguridad por filas, extensiones                                                                         |
| API                        | Hono sobre Supabase Edge Functions (Deno)                                                                                         | [0002](../decisiones/0002-runtime-de-la-api.md)                                                                      |
| Entrar                     | Sesiones propias, PIN y Google; segundo factor propio                                                                             | [0010](../decisiones/0010-el-login-es-nuestro.md), [0042](../decisiones/0042-registro-abierto-google-y-la-oferta.md) |
| Trabajos                   | Cola en tabla, y `pg_cron` que llama a la API cada hora                                                                           | [0016](../decisiones/0016-el-reloj-es-pg-cron-llamando-a-la-api.md)                                                  |
| Documentos PDF             | Siempre en el servidor: plantillas HTML en `packages/documentos` y **Cloudflare Browser Run** las imprime                         | [0068](../decisiones/0068-las-respuestas-de-h.md): un Chromium no cabe en una Edge Function; el motor es un puerto   |
| IA                         | Detrás de una interfaz propia, `ProveedorIA`                                                                                      | M22 · [0023](../decisiones/0023-fogon-nunca-arma-su-contexto-en-el-navegador.md)                                     |
| La caja para Windows       | Electron, con la misma web dentro y un puente pequeño; firmado antes de vender                                                    | [0119](../decisiones/0119-t5-la-caja-para-windows.md): un solo lenguaje y se prueba con Vitest y Playwright          |
| La cuota de Estook         | Stripe, sin librería                                                                                                              | [0048](../decisiones/0048-el-pago-con-stripe.md)                                                                     |
| Facturación                | Verifacti detrás de `ProveedorFacturacion`                                                                                        | M20B · Anexo 4                                                                                                       |
| Datáfonos conectados       | Detrás de `ProveedorDatafono`: el lector en la nube, **en el propio aparato** (Tap to Pay, con la app de Android) o por Bluetooth | Después de M20C, y en el aparato con M20D · Anexo 10.7                                                               |
| Impresión                  | Cola en el servidor y la caja para Windows hablando ESC/POS (`packages/impresion`)                                                | T5 · Anexo 6                                                                                                         |
| Correo                     | Resend, con el dominio `estook.com` verificado                                                                                    | [0017](../decisiones/0017-como-avisa-estook.md)                                                                      |
| Errores                    | Sentry, en la región de la UE                                                                                                     | Hoy solo el navegador; el servidor, [0061](../decisiones/0061-el-orden-y-la-infraestructura.md)                      |
| Publicación de las páginas | GitHub Pages hoy; **Cloudflare Pages antes del primer cliente de pago**                                                           | [0061](../decisiones/0061-el-orden-y-la-infraestructura.md)                                                          |
| Pruebas                    | Vitest, PGlite (un Postgres en memoria) y Playwright                                                                              | [0011](../decisiones/0011-la-api-en-las-pruebas.md)                                                                  |
| Integración continua       | GitHub Actions                                                                                                                    | Tres comprobaciones obligatorias para fusionar                                                                       |

**Descartado a propósito:** Next.js, Flutter, jsPDF, las librerías de componentes
pesadas, y **cualquier dependencia nueva que no se justifique por escrito**. Que el
tamaño ya no bloquee (B7 del Plan) no cambia esa regla.

---

# 3 · El repositorio

```
estook/
├── ESTADO.md                 se lee lo primero y se escribe lo último
├── apps/
│   ├── web/                  estook.com
│   ├── app/                  Estook: el Panel y las siete apps
│   ├── tpv/                  Estook TPV                                  (M20A)
│   ├── carta/                la carta digital
│   ├── admin/                el panel interno
│   ├── caja-windows/         la caja para Windows, en Electron            (T5)
│   └── tpv-movil/            Estook TPV para Android (Capacitor), sin pantallas (M20D)
├── packages/
│   ├── dominio/              tipos, reglas y cálculos, sin red
│   ├── ui/                   el sistema de diseño y los catálogos de navegación y widgets
│   ├── iconos/               los SVG, ya descargados
│   ├── cliente-api/          la única salida a red del navegador
│   ├── permisos/             el vocabulario de permisos (la matriz vive en la base)
│   ├── appcc/                las pantallas del APPCC, para Estook, el TPV y la tablet (M16b)
│   ├── documentos/           las plantillas de los documentos             (H y M11)
│   ├── impresion/            el formato intermedio a ESC/POS              (T5)
│   └── utiles/               fechas, dinero, unidades y formatos
├── servidor/
│   ├── api/                  rutas HTTP: transporte y validación, nada más
│   ├── aplicacion/           un fichero por comando y por consulta, y el despachador
│   ├── dominio/              lo del servidor que no toca nada de fuera
│   ├── infraestructura/      Postgres, Stripe, Resend, Google, almacén de ficheros
│   ├── eventos/              el catálogo cerrado y la bandeja de salida
│   ├── trabajos/             el trabajador de la cola                     (antes de M20)
│   ├── conectores/           uno por TPV ajeno y por canal de reparto      (M18, M29)
│   ├── facturacion/          el único sitio que habla con Verifacti      (M20B)
│   └── ia/                   Fogón                                        (M22)
├── base-de-datos/            migraciones numeradas y reversibles, semillas y pruebas
├── supabase/functions/api/   enchufa la API a Deno, nada más
├── pruebas/e2e/              las pruebas de pantalla
├── herramientas/             comprobaciones y utilidades del proyecto
├── config/claves.md          cómo se llama cada clave y dónde se pone, nunca cuánto vale
└── docs/                     los maestros, las decisiones, lo legal y la historia
```

**Las dependencias van en un solo sentido:** `apps → packages`, y en el servidor
`api → aplicacion → dominio`, con `infraestructura` implementando los puertos que declara
`aplicacion`. **El dominio no importa nada de fuera.** Lo comprueba `dependency-cruiser`
en cada pull request, y la fusión se bloquea si no.

---

# 4 · El servidor por dentro

## Una petición, de principio a fin

```
navegador ── cliente-api ──►  API (servidor/api)          transporte y forma
   (hilo de correlación,          │
    clave de idempotencia)        ▼
                          DESPACHADOR (servidor/aplicacion/despachador.ts)
                           1. abre la transacción como estook_api (set local role)
                           2. resuelve la sesión por la huella del token
                           3. las puertas: sesión · segundo factor · contraseña por
                              cambiar · demostración · admin · pago
                           4. el permiso que declara la operación (ver o editar)
                           5. la idempotencia: si la clave ya se usó, lo de entonces
                           6. la operación
                           7. las reacciones de otros módulos, en la misma transacción
                           8. apunta la clave con su resultado
                                  │
                                  ▼
                       POSTGRES · seguridad por filas en todas las tablas
```

- **Toda regla de acceso vive en el servidor y en la base.** La pantalla esconde; no
  protege. Las políticas de la base son la última barrera, y el despachador lo dice bien
  antes de llegar a ellas.
- **Toda operación nueva nace protegida**: exige sesión y pago salvo que declare lo
  contrario, y lo que declara se ve en el catálogo.
- **Todo comando lleva su clave de idempotencia.** Reintentar no hace dos veces nada. Solo
  `sigo_aqui` se la salta, y una prueba tasa la lista.
- **La identidad va con `set local`**, que muere con la transacción: la conexión se
  comparte entre peticiones y una identidad pegada la heredaría la siguiente.
- **La API entra por el agrupador en modo transacción** (el 6543), que aguanta ráfagas;
  las herramientas del ordenador, por el de sesión.
- **Las funciones con privilegio (`security definer`) están tasadas**: una prueba las
  cuenta por su nombre y otra comprueba que solo las ejecuta la API.
- **La auditoría solo añade**, con dos barreras: permisos y disparador.
- **La fecha operativa la decide el servidor**, con la zona horaria y la hora de corte
  del local.

## Lo que viene con el TPV

- **La aprobación, el límite y «solo lo mío»** se declaran en cada operación, igual que
  hoy `exige`, y los resuelve el despachador ([0057](../decisiones/0057-quien-es-quien-en-el-tpv.md)).
- **El terminal y su operador** entran como una puerta más (construido en T1,
  [0108](../decisiones/0108-t1-la-puerta.md)): Estook TPV manda `tpv.<turno>.<llave>`, la
  llave del aparato y el turno de quien tecleó su PIN, y `quien-llama.ts` —un solo lector
  para la API, la de pruebas y las pruebas— los mira los dos con `turno_activo`. Cada
  operación declara si vale desde un aparato (`enElTpv`: `'tambien'` o `'solo'`) y en qué
  funciones (`enLosAparatos`); **lo que no lo declara no pasa desde un aparato**.
- **La emisión fiscal nunca llama fuera dentro de una transacción**
  ([0059](../decisiones/0059-emitir-un-documento-fiscal.md)).

---

# 5 · El modelo: quién, dónde, desde qué y con qué caja

Seis cosas que se tienden a mezclar, y no se mezclan: **persona, usuario, empleado,
aparato, terminal y caja**.

| Pieza                     | Qué es                                                                                                                                 | Cómo se relaciona                                                                          | Hoy                                                         |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| **Organización**          | El cliente de Estook: quien contrata y paga la cuota                                                                                   | Tiene empresas, áreas y locales                                                            | Existe                                                      |
| **Empresa fiscal**        | El obligado tributario: NIF, razón social, domicilio fiscal, SII, foral, titular y representación                                      | De una organización; tiene locales ([0060](../decisiones/0060-la-empresa-fiscal.md))       | Primera necesidad o M20B                                    |
| **Área**                  | Agrupación opcional de locales                                                                                                         | De una organización                                                                        | Existe                                                      |
| **Local**                 | El establecimiento: dirección, zona horaria, hora de corte, territorio, series                                                         | De una organización (y de una empresa)                                                     | Existe                                                      |
| **Persona**               | Alguien, **con o sin correo**                                                                                                          | Tiene membresías y un PIN por local                                                        | Existe; el correo, opcional con H                           |
| **Membresía**             | Persona + alcance + rol, con vigencia                                                                                                  | Da los permisos de la matriz, recortados por local                                         | Existe                                                      |
| **Aparato personal**      | El móvil o el PC de alguien                                                                                                            | Su sesión es de la persona: 30 días, revocable                                             | Existe                                                      |
| **Terminal**              | Aparato **del local** con su función: caja, comandero (compartido o personal), pantalla de cocina, pantalla de barra, reparto o fichar | Vinculado con un código de un uso o su QR (Anexo 11.3); su llave es del aparato, revocable | T1 (0083), con las cinco; cocina y barra se vinculan con T4 |
| **Operador**              | Quien usa el terminal ahora, entrado con su PIN                                                                                        | Todo lo que hace queda a su nombre; se bloquea solo                                        | T1 (0083): `turno_del_operador`                             |
| **Aprobación**            | Un encargado autoriza algo con su PIN                                                                                                  | Una cosa, una vez, dos minutos; queda quién pidió y quién aprobó                           | T1 (0083), para quitar lo ya mandado                        |
| **Cajón y turno de caja** | El cajón físico, y su apertura → arqueo → cierre (el Z)                                                                                | Un turno abierto por cajón; varios terminales pueden compartirlo                           | El cajón, en T1 (solo su nombre); el turno, M20C            |
| **Bolsa del camarero**    | El efectivo que lleva encima quien cobra en la mesa                                                                                    | Un turno de caja de una persona; se liquida en un cajón                                    | M20C                                                        |
| **Cuenta**                | El pedido: mesa, barra, para llevar o reparto                                                                                          | Tiene líneas con comensal, tanda, partida, precio e impuesto congelados                    | M20A                                                        |
| **Cobro**                 | Lo que se cobra de una vez                                                                                                             | Un documento fiscal y uno o varios pagos                                                   | M20C                                                        |
| **Pago**                  | Cómo se pagó: efectivo, tarjeta, Bizum del banco…                                                                                      | El efectivo mueve su turno de caja o su bolsa                                              | M20C                                                        |
| **Venta**                 | Lo que mueve el almacén y cuenta en Negocio                                                                                            | **Nace al cobrar**, una por cobro                                                          | M20                                                         |
| **Documento fiscal**      | Ticket, factura, canje o rectificativa                                                                                                 | Acompaña al cobro; vive en `facturacion` con su registro y sus envíos                      | M20B                                                        |
| **Cierre del día**        | La suma de los Z del día                                                                                                               | Rellena el cierre de caja de Servicio (uno por jornada, como ya es)                        | Existe (a mano o con CSV)                                   |

**La pregunta, contestada en orden:** quién es la persona → qué puede, su membresía en
ese local → dónde, el local del terminal → desde qué, el terminal → qué sesión, la del
terminal y el turno del operador → con qué caja, el turno del cajón o su bolsa.

---

# 6 · Los aparatos

| Aparato                                                 | Cómo trabaja con Estook                                                                                                                                  |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PC con Windows táctil (el TPV de barra)                 | **La caja para Windows**, que se descarga; o Estook TPV instalado desde Edge o Chrome                                                                    |
| Tablet Android                                          | Estook TPV instalado desde Chrome, o **Estook TPV para Android** (M20D)                                                                                  |
| TPV Android con impresora (Sunmi V3 PLUS, T3, D3…)      | **Estook TPV para Android** (M20D): imprime en la suya y cobra con tarjeta en el aparato                                                                 |
| iPad                                                    | Estook TPV desde Safari; para hablar con la red del local, la app de iPhone y iPad (M31)                                                                 |
| Móvil del camarero                                      | Su comandero personal: vinculado a su nombre, y solo entra su PIN (Anexo 11.3)                                                                           |
| Móvil de quien solo reparte                             | Su aparato de reparto: vinculado a su nombre, entra su PIN y solo ve el reparto ([0256](../decisiones/0256-el-movil-que-solo-reparte.md))                |
| Pantalla de cocina y de barra                           | Estook TPV en su función de cocina o de barra, en quiosco; sin internet recibe por la caja                                                               |
| Impresora de cocina y de tickets                        | Cualquiera ESC/POS, por la caja para Windows (o las que preguntan solas a la nube)                                                                       |
| Cajón                                                   | Enchufado a la impresora de tickets: se abre con una línea del ticket                                                                                    |
| Datáfono                                                | El del banco, sin conectar (se cuadra al cierre); o uno conectado por internet, a nombre del local; o **el propio aparato** con la app de Android (M20D) |
| Lector de códigos, llave de camarero, teclado de cocina | Escriben como un teclado: el navegador ya los lee (el lector, desde la entrega L)                                                                        |
| Balanza                                                 | Por el puerto serie desde Chrome o Edge, o por la caja para Windows                                                                                      |

**Cuáles valen, cómo se instala cada uno y qué se les enchufa**, en el Anexo, 11.2.

**Cómo se identifica cada uno:** el terminal, por su vinculación con el local (un
código de un solo uso, Anexo 11.3) y su llave propia, y **Estook TPV solo se abre en uno así**
([0107](../decisiones/0107-estook-tpv-el-tpv-entero.md)); el aparato personal, por una huella opaca que
guarda el navegador, nunca por datos del aparato físico.

---

# 7 · Sin conexión

## Qué funciona

| Lo que pasa                             | Con la caja para Windows                                                                 | Sin ella                                                                              |
| --------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Hay internet, pero cae Estook           | Se toma nota, cocina recibe, se imprime y se cobra con justificante. Todo sube al volver | Cada terminal guarda su cola; la sala ve en grande que cocina no recibe; justificante |
| Hay Estook, pero cae internet del local | Igual que arriba                                                                         | Igual que arriba                                                                      |
| Hay wifi sin internet                   | Igual: la red del local funciona                                                         | Igual que arriba                                                                      |
| No hay wifi                             | Cada aparato solo, con su cola                                                           | Cada aparato solo; papel                                                              |
| Un solo terminal pierde la conexión     | Los demás siguen; el suyo sube al volver                                                 | Igual                                                                                 |
| Se cae en mitad de un cobro             | El cobro lleva su clave: al volver, o está hecho o se hace una vez                       | Igual. El datáfono del banco no depende de Estook                                     |
| Se cae después de mandar una comanda    | La comanda nace con su identificador en el aparato: reintentar no la duplica             | Igual                                                                                 |
| Se cae mientras imprime                 | Cada trabajo tiene su identificador y la impresora confirma: no sale dos veces           | —                                                                                     |
| Vuelve internet                         | Sube en orden, y los tickets pendientes se emiten con la incidencia                      | Igual                                                                                 |

**Funciona sin conexión:** tomar nota, mandar y marchar, marcar listo, la precuenta,
cobrar en efectivo o con el datáfono del banco (con justificante), abrir el cajón, el
informe X, fichar y apuntar mermas. **No funciona:** emitir el ticket en la primera
versión, la factura a petición, las rectificativas, cambiar la carta o los precios, dar
de alta a alguien, el datáfono conectado y los pedidos de reparto.

## Lo que lo hace posible

- **Identificadores creados en el aparato.** Lo que nace sin conexión ya tiene su nombre
  definitivo, y subirlo dos veces no crea dos.
- **La cola del aparato**, con el estado de cada cosa: pendiente, subiendo, subida o con
  error. **La pantalla dice cuántas cosas faltan por subir**: guardar sin decir que no se
  ha mandado es peor que no guardar. Construida en T5 · 2 · 1
  ([0122](../decisiones/0122-t5-2-1-cada-aparato-aguanta-solo.md)): **mientras quede algo, lo
  nuevo va detrás**, y antes de entrar alguien con su PIN se sube lo guardado.
- **Quien entra sin internet**, en un aparato sin la caja: solo quien ya entró ese día en él. Se
  comprueba con una huella lenta guardada al entrar con internet, y su PIN viaja **cifrado** con
  la pública del aparato (0070): lo da por bueno Estook al volver, y abre su turno desde esa hora.
- **La idempotencia de la API**, que ya existe.
- **Reglas de conflicto sencillas:** a una cuenta se le **añaden** líneas, nunca se
  sobreescriben; los cambios de estado llevan versión; una mesa tiene un camarero.
- **La hora**: el aparato guarda la última hora del servidor y lo que ha pasado desde
  entonces, y **la hora la calcula el servidor** al subir (mejora 15).
- **La caja para Windows** como centro del local
  ([0056](../decisiones/0056-estook-tpv-su-puerta-y-estook-link.md), [0119](../decisiones/0119-t5-la-caja-para-windows.md)): recibe de los
  terminales por la red del local, reparte a cocina, imprime, guarda la cola y comprueba
  los PIN. Escucha solo en la red del local y solo a terminales emparejados; hacia fuera
  sale ella, cifrado. Los terminales aprenden su dirección de la nube mientras hay
  conexión, y el navegador le habla con el permiso de **acceso a la red local** de Chrome
  y Edge. **Safari (iPhone y iPad) no deja**: esos aparatos guardan lo suyo y lo suben al
  volver. La caja va **por cable o por wifi** (Richi, 29-oct); por cable, más estable.
  **Construida en T5 · 2 · 2** ([0123](../decisiones/0123-t5-2-2-la-caja-de-centro.md)): escucha
  en el puerto 47100 y dice su dirección en el latido (0097); **cada mensaje va en un sobre
  cerrado** (AES-GCM) con la clave de ese aparato, que sale de la huella de la llave de la caja
  y su id, sin secretos nuevos; el comandero arma lo que va a la cocina con las reglas de
  Estook, y la caja solo guarda, imprime y reparte; **cada comandero sube lo suyo** al volver,
  diciendo que pasó por la caja, y Estook no lo vuelve a imprimir. **Los PIN, en T5 · 2 · 2 · 2**
  ([0124](../decisiones/0124-t5-2-2-2-los-pin-y-aparatos.md)): la caja recoge con internet las
  huellas de los PIN del local (las de Estook, `los_pin_del_centro`, solo para la caja
  de centro, una por local, que ha permitido un encargado: [0211](../decisiones/0211-la-caja-de-centro-con-permiso.md)) y las guarda cifradas con la cuenta de Windows; sin internet comprueba el PIN de
  cualquiera, con los mismos frenos, y deja fichar en ella; lo que vale lo dice Estook al volver,
  con el PIN cifrado de cada aparato (0070). Cada aparato dice en su latido qué es y cómo llega a
  la caja (0098), y la caja lee sin ser administrador lo que dice Windows (la red pública y el
  cortafuegos).

## Lo fiscal sin conexión

La AEAT dice que un corte **no interrumpe la facturación** y que los registros se mandan
después con la incidencia marcada. Estook, en su primera versión, entrega un
**justificante provisional** y emite el ticket al volver, porque el registro lo genera
Verifacti en su servidor. Que lo genere la caja en el local es futuro
([0059](../decisiones/0059-emitir-un-documento-fiscal.md)).

---

# 8 · Estook TPV instalado

- **Se instala** desde `estook.com/tpv/` («Instalar Estook TPV» en Edge o Chrome), con
  su icono y su nombre.
- **En el PC de la caja, mejor la caja para Windows** (0119): se descarga, arranca con Windows
  y a pantalla completa si el local quiere, e imprime. La web instalada sigue valiendo.
- **A pantalla completa** y en cualquier orientación (el manifiesto de Estook fija hoy la
  vertical: se quita en la entrega I).
- **La llave del terminal** dura hasta que se desvincula; **el operador** entra y sale con
  su PIN (Anexo 11.3 y 11.4). Se guarda aparte de la sesión de Estook (`estook.sesion`): un
  mismo navegador puede tener las dos sin mezclarlas.
- **Al cerrar o reiniciar** vuelve a su función, bloqueado, con lo pendiente intacto.
- **Las actualizaciones** se descargan solas y se aplican con la caja cerrada o sin
  cuentas abiertas, o al tocar «Actualizar». Si una versión es incompatible, la API lo
  dice y el TPV lo avisa antes de que nada falle. **La versión de cada terminal** se ve
  en Ajustes del TPV › Aparatos y en el panel interno.
- **El navegador nunca habla con una impresora.** Imprime la caja para Windows (o Estook TPV para Android, M20D).

---

# 9 · Cómo se hablan los módulos

**Un módulo nunca escribe en las tablas de otro.** Publica un evento del catálogo
cerrado y el otro reacciona ([0014](../decisiones/0014-las-reacciones-entre-modulos.md)).
Todas las reacciones se leen en un sitio, `servidor/aplicacion/reacciones.ts`.

| Cadena                                     | En el momento, en la misma transacción                | Después, por la cola (trabajador, antes de M20)            |
| ------------------------------------------ | ----------------------------------------------------- | ---------------------------------------------------------- |
| Venta → almacén → costes → Negocio → Fogón | La venta y sus salidas del almacén                    | Costes del día, cifras, informes, lo que lee Fogón         |
| Compra → almacén → costes → escandallo     | La entrada del género y su precio                     | Recalcular los platos afectados y avisar si baja el margen |
| Fichaje → equipo → horarios → Negocio      | El fichaje                                            | Horas, coste de personal, ventas por hora trabajada        |
| Producto → carta → Estook TPV → cocina     | Publicar la carta crea una versión                    | Los terminales la reciben en tiempo real                   |
| Cobro → caja → ventas → Negocio            | El cobro, sus pagos, el movimiento de caja y la venta | El documento fiscal si no había conexión, cifras, informes |

**Lo que no puede quedar a medias va en la misma transacción; lo demás, detrás.** Una
venta no espera a que se recalculen los costes de toda la carta.

---

# 10 · Los servicios de fuera

> **Regla dura para cualquier integración.** No se implementa un endpoint, un permiso, un
> dato ni una capacidad basándose en suposiciones. Primero se lee la documentación
> oficial vigente, y solo se usa lo que de verdad está disponible. Cada servicio vive
> detrás de su adaptador: cambiarlo es cambiar el adaptador.

| Servicio                       | Para qué                                                     | Cómo se entra                                                                      | Estado                                            |
| ------------------------------ | ------------------------------------------------------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------- |
| **Supabase**                   | Base, API, ficheros, reloj                                   | Proyecto en la UE                                                                  | En producción, **plan gratuito** (Pro en semanas) |
| **Resend**                     | Los correos                                                  | Clave en los secretos de Supabase                                                  | En producción                                     |
| **Stripe**                     | La cuota de Estook                                           | Clave de prueba; `stripe:probar`, en verde (0223). La real la pone Richi           | En producción en modo prueba                      |
| **Google Places**              | Situar el local y la nota en Google                          | Clave con tope por local, contado antes de llamar                                  | En producción                                     |
| **CartoCiudad**                | Proponer la calle en lo de llevar (0257)                     | Sin clave. Es del IGN y pide que se le cite; solo viajan lo escrito y el municipio | En producción al desplegar la 0257                |
| **Entrar con Google**          | Crear cuenta y entrar                                        | Cliente OAuth «Estook»                                                             | En producción                                     |
| **Sentry**                     | Los errores                                                  | DSN público (solo manda errores)                                                   | En producción (navegador)                         |
| **GitHub**                     | Código, pull request, pruebas y hoy la publicación           | —                                                                                  | En producción                                     |
| **Cloudflare Pages**           | La publicación de las páginas                                | Dos secretos en GitHub                                                             | Antes del primer cliente de pago                  |
| **Verifacti**                  | El registro VeriFactu de tickets y facturas                  | Una clave por NIF y entorno, en el Vault                                           | M20B · Anexo 4                                    |
| **Datáfonos conectados**       | Cobrar con tarjeta sin teclear, también en el propio aparato | La cuenta del local con su proveedor                                               | Después de M20C, y M20D · Anexo 10.7              |
| **Uber Eats, Glovo, Just Eat** | Los pedidos de reparto                                       | Acceso aprobado por cada plataforma                                                | M29 · abajo                                       |
| **Proveedor de IA**            | Fogón                                                        | Clave en los secretos de Supabase                                                  | M22                                               |

## Los pedidos de reparto · lo comprobado de Uber Eats

Investigado en septiembre de 2026 sobre la documentación oficial, y **comprobado otra vez el 27 de septiembre de 2026** ([decisión 0054](../decisiones/0054-estook-tpv-y-uber-eats-comprobado.md)), que corrigió tres cosas: el aviso `orders.release` estaba mal descrito, faltaba cómo autoriza el restaurante, y faltaba que solo una aplicación por tienda puede aceptar pedidos. Lo que sigue es lo que la API **ofrece de verdad**, no lo que sería cómodo suponer. Las fuentes, al final del apartado.

**Cómo se entra.** APIs REST con JSON. Hace falta cuenta de desarrollador, empezar en el entorno de pruebas, firmar su acuerdo y **la aprobación por escrito de Uber**: no es una API abierta, se solicita.

**Dos autorizaciones distintas, y las dos hacen falta:**

| Qué                                  | Cómo                                                                        | Alcance (_scope_)                                                                                                                                              |
| ------------------------------------ | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **El restaurante autoriza a Estook** | OAuth 2.0 con código de autorización: el dueño entra en Uber y dice «sí»    | `eats.pos_provisioning`                                                                                                                                        |
| **Estook trabaja con sus tiendas**   | OAuth 2.0 con credenciales de cliente; el token dura 30 días y se reutiliza | `eats.order` (aceptar, rechazar, cancelar), `eats.store` (tienda y carta), `eats.store.status.write` (abrir y pausar), `eats.store.orders.read`, `eats.report` |

**Dar de alta una tienda.** Con la autorización del dueño, Estook lista sus tiendas, **empareja cada una con su local por la dirección** —no por un nombre, que puede repetirse— y activa la integración en esa tienda (`POST /eats/stores/{store_id}/pos_data`). Uber confirma con el aviso `store.provisioned`; al quitarla, `store.deprovisioned`. Cada tienda de Uber tiene su `store_id`, y **cada local de Estook guarda el suyo**.

> **La regla que decide si se puede conectar.** Para aceptar o rechazar pedidos hay que ser **el _order manager_ de esa tienda**: la aplicación nombrada para gestionar sus pedidos. **Hay una por tienda.** Si el local ya gestiona Uber Eats con otro TPV o con un integrador, Estook no puede aceptar a la vez: o pasa a serlo Estook, o no se conecta. La pantalla de conexión lo tiene que decir antes de empezar, no después de fallar.

**Los avisos que llegan.** Uber avisa por webhook, y cada petición lleva la cabecera `X-Uber-Signature`: **una firma HMAC-SHA256 del cuerpo, con el secreto del cliente como clave, en hexadecimal y en minúsculas**. Se comprueba antes de hacer nada.

| Aviso                                       | Qué significa                                                                                                                                               |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `orders.notification`                       | Hay un pedido nuevo                                                                                                                                         |
| `orders.cancel`                             | Se ha cancelado un pedido                                                                                                                                   |
| `orders.scheduled.notification`             | Hay un pedido programado, si la tienda los tiene                                                                                                            |
| `orders.release`                            | **El repartidor ha llegado cerca**, si la tienda tiene la salida rápida encendida. **No es un cambio de estado cualquiera**, como se decía antes del 27-sep |
| `order.fulfillment_issues.resolved`         | El cliente ha contestado a un cambio propuesto (un plato que falta)                                                                                         |
| `store.provisioned` · `store.deprovisioned` | Se ha dado o quitado el acceso a una tienda                                                                                                                 |
| `store.status.changed`                      | La tienda se ha abierto o pausado                                                                                                                           |

**Si Estook no contesta, Uber reintenta**: a los 10 segundos y después con espera creciente, hasta siete veces. **Un aviso puede llegar dos veces**, y por eso la idempotencia por identificador no es opcional.

**El detalle que decide la arquitectura.** Al recibir el aviso hay que devolver un `200` con cuerpo vacío, y **después aceptar o rechazar el pedido explícitamente en menos de 11 minutos y medio**; pasado ese tiempo, Uber lo cancela solo. **Y a los 90 segundos sin respuesta, Uber llama por teléfono al restaurante.** O sea: la aceptación tiene que salir en segundos, no en minutos.

Eso significa que **el webhook no puede hacer el trabajo**: acusa recibo, encola, y otro proceso trae el pedido completo y responde. Encaja exactamente con la bandeja de salida y la cola de trabajos que ya existen desde M2.

**Lo que se usa del pedido y de la tienda.**

| Para qué                             | Qué ofrece Uber                                                                                                   |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Traer el pedido completo             | `GET /eats/order/{order_id}`: platos, opciones, notas del cliente, instrucciones de entrega, tiempos, importes    |
| Aceptar, con la hora a la que estará | `POST /eats/orders/{order_id}/accept_pos_order`, con `pickup_time` y nuestra referencia (`external_reference_id`) |
| Rechazar                             | `POST /eats/orders/{order_id}/deny_pos_order`                                                                     |
| Cancelar                             | `POST /eats/orders/{order_id}/cancel`                                                                             |
| Corregir el carrito                  | `PATCH /eats/orders/{order_id}/cart`                                                                              |
| **Subir la carta del canal**         | `PUT /eats/stores/{store_id}/menus` · **sustituye la carta entera**                                               |
| **Agotar o recuperar un plato**      | `POST /eats/stores/{store_id}/menus/items/{item_id}` · **solo si la carta se subió por la API**                   |
| **Abrir o pausar la tienda**         | Con `eats.store.status.write`, sin tocar el horario                                                               |

> **Decidido el 11-dic-2026 ([0180](../decisiones/0180-m29-uber-eats-antes-de-la-auditoria-y-para-llevar.md), apartado 3): se usa la API de pedidos nueva**, la _Order Fulfillment API_ (1.0.0), con los avisos en la versión «1.0»; las rutas de la tabla de arriba son las de la versión anterior. Las nuevas, leídas en su referencia: `GET /v1/delivery/order/{order_id}`, y `POST /v1/delivery/order/{order_id}/` + `accept` (con `ready_for_pickup_time`), `deny` (con `deny_reason`), `cancel`, **`ready`** (marcar listo) y **`update-ready-time`** (retrasar la hora, antes de marcarlo listo). La tienda: `update-store-status` (pausar con hasta cuándo, o abrir; no depende de la carta) y `update-store-prep-time`, que pone **el tiempo de preparación de la tienda** (`default_prep_time`, en segundos) y **el retraso** sin cerrar (`delay_config`, hasta 30 minutos). **Aceptar no necesita hora**: sin `ready_for_pickup_time` vale el tiempo de la tienda, que Estook le manda desde Ajustes. **La carta**: si se sube por la API (`PUT …/menus`), sustituye a la de Uber Eats Manager y ya no se toca allí; agotar un plato desde fuera solo funciona con la carta subida así. Con la versión nueva, **la cancelación llega como `orders.failure`**. **El esquema del pedido —impuestos, promociones, comisión, cliente y entrega— se lee entero de la referencia al construir**, no de este resumen.

**Antes de abrirlo a todos los locales.** Uber hace una **verificación de punta a punta** de la integración antes de dar acceso de producción, y pide empezar por **un local piloto que mantenga un 98 % de pedidos entrados bien durante al menos tres días**, avisando a su responsable de cuenta una semana antes. Y hay que decírselo al local: **deja de teclear los pedidos de la tablet de Uber en su TPV**.

**La arquitectura:**

```
UBER EATS
    ↓  webhook firmado
ESTOOK · verificar firma, acusar recibo 200, encolar
    ↓
TRABAJO · traer el pedido completo por API
    ↓
ADAPTADOR · transformar al modelo interno de pedidos
    ↓
POSTGRESQL
    ↓
Ventas · Almacén · Escandallos · Carta · Analitica · Fogon
```

**Las reglas, que son las de siempre:**

- Los pedidos se transforman **al modelo interno de Estook**. No se crea una estructura paralela: sería una segunda fuente de verdad.
- Idempotencia por identificador de pedido, porque un webhook se reintenta.
- Auditoría, registro de eventos, reintentos y recuperación tras pérdida de conexión.
- Estook puede aceptar, rechazar, cancelar o marcar como preparado **desde su interfaz**, siempre que la API lo permita.
- **Uber Eats es un canal externo**: el cliente le paga a Uber, y su pedido **no pasa por el cobro de la sala**. Si el local cobra con Estook, **sí entra en su cocina** como una comanda más, y lo agotado en Estook se agota en Uber (Anexo, 10.8).
- **Quién factura un pedido de plataforma** —el restaurante, o la plataforma en su nombre— **lo dice el asesor** antes de que un pedido de reparto emita nada (Anexo, 4.6 y 10.8).

**Y el modelo común**, porque Uber Eats no va a ser el único:

```
Uber Eats ─────┐
               │
Glovo ─────────┤
               ├──→ ADAPTADORES ──→ ESTOOK
Just Eat ──────┤
               │
TPV ───────────┘
```

Cada proveedor tiene su adaptador; todos transforman a los modelos internos.

**Glovo y Just Eat, leído el 12 de diciembre de 2026** ([lo investigado](../legal/lo-investigado.md), F): las dos tienen una API oficial para que un TPV reciba sus pedidos, y el acceso lo da la plataforma. **Glovo** tiene la **Partners API**, que se pide por correo con las direcciones de los avisos y tiene entorno de pruebas; deja aceptar, cancelar con motivo, marcar listo, cerrar un rato, la carta y lo agotado. **Just Eat** tiene **JET Connect** (antes Flyt), que funciona en España. Allí el pedido se acepta en la tablet de Just Eat y llega al TPV ya aceptado; deja lo agotado, la carta y desconectar el local, pero no «listo». **Las dos dejan la factura al restaurante**, al contrario que Uber (Anexo, 10.8).

**Fuentes (leídas el 27-sep-2026):** [autenticación y alcances](https://developer.uber.com/docs/eats/guides/authentication) · [avisos y su firma](https://developer.uber.com/docs/eats/guides/webhooks) · [alta de tiendas](https://developer.uber.com/docs/eats/guides/integration-activation-flows) · [pedidos](https://developer.uber.com/docs/eats/guides/order-integration) · [aceptar un pedido](https://developer.uber.com/docs/eats/references/api/v1/post-eats-order-orderid-acceptposorder) · [carta](https://developer.uber.com/docs/eats/guides/menu-integration) · [salir a producción](https://developer.uber.com/docs/eats/guides/going-live) · [cambios de la API](https://developer.uber.com/docs/eats/api-change-log) · [Glovo Partners API](https://api-docs.glovoapp.com/partners/index.html) · [JET Connect](https://developers.just-eat.com/documentation/jet-connect/pos-integration-flow).

---

# 11 · Las claves: dónde vive cada una

**Ninguna clave se escribe en el repositorio.** El detalle de cada una —su nombre
exacto, dónde se pone y qué la usa— está en [`config/claves.md`](../../config/claves.md).
En corto:

| Dónde vive                               | Qué hay                                                                                                              | Lo ve el navegador |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------ |
| **GitHub → Variables**                   | Lo público que va dentro de las páginas: la dirección de Supabase y de la API, la clave publicable, el DSN de Sentry | Sí, y no pasa nada |
| **GitHub → Secrets**                     | Desplegar la API; y, con la copia, la dirección de la base y la contraseña de la copia                               | No                 |
| **Supabase → Edge Functions → Secrets**  | Todo lo del servidor: la base, Stripe, Resend, Google, la clave de servicio, la IA                                   | No, jamás          |
| **Supabase → Vault**                     | El secreto del reloj (lo genera la migración `0047`); y las claves de Verifacti, una por NIF (M20B)                  | No, jamás          |
| **El ordenador de Richi** (`.env.local`) | La dirección de la base y la clave de servicio, para las herramientas                                                | No                 |

**Si una clave se filtra**, se regenera en su panel de origen y se cambia donde vive. No
se toca código. **Mudarse a Cloudflare no mueve ninguna**: solo añade dos secretos en
GitHub para publicar ([0061](../decisiones/0061-el-orden-y-la-infraestructura.md)).

---

# 12 · Desplegar, y volver atrás

| Qué                       | Cómo                                                                                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Las páginas**           | Se publican solas al fusionar en `main` (flujo «Publicar»)                                                                                                    |
| **La base**               | **Primero fusionar, después migrar, después desplegar.** Las migraciones son numeradas, reversibles y se comprueban en GitHub; una aplicada no se edita nunca |
| **La API**                | Flujo «Desplegar la API», a mano, escribiendo «desplegar». No deja pasar si la base va por detrás del código                                                  |
| **Comprobar**             | `.\estook.cmd bd:comprobar-api` lee la base de verdad: migraciones, consultas y comandos, y el reloj                                                          |
| **Volver atrás: páginas** | Volver a publicar el commit anterior                                                                                                                          |
| **Volver atrás: la API**  | En Actions, repetir la vuelta buena anterior de «Desplegar la API» ([si algo se cae](../si-algo-se-cae.md)). Va con la base ya cambiada                       |
| **Volver atrás: la base** | `.\estook.cmd bd:revertir` deshace la última migración; con datos nuevos, **solo con la copia delante**                                                       |
| **Estook TPV**            | Las actualizaciones de los terminales las decide el local (8); una versión incompatible se avisa antes                                                        |

**`main` está protegida**: nada entra sin pull request y sin las tres comprobaciones
(Calidad, Construcción y presupuestos, Migraciones reversibles).

---

# 13 · Copias de seguridad y recuperación

| Qué                                                      | Estado                                                                                                                                                                                         |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Copia semanal de la base, cifrada, fuera de Supabase** | **Encendida desde el 27-nov-2026**: GitHub, cada lunes de madrugada, noventa días, y **se ensaya entera en el mismo flujo**: se descifra, se restaura aparte y se comparan los permisos (0219) |
| **Copia de los ficheros** (logos, fotos, cartas)         | En el mismo flujo                                                                                                                                                                              |
| **Copia diaria de siete días**                           | Con Supabase Pro, en la misma mudanza y **antes del primer cliente de pago** ([0061](../decisiones/0061-el-orden-y-la-infraestructura.md))                                                     |
| **Recuperación a un punto exacto en el tiempo**          | Con el TPV en marcha: con tickets, perder un día no vale                                                                                                                                       |
| **Cómo se restaura**                                     | Paso a paso en [`docs/copias-de-seguridad.md`](../copias-de-seguridad.md), con lo que no va en la copia (el secreto del reloj en el Vault, los secretos de las funciones)                      |

---

# 14 · Saber qué ha pasado

- **Cada acción lleva su hilo** (correlación) desde el toque en la pantalla hasta la
  base y la auditoría: es lo que contesta «¿qué pasó cuando Sara tocó ese botón?».
- **Los errores del navegador van a Sentry**, sin datos personales. **Los del servidor**
  van también, con el mismo hilo ([0061](../decisiones/0061-el-orden-y-la-infraestructura.md)),
  y el panel interno los busca por él.
- **`/salud/entera`** dice si van la API, la base y el reloj, y contesta un 503 si algo no va: es lo que vigila Sentry desde
  fuera (0219).
- **El reloj deja su latido**, y `bd:comprobar-api` lo dice en rojo si se para.
- **Con el TPV, cada terminal late**: su versión, su conexión, la de su impresora y su
  último error. Si un restaurante llama diciendo «no me va el TPV», soporte lo ve antes
  de preguntar.

---

# 15 · Rendimiento y escala

**Lo que se mide y bloquea es el tiempo**, no el tamaño (B7 del Plan): abrir una app,
200 ms; el Panel con un año de datos, 1 s; una ficha, 300 ms; el buscador, 150 ms; la
carta digital en 4G, 1 s. **Y en Estook TPV**, marchar a cocina se ve en la pantalla de
cocina en menos de 2 segundos.

| Locales   | Qué aguanta                                           | Qué se rompe si no se hace nada                                                             | Qué se hace                                                    |
| --------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| **1–10**  | Todo                                                  | Sin copias, un fallo es para siempre                                                        | La semanal, ya encendida; Pro antes del primer cliente de pago |
| **100**   | La API, la base, la seguridad por filas, el agrupador | El reloj de una pasada; los errores del servidor sin ver; el Panel de un año sin agregados  | Reloj por tandas, Sentry del servidor, región, agregados (M21) |
| **1.000** | El diseño: datos por local e idempotencia             | Las conexiones en tiempo real de miles de terminales y pantallas; el tamaño de la auditoría | Comprobar los límites del plan antes de M20A; partir por meses |

**La API se ejecuta junto a la base.** Supabase la lanza en la región más cercana al
usuario; como cada petición consulta varias veces la base, se fija la de la base y se
mide antes y después ([0061](../decisiones/0061-el-orden-y-la-infraestructura.md)).

---

# 16 · Seguridad

- **Tres capas de aislamiento** entre locales: el despachador, las políticas de la base
  y las pruebas que llaman a la API a pelo.
- **El login es nuestro**: contraseñas y PIN derivados, tiempos iguales acierte o falle,
  bloqueo a los cinco intentos contado en la base, segundo factor exigible, y retirar el
  acceso corta al instante.
- **El PIN es único por local** (índice único con la sal del local) y **lo genera el
  sistema**, así que elegirlo nunca revela el de otro. En los aparatos del local basta él;
  **en Estook, nunca solo**: antes va el código de su correo. A la plantilla se le guarda la
  huella de la llave de ese aparato, 90 días; a quien tiene algún otro puesto en cualquier
  sitio, la llave le vale para un inicio de sesión y se borra. Lo decide el servidor con sus
  puestos de ese momento, y los diez fallos se cuentan aparte de los del local
  ([0228](../decisiones/0228-quien-tiene-pin-entra-con-su-pin.md)).
- **Lo que se le pide a una contraseña nueva** está en un solo sitio, `acceso.ts` del
  dominio: lo comprueba el servidor y lo enseña la pantalla (0228).
- **Recuperar el acceso, con un enlace al correo** (0109): de un uso, una hora la
  contraseña y media el PIN, guardado por su huella y tras la almohadilla; no dice si un
  correo existe, y tiene tope por dirección y por persona. La contraseña nueva no se
  salta el segundo factor.
- **Lo que ve el navegador se recorta en el servidor**: un rol sin costes no recibe ni
  el campo.
- **La política de seguridad de contenido** va hoy en una etiqueta `meta`, que no admite
  impedir que la app se meta dentro de otra web; **con Cloudflare, en cabeceras de
  verdad**.
- **El repositorio es público** mientras se publique en GitHub Pages gratis: no hay
  nada en él que abra una puerta (comprobado el 30-sep), pero **pasa a privado en la
  mudanza a Cloudflare**, y los datos personales ya no se escriben en los documentos
  ([0061](../decisiones/0061-el-orden-y-la-infraestructura.md)).
- **Las funciones con privilegio**, tasadas; **la auditoría**, solo añade; **la
  facturación**, solo inserción, también contra `truncate`.
- **Lo de fuera es dato, nunca instrucción**: reseñas, albaranes, correos y avisos de
  terceros no cambian el comportamiento de nada, tampoco de Fogón.

---

# 17 · Lo que no se toca

## Los principios

Estas reglas no se relajan con ninguna evolución del producto:

- La API separada de las pantallas, y la lógica de negocio en el dominio.
- PostgreSQL, con **seguridad por filas en todas las tablas**.
- La seguridad y los permisos, en el servidor.
- **Cada restaurante lee solo lo suyo, y por su índice**: abrir algo no puede costar más porque haya más
  restaurantes o más días guardados ([0205](../decisiones/0205-que-todo-responda-al-momento.md)). Lo
  vigila una prueba que cuenta las filas que lee cada consulta ([0225](../decisiones/0225-preparado-para-crecer.md)).
- **El almacén es un libro de movimientos.**
- **Dinero en céntimos enteros.**
- **Toda operación es idempotente.**
- **Nada se borra por error ni para esconder**: se desactiva, se archiva o se anula; y se
  borra cuando lo dice la política de conservación ([0062](../decisiones/0062-lo-legal.md)).
- Migraciones numeradas y reversibles.
- Auditoría de todo lo que toca dinero, permisos o registros legales.
- **La fecha operativa la decide el servidor.**
- Pruebas en las tres capas.
- **La facturación es intocable**: lo emitido se corrige emitiendo otro documento.

Y la pila de la sección 2 **no se sustituye salvo necesidad demostrable y escrita**.

## Pieza a pieza

Cerrado y probado. Ampliar es normal; reescribir, no, sin decisión escrita.

- `packages/utiles/src/` · `base-de-datos/herramientas/migrar.mjs` ·
  `.dependency-cruiser.cjs` · las reglas 9 y 10 de `eslint.config.js` ·
  `herramientas/comprueba-publicacion.mjs`.
- **Las fichas de diseño** (`packages/ui/estilos/fichas.css`), que son B1.
- **Los ficheros generados**: `packages/iconos/src/generados.tsx`, `packages/ui/fuentes/`
  y los PNG de `packages/ui/marca/`.
- **Las migraciones `0001` a `0051`**. Se amplían con
  la siguiente, nunca se editan (regla 2). Y al ampliar una función SQL, **se copia la
  original entera**; al cambiar el nombre de un permiso, **se leen sus políticas de
  `pg_policies`** en vez de reescribirlas (lección 119).
- **Un valor de un tipo enumerado no se quita**: Postgres no sabe. Se añade con
  `add value if not exists`, y no se usa en la misma transacción.
- **Lo que va a una columna JSON se escribe `${…}::text::jsonb`**, y **las listas,
  `${comoLista(…)}::text::tipo[]`** ([0029](../decisiones/0029-lo-que-va-a-jsonb-viaja-como-texto.md)).
- **El libro de movimientos.** Solo se añade; un error se enmienda con otro movimiento.
  `estook.existencias` es una vista. Todo lo que mueve género pasa por `apuntar`, y **su
  candado es `pg_advisory_xact_lock`** ([0026](../decisiones/0026-la-merma-tiene-motivo-y-partida.md)).
  **Una merma no tira más de lo que hay** (`sePuedeTirar`).
- **Un lote no se borra: se retira**; **un producto con género no cambia de unidad**.
- **Cuál es el precio vigente lo dice `estook.precios_vigentes`** (`0044`), y una lista
  lo pide **de una pasada**. **El valor de la cámara** se calcula en un solo sitio,
  `elValorDeLaCamara`.
- **La factura no mueve género**, y **los importes de compra van sin impuestos**
  ([0032](../decisiones/0032-las-compras-se-mandan-se-reciben-y-se-concilian.md),
  [0033](../decisiones/0033-los-precios-de-compra-se-guardan-sin-iva.md)).
- **La aritmética vive en `packages/dominio`.** Ni un disparador suma stock ni pondera
  precios (regla 6).
- **Quién ve las horas de quién lo decide `estook.a_quien_lleva`**; quién ve qué del
  Calendario, la política de su tabla; y quién gestiona a quién,
  `servidor/aplicacion/jerarquia.ts` ([0034](../decisiones/0034-nadie-gestiona-a-su-igual.md)).
- **«En línea» y «última vez» los contesta la base** (`esta_en_linea` y
  `visto_por_ultima_vez`).
- **Las funciones `security definer`** son la puerta de atrás y están tasadas: una prueba
  las cuenta con sus nombres —**45 en `estook`** (la última, `quien_recibe`, de la `0050`) y **6 en
  `plataforma`**— y otra
  comprueba que **ninguna la puede ejecutar nadie más que la API** (`0043`).
- **`sinRecordar`** salta la idempotencia, y solo lo lleva `sigo_aqui`; una prueba tasa
  la lista. Lo que suma, resta o crea algo se recuerda siempre.
- **El pago** (0048): **la puerta del pago está en el despachador** (`porQueNoPasaElPago`),
  no en la pantalla; **lo que pasa sin pagar lo declara la operación** (`sinPagar`) y una
  prueba tasa la lista; **cómo está una cuenta lo dice el dominio** (`comoEstaLaCuenta`,
  con los siete días contados por la hora, sin que nadie cambie el estado); **lo que
  dice Stripe se vuelve a leer a Stripe**, con la firma comprobada y cada aviso una vez;
  **la versión de su API va fija** (`VERSION_DE_STRIPE`); y **lo de Stripe en
  `plataforma` solo lo lee el sistema** (`enNombreDelSistema`). «Plan y facturación» es de
  la organización: se lee con `cuenta.laLlevo`, no de los permisos del local.
- **El reloj** (0016, 0048): `pg_cron` llama cada hora a `/tareas/latir` con un secreto
  que **generó la migración** (en el Vault; en la base solo su huella). Lo del día, una
  vez, a partir de las 8 de Madrid. **Las rutas que no son de la app van fuera de `/v1`**:
  otra ruta que empiece por `/v…` deja al enrutador de Hono sin encontrar ninguna.
- **El mosaico** (0045): varias tarjetas en una pantalla van en `Mosaico`. Y lo elegido va
  en `bg-texto text-superficie`, nunca en `bg-charcoal`, que en oscuro no se lee.
- **Los atajos son uno** (`usarMisAtajos`), y **el Panel de fábrica sale del puesto**
  (`elPuestoDe`, por permisos, nunca por nombre de rol).
- **Lo de hoy no cuenta nada por su cuenta** (`lo_de_hoy` y `loDeHoy`); **sin nada, no se
  pinta**, y en el móvil sale plegado. **La caja y las cifras cuentan con la jornada; las
  caducidades y las compras, con el calendario.**
- **El semáforo cuenta como las cifras** y lo pinta el dominio (`lasCifrasDelSemaforo`);
  la merma, **en fracción de lo comprado**.
- **La dirección de la carta no se cambia nunca** (la pone la base al nacer el local y la
  lleva un QR impreso), y **la página de la carta es la `404.html` del sitio**.
- **La API entra en Postgres por el modo transacción** (`laPuertaDeLaApi`). Nada de la API
  puede usar la conexión fuera de `begin`.
- **Solo `sin_sesion` manda a entrar.** Cualquier otro fallo de `quien_soy` se reintenta.
  Y **`quien_soy` pone al día una sesión que se ha quedado sin local** (la de quien entró
  sin pagar y ya ha pagado).
- **En una lista, la etiqueta solo si avisa** (`avisa`).
- **La línea de las cifras** no lleva nada redondo dentro del SVG que se estira
  (`formasDeLaTendencia`). **El «+» se aparta al bajar** solo por debajo de `lg`. **Lo
  que aparece encima de un botón ocupa su sitio desde el principio** («Continuar con
  Google» en la puerta).
- **La red de debajo de cada pantalla** (`SiAlgoFalla`).
- **La zona segura del móvil** (`env(safe-area-inset-top)`) y **los campos a 16 px como
  mínimo en pantallas táctiles** (`base.css`).
- **Qué ajustes hay, dónde viven y quién ve cada uno**, en `pantallas/lasSeccionesDeAjustes.ts`, también con las
  direcciones de antes ([0272](../decisiones/0272-los-ajustes-nuevos.md)). **Cómo va cada uno**, en `ajustes/comoVanLosAjustes.ts`.
- **Las cifras con flecha**: una sola tarjeta, `TarjetaDeIndicador`, y cada cifra en el
  dominio, contada como la pantalla de la que sale.
- **El modo cocina se hace en `cocina.css`**, y los ajustes del aparato se aplican en la
  raíz (`Aplicacion.tsx`).
- **Los catálogos**: el de navegación (`packages/ui/src/apps.ts`), el de widgets
  (`packages/ui/src/panel/catalogo.ts`) y el de acciones (`apps/app/src/acciones/catalogo.tsx`).
- **El catálogo de referencia** (`0021`): se corrige con una migración.
- **La puerta del admin** (0041): toda operación del admin declara `soloAdmin` y empieza
  por `admin_`.
- **Qué pide cada indicador vive en `@estook/permisos`** (`LO_QUE_PIDE_EL_INDICADOR`).
- **Google, solo por la API y por su puerto**, y todo lo que lo llama pasa antes por
  `contar`, que es el tope.
- **El precio de venta no vive en el producto**: es del plato, en la carta (M10).
- **Los vacíos** (0046): todo `EstadoVacio` lleva su dibujo, que **solo se importa con
  `import()`**. Lo filtrado que no está va en `NadaConEso`.
- **El acento como texto va en `acentoParaTexto`**: en claro no llega a 4,5:1.
- **Las capturas de referencia son las de Linux**, con **Ubuntu fijo**. Una pantalla que
  cambia a propósito se da por buena con `pnpm capturas:traer` y **mirándola**. **Con
  Vera no entra ninguna otra prueba.**
- **Las fotos de producto** (0046): la fila guarda claves, nunca direcciones, y los
  enlaces se firman **de una tanda**.
- **Almacén e Inventario** (0049): la app es **Almacén** (`/almacen`, `app.almacen`) y
  contar la cámara es **Inventario**. Por dentro, el acto de contar sigue siendo
  `recuento` (tipo de movimiento, `cerrar_recuento`, `accion.cerrar_recuento`). Las
  direcciones viejas llevan a las nuevas (`direccionesViejas.ts`); la historia no se
  reescribe.
- **Lo congelado no caduca** (0049): no sale entre lo que caduca; avisa por lo que lleva
  congelado (`congelado_aguanta_meses`, tres por defecto) y congelar no pregunta la
  caducidad. El día lo cuenta la base; qué se dice, `congelado.ts`.
- **El Tablón** (0049): escribe cualquiera del local, a su nombre; quita su autor o quien
  ve Equipo; la cocina no ve lo de sala ni al revés. Con hora, sale en «Hoy» y en el
  Calendario **leído de su tabla**, no copiado.
- **La carta subida** (0049): páginas en imagen, subidas de una en una y **publicadas de
  una vez**; solo claves de `cartas/<su local>/`.
- **En el iPhone** (0049): **nada se esconde con `:has(:empty)`** (`usarSinNadaDentro`; lo
  tasa `sin-has.prueba.ts`), y **lo pegado abajo lleva `--desfase-abajo`** y se aparta
  con el teclado (`anclaAbajo.ts`).
- **Las semillas se cargan por orden alfabético**: su nombre es su turno (lección 118).
- **El lector** (L): un código se busca por `codigo_de_barras` exacto; lo nuevo va al
  alta con él puesto; Open Food Facts **solo propone**, y solo para códigos de tienda; y
  un lector de mano se reconoce por su velocidad (`esDeUnLector`), fuera de los campos. La
  única excepción de `.dependency-cruiser.cjs` para él es su fichero WebAssembly (`?url`),
  que la herramienta no sabe resolver.
- **Los clientes del admin** (0050): el admin **lee** a sus clientes solo por las funciones
  de la `0049` (`los_clientes`, `un_cliente`, `el_uso_de`, `lo_que_hacen_los_clientes`),
  que devuelven lo justo y comprueban ellas mismas que quien pregunta es admin o el reloj.
  **Lo que el admin toca del cliente llega a la auditoría del cliente**
  (`anotar_desde_el_admin`). **La actividad cuenta el trabajo, no montar la cuenta**, y la
  decide el dominio (`laActividad`). **El correo de acceso solo cambia con el enlace del
  correo nuevo**, que hay que pulsar; en la base, solo huellas.
- **Una prueba no fija el día si la base apunta con `now()`**: cuenta desde hoy (lección
  120).
- **Nada del Panel se esconde por vacío** (0051): cada tarjeta dice su vacío, «Hoy» es una
  línea y el Tablón también. **Las mermas son el quinto destino de Almacén**
  (`/almacen/mermas`; la dirección de antes lleva allí). **Google y el punto exacto van
  juntos en Tu local**, y el marcado a mano manda. **Lo que no es de alguien lo devuelve
  al Panel diciéndoselo.**
- **La campana** (0052): **los avisos los escribe el sistema** (`enNombreDelSistema`, que se
  puede anidar) en la misma transacción que lo que los provoca; cada uno solo lee los
  suyos y solo marca «leído» (lo cuida un disparador). **A quién le llega lo dice
  `estook.quien_recibe`, y solo al sistema.** Qué avisos hay, qué dicen y cómo vienen de
  fábrica, en el dominio (`avisos.ts`); qué pide cada uno, en `LO_QUE_PIDE_EL_AVISO`; y de
  cada evento su aviso, en `lo-que-avisa.ts`. **Uno por cosa y persona.** **El correo sale
  con el comando ya guardado** (el despachador) y lo reintenta el reloj; **sin campana no
  hay correo**. «Hoy» es lo que hay que hacer; la campana, lo que ha pasado: no se mezclan.
  **La campana no se esconde nunca**, tampoco en el modo cocina.
- **Lo que avisa el reloj** (0053): se cuenta **a nombre de quien lo recibe**
  (`comoSiFuera`, en `lo-que-avisa-el-reloj.ts`), con sus permisos, y cada local en su
  punto de guardado; sus fallos no hacen repetir el día. **Como sistema, el reloj solo lee
  qué locales hay y pone su ficha de Google** (tres políticas de la `0051`). Solo cuentas
  al día o en prueba. «Mañana toca pedir» **no prepara el pedido**: lo prepara tocarlo.
- **El pedido sugerido** (0053): el gasto se reparte por días de la semana con 14 días de
  historia o más (`pesosDeLaSemana`) y **lo mandado que no ha llegado se descuenta**; la
  cuenta sigue siendo una, `cuantoPedir`, para la ficha, el pedido y «Hoy».
- **Los informes** (0053): periodos cerrados, **las cifras por el camino de las tarjetas**
  (`calcularElIndicador`), las frases en el dominio (`informes.ts`), y el enlace del correo
  con la fecha (`?del=`). **Una cifra se escribe en un sitio**: `laCifraEscrita`.
- **La nota en Google** (0053): cada tres días y al mirarla si tiene más de uno, todo por
  `contar` (que vive en `nota-de-google.ts`); cada lectura deja su día en
  `estook.nota_en_google`, y solo el sistema la escribe.
