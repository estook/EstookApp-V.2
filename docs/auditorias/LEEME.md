# Las auditorías

> **El registro de cada auditoría**: cuándo fue, qué miró, qué encontró y dónde está escrita. Y
> **las que tocan**, cuyo puesto está en [el camino](../MAPA-de-modulos.md). Qué se mira y cuándo lo manda el
> [Plan, E5](../maestros/Estook-Plan-de-Desarrollo.md) ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md),
> sección 7): **nunca más de cuatro entregas de código sin una, y siempre antes de vender**.

## Las que tocan

| Cuál                                                | Cuándo                                          | Qué mira, sobre todo                                                                                                                         | Cómo está                                                                                   |
| --------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **[La auditoría a fondo](la-auditoria-a-fondo.md)** | Lo primero del camino (Richi, 22-dic)           | Estook App y Estook TPV enteros, en seis partes, una por chat. Sustituye a la «Revisión corta de seguridad» y a la «Auditoría de Estook TPV» | Hecha, las seis partes (25-dic). Falta pasar Claude Security a las apps, con el sí de Richi |
| **Auditoría 2**                                     | Con Estook Pay y Estook TPV para Android hechos | El cobro, la caja, sin internet, las apps nativas y la facturación en sus dos formas                                                         | Por hacer                                                                                   |
| **Auditoría 4**                                     | Antes de vender, con todo construido            | Entera, y los datos de los fichajes y del APPCC; y que el area manager solo vea sus locales                                                  | Por hacer                                                                                   |

## La lista, para no dejarse nada

**Seguridad**, llamando a la API a pelo y mirando la base: 1 · los negocios, separados · 2 · los
roles y los permisos · 3 · cada operación del servidor, con su puerta · 4 · los límites de cada plan
· 5 · la entrada y las sesiones · 6 · los datos de los empleados y de los clientes · 7 · el area
manager, solo en lo suyo.

**Calidad**: unitarias · de integración · de pantalla · de permisos · de sincronización · sin
internet · regresiones (`pnpm verifica`, `prueba:e2e:completa` y `prueba:semana`).

**Un fallo crítico para todo lo demás.** Cada hallazgo, con su arreglo y su prueba.

## Lo que dejó S1 (18-nov-2026)

- **Lo de un aparato** lo cierra la puerta del pago sin Pro desde la [0120](../decisiones/0120-estook-tpv-es-de-pro.md).
- **Lo de Estook TPV hecho desde Estook**, con la sesión de una persona, lleva la puerta
  `deEstookTpv` y también se cierra sin Pro ([0147](../decisiones/0147-s1-cada-plan-lo-suyo.md)).
  Lo que un local que deja Pro conserva (ver y descargar lo suyo, y lo que la ley pide sobre lo ya
  cobrado) está en una lista con su motivo, y una prueba obliga a decidir cada operación nueva.

## Las que ya se hicieron

| Cuándo | Cuál                                                                                                            | Qué miró                                                                                                                                                                                                                                                 |
| ------ | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 28-dic | [Cerrar un local y el APPCC](auditoria-2026-12-28-cerrar-un-local-y-el-appcc.md)                                | Las cinco entregas desde la del 27-dic: quién ve lo de quién, la tablet de cocina, que nada se borre y las fechas en veintiséis momentos de la semana. Ningún fallo nuevo de seguridad; queda subir las herramientas de las que avisa GitHub             |
| 27-dic | [Permisos, planes y dinero](auditoria-2026-12-27-los-planes-y-el-dinero.md)                                     | Al acabar Gestión, sobre las cuatro entregas de los planes. Cuatro fallos, arreglados con su prueba: el más grave, que dejar Pro cerraba Estook TPV en pleno servicio                                                                                    |
| 26-dic | [Las cuatro entregas del cobro al PIN](auditoria-2026-12-26-las-cuatro-del-cobro-al-pin.md)                     | Lo que pide el Plan cada cuatro entregas: Stripe al momento, Preparado para crecer, el datáfono y el móvil perdido, y el PIN de quien lleva un local. Los siete puntos de seguridad, con dos pruebas nuevas: el segundo factor con PIN y el area manager |
| 25-dic | [La auditoría a fondo, parte 6: el informe final](auditoria-2026-12-25-parte-6-el-informe-final.md)             | Todos los fallos de las seis partes por gravedad, los importantes vueltos a mirar, si Estook se puede vender y qué cuesta, y qué queda por probar y por decidir                                                                                          |
| 25-dic | [La auditoría a fondo, parte 5: legal, caídas y código](auditoria-2026-12-25-parte-5-legal-caidas-y-codigo.md)  | VeriFactu, los datos personales, el registro horario, la IA, la accesibilidad y las licencias, con su fuente; una copia recuperada de verdad; qué pasa si se cae cada cosa; versiones cruzadas; y el código                                              |
| 24-dic | [La auditoría a fondo, parte 4: un servicio de verdad](auditoria-2026-12-24-parte-4-un-servicio-de-verdad.md)   | Un servicio entero al azar, con dos aparatos a la vez, sin internet, con la impresora apagada y los pedidos de Uber y Glovo; cada botón del TPV y cada lectura, rota a propósito                                                                         |
| 24-dic | [La auditoría a fondo, parte 3: el dinero y las cifras](auditoria-2026-12-24-parte-3-el-dinero-y-las-cifras.md) | Cada cifra con la cuenta hecha a mano, comparada en todas las pantallas: descuentos, devoluciones, facturas, el IVA, la caja y Stripe                                                                                                                    |
| 23-dic | [La auditoría a fondo, parte 2: seguridad](auditoria-2026-12-23-parte-2-seguridad.md)                           | Quién ve y toca qué, entre empresas, locales y puestos; los despidos con la sesión abierta; las firmas de los avisos de fuera, los ficheros y las claves; y lo que no se ha podido comprobar                                                             |
| 23-dic | [La auditoría a fondo, parte 1: velocidad y capacidad](auditoria-2026-12-23-parte-1-velocidad-y-capacidad.md)   | Por qué el TPV y la app iban lentos, medido en tres aparatos con un año de datos; la carga con hasta 500 restaurantes a la vez; 72 horas encendido; y qué se rompe primero                                                                               |
| 27-nov | [La Auditoría 3, de todo](auditoria-2026-11-27-la-auditoria-3.md)                                               | Todo Estook: roles, cadenas, el TPV atacado con aparatos, ficheros, web sin sesión, dinero con números a mano, pruebas y documentos                                                                                                                      |
| 25-nov | [Las siete entregas desde S1](auditoria-2026-11-25-las-siete-entregas.md)                                       | Las migraciones 0119 a 0124, las nueve operaciones nuevas y los fallos de Richi; la cola de lo vendido, solo del sistema                                                                                                                                 |
| 18-nov | [S1 · Cada plan, lo suyo](auditoria-2026-11-18-cada-plan-lo-suyo.md)                                            | Los límites de cada plan en las 504 operaciones, y las pantallas de Esencial                                                                                                                                                                             |
| 28-oct | [La auditoría del 28 de octubre](auditoria-del-28-oct.md)                                                       | Que todo sea coherente: documentos, Estook TPV, tickets, caja, aparatos y roles                                                                                                                                                                          |
| 27-oct | [La auditoría de GitHub](la-auditoria-de-github-del-27-oct.md)                                                  | Las 60 últimas vueltas de la integración, cada rojo por dentro, y producción                                                                                                                                                                             |
| 20-oct | [La auditoría del 20-oct](auditoria-del-20-oct.md)                                                              | Estook entero, sin el TPV: seguridad, permisos, datos, cálculos, IA, pantallas y pruebas                                                                                                                                                                 |
| 14-oct | [Las bases firmes](auditoria-2026-10-14-las-bases-firmes.md)                                                    | Por roles: fallos, seguridad (qué ve quién, datos cruzados), base de datos y lo visual                                                                                                                                                                   |
| 14-oct | [La experiencia](auditoria-2026-10-14-la-experiencia.md)                                                        | Fallos, fallos de lógica y experiencia de uso, con datos de un mes                                                                                                                                                                                       |
| 9-oct  | [La auditoría del 9-oct](auditoria-2026-10-09.md)                                                               | Productos, cuentas, permisos por rol, gráficas, seguridad y sincronización; producción en solo lectura                                                                                                                                                   |
| 29-sep | [La auditoría profunda](auditoria-profunda-2026-09-29.md)                                                       | Todo el producto y sus documentos, con cada hallazgo y su gravedad                                                                                                                                                                                       |
| —      | La lista de la Auditoría de flujos sobre [M3](m3.md), [M5](m5.md) y [M6](m6.md)                                 | Cada módulo, al cerrarlo                                                                                                                                                                                                                                 |

Las del 8-nov (la pausa, sección 8 de la [0142](../decisiones/0142-la-pausa-del-8-nov.md)), la de las
facturas ([0138](../decisiones/0138-el-reloj-de-los-documentos-y-la-auditoria-de-las-facturas.md)) y la de
T6 · 1 ([0129](../decisiones/0129-quitar-la-empresa-y-la-auditoria-de-t6-1.md)) están escritas en su decisión.

## Cómo se escribe una

Un fichero aquí, `auditoria-AAAA-MM-DD-de-que.md`, con: **qué se miró** (los puntos de la lista) ·
**cómo** (qué se llamó, con qué rol y qué plan) · **qué salió**, de más grave a menos · **qué se
arregló**, con su prueba · y **qué queda**, con su entrega. Y su fila en la tabla de arriba.
