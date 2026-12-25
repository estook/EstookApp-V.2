# La auditoría a fondo · la lista

> **La única lista** de la auditoría de Estook App y Estook TPV enteros (la pidió Richi el 22-dic-2026). Va en **seis
> partes, una por chat**, cada una con su informe en esta carpeta. El chat que entra lee esto, hace **solo su parte** y no
> sigue con la siguiente hasta que Richi lo diga.

## Las reglas

1. **Con pruebas de verdad**, no solo leyendo código. Antes de tocar algo se mira todo lo que lo usa (el efecto rebote, 0186).
2. **Nada destructivo en producción**, ni dinero real, ni pruebas de carga contra la app real. Los ataques, contra la API de
   pruebas o una copia aparte. **Jamás se toca el borrado permanente de un NIF en Verifacti.**
3. **Cada fallo lleva**: gravedad (**P0** crítica, **P1** alta, **P2** media, **P3** baja), fichero y líneas, causa, impacto, módulos
   afectados, cómo se reproduce, solución y la prueba que lo demuestra.
4. **Un P0** se avisa a Richi y se arregla en el momento, con una prueba que falle sin el arreglo. Lo demás va en una lista por
   importancia, con recomendación, y **decide Richi**.
5. **El repositorio es público**: un fallo de seguridad sin arreglar no se escribe aquí, ni en un commit, ni en un pull request. Se apunta en
   la carpeta privada del ordenador de Richi (`C:\Users\rixy-\estook-auditoria-privada`), sin claves ni datos personales, y pasa al informe cuando el
   arreglo está en producción.
6. **Lo legal**, con la fuente oficial actual y citada. Lo dudoso se marca para un abogado o un asesor.
7. **No se cambia lo aprobado ni lo que hace una pantalla** sin preguntar. Lo que falla se arregla, no se quita. Si algo cuesta dinero, se
   dice antes.
8. **Lo que pide aparatos** (impresora, cajón, tablets, móviles) se le pide a Richi con pasos cortos y numerados.
9. **Al cerrar cada parte**: su informe en `docs/auditorias/`, esta lista y ESTADO al día, y todo en su pull request. En el chat, un resumen corto, lo que
   se necesita de Richi en pasos numerados, y el texto exacto que tiene que pegar en el chat siguiente.

**Cómo queda cada punto:** ✅ correcto y verificado · ❌ incorrecto · 🟡 funciona a medias · ⬜ pendiente de verificar · ➖ no construido.
**Lo que no se ha podido comprobar nunca se da por bueno**: se queda en ⬜ con lo que falta.

## Las seis partes

| Parte | Qué                    | Cómo está                                     | Informe                                                                               |
| ----- | ---------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------- |
| **0** | La preparación         | Hecha                                         | [El de la parte 1](auditoria-2026-12-23-parte-1-velocidad-y-capacidad.md), apartado 8 |
| **1** | Velocidad y capacidad  | Hecha (23-dic)                                | [Su informe](auditoria-2026-12-23-parte-1-velocidad-y-capacidad.md)                   |
| **2** | Seguridad              | Hecha (23-dic), con puntos por comprobar      | [Su informe](auditoria-2026-12-23-parte-2-seguridad.md)                               |
| **3** | El dinero y las cifras | Hecha (24-dic), con puntos que decide Richi   | [Su informe](auditoria-2026-12-24-parte-3-el-dinero-y-las-cifras.md)                  |
| **4** | Un servicio de verdad  | Hecha (24-dic), con puntos que decide Richi   | [Su informe](auditoria-2026-12-24-parte-4-un-servicio-de-verdad.md)                   |
| **5** | Legal, caídas y código | Hecha (25-dic), y contestado por Richi (0220) | [Su informe](auditoria-2026-12-25-parte-5-legal-caidas-y-codigo.md)                   |
| **6** | Informe final          | Hecha (25-dic)                                | [Su informe](auditoria-2026-12-25-parte-6-el-informe-final.md)                        |

## Parte 0 · La preparación

| N.º | Punto                                                                                                                                                                                  | Estado |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 0.1 | Esta lista, con las seis partes y todos los puntos                                                                                                                                     | ✅     |
| 0.2 | En el camino, lo primero: sustituye a la «Revisión corta de seguridad» y a la «AUDITORÍA de Estook TPV»; después va el APPCC. ESTADO, al día                                           | ✅     |
| 0.3 | Producción, mirada: las #319, #320 y #321 fusionadas, la base hasta la 0180 y la API desplegada                                                                                        | ✅     |
| 0.4 | Primer repaso de seguridad: `nadie-toca-lo-de-otro-negocio`, `nadie-toca-lo-de-otro-local`, `nadie-toca-con-un-aparato`, `cada-rol-ve-lo-suyo`, `roles-contra-la-base` y `despachador` | ✅     |
| 0.5 | Que lo último esté dentro de esas pruebas: nóminas, vacaciones, horas del mes y entrar con PIN                                                                                         | ✅     |

## Parte 1 · Velocidad y capacidad

Lo que nota Richi: el TPV va muy lento en casi todo (añadir platos, botones, acciones); Cobrar tarda un segundo en abrirse; cambiar de Almacén a otra
pestaña tarda segundos; iniciar sesión también va lento. **La meta: todo toque responde al instante, Cobrar se abre al momento y cambiar de pestaña
tarda menos de medio segundo.** Primero se mide, después se arregla lo claro y se vuelve a medir.

| N.º  | Punto                                                                                                                                                                                                                                | Estado |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| 1.1  | La tabla con el antes y el después, en un móvil normal, una tablet floja y un ordenador, con un año de datos. **Los aparatos, imitados**; con los de verdad, la prueba 94                                                            | ✅     |
| 1.2  | Cobrar: enseña «Cargando la cuenta» hasta que contestan la mesa y `la_caja` (`apps/tpv/src/caja/Cobrar.tsx`)                                                                                                                         | ✅     |
| 1.3  | El TPV no guarda lo leído ni un rato (`apps/tpv/src/Aplicacion.tsx`, sin `staleTime`); la app, un minuto (`apps/app/src/datos/cacheDeLaApp.ts`)                                                                                      | ✅     |
| 1.4  | Cuántas peticiones lanza cada toque, si van en fila y cuántos viajes hace cada una a la base (una que solo identifica ya tarda unos 110 ms)                                                                                          | ✅     |
| 1.5  | El permiso previo del navegador (`OPTIONS`), que suma unos 100 ms por cada dirección nueva                                                                                                                                           | ✅     |
| 1.6  | Que de verdad se use el servidor de Irlanda (0090), también en el TPV y en la primera petición                                                                                                                                       | ✅     |
| 1.7  | Enseñar lo guardado mientras contesta el servidor, sin que vuelva el fallo del 1-oct (se veía un momento el Panel de antes, 0090). **No se ha puesto**: ya no hace falta y traería el riesgo                                         | ➖     |
| 1.8  | Inicio de sesión, arranque y carga de todas las aplicaciones. **El TPV y la app, medidos; de la carta, la web y el admin, solo lo que pesan**                                                                                        | 🟡     |
| 1.9  | Las pantallas que se cargan al abrirlas; peso y repintados. **Los repintados se dieron por buenos sin medirlos a pantalla grande**: corregido en la [0206](../decisiones/0206-el-tpv-se-dibuja-sin-tirones.md)                       | ✅     |
| 1.10 | Consultas, índices, caché y peticiones innecesarias                                                                                                                                                                                  | ✅     |
| 1.11 | Fugas de memoria y consumo de procesador, memoria y almacenamiento; aparatos de pocos recursos                                                                                                                                       | ✅     |
| 1.12 | El TPV y la caja encendidos 24, 48 y 72 horas. **Con el reloj adelantado, sin fugas; en un Windows y un Android de verdad, por comprobar** (la 94)                                                                                   | 🟡     |
| 1.13 | Carga con 10, 100, 500, 1.000, 5.000 y 10.000 restaurantes con varios aparatos: de verdad hasta donde aguante una copia aparte, y lo demás calculado y dicho como cálculo. **De verdad, hasta 500; de 1.000 en adelante, calculado** | ✅     |
| 1.14 | La hora punta, con pedidos y cobros a la vez                                                                                                                                                                                         | ✅     |
| 1.15 | La capacidad real de hoy, qué se rompe primero, los límites del plan de Supabase y el coste de crecer                                                                                                                                | ✅     |

## Parte 2 · Seguridad

Pensando como un atacante, contra la API de pruebas o una copia aparte. **Lo que se queda en 🟡 y por qué**, en [su informe](auditoria-2026-12-23-parte-2-seguridad.md), apartado 4; lo que esté sin arreglar, solo en la carpeta privada.

| N.º  | Punto                                                                                                                                                                                                      | Estado |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 2.1  | Aislamiento absoluto entre empresas: base, API, ficheros, chat, avisos, Fogón y PDF                                                                                                                        | ✅     |
| 2.2  | Aislamiento absoluto entre locales: lo mismo                                                                                                                                                               | ✅     |
| 2.3  | **Roles y permisos, a fondo**: cada rol contra cada operación y cada dato, llamando a la API a pelo y no por la pantalla                                                                                   | 🟡     |
| 2.4  | Quién ve nóminas, sueldos, contratos, DNI, ventas y caja                                                                                                                                                   | ✅     |
| 2.5  | Que nadie se suba de rol ni toque a quien manda más                                                                                                                                                        | ✅     |
| 2.6  | El area manager, solo sus locales                                                                                                                                                                          | ✅     |
| 2.7  | Un empleado despedido, un cambio de rol con la sesión abierta y un móvil o una tablet robados: cuánto tardan en quedarse sin acceso                                                                        | 🟡     |
| 2.8  | Ataque 1 (**crítico**) · cambiar el ID y leer lo de otro                                                                                                                                                   | ✅     |
| 2.9  | Ataque 2 (**crítico**) · registrarse mandando `role: admin`                                                                                                                                                | ✅     |
| 2.10 | Ataque 3 (**crítico**) · entrar en `/admin` sin que el servidor valide                                                                                                                                     | ✅     |
| 2.11 | Ataque 4 · claves en el código del cliente                                                                                                                                                                 | ✅     |
| 2.12 | Ataque 5 · secretos en el historial de Git                                                                                                                                                                 | ✅     |
| 2.13 | Ataque 6 · cambiar el precio en la petición                                                                                                                                                                | ✅     |
| 2.14 | Ataque 7 · webhook de pago falso                                                                                                                                                                           | ✅     |
| 2.15 | Ataque 8 · usar un cupón 100 veces en paralelo                                                                                                                                                             | 🟡     |
| 2.16 | Ataque 9 · fuerza bruta a códigos y PIN (en Estook son 6 intentos; también los del TPV y los de fichar)                                                                                                    | 🟡     |
| 2.17 | Ataque 10 · engañar a Fogón para que suelte datos                                                                                                                                                          | 🟡     |
| 2.18 | Ataque 11 · un script en un perfil, un nombre o una nota que robe la sesión                                                                                                                                | ✅     |
| 2.19 | Ataque 12 · un fichero malicioso disfrazado de foto o PDF                                                                                                                                                  | ✅     |
| 2.20 | Ataque 13 · inyección SQL                                                                                                                                                                                  | ✅     |
| 2.21 | Ataque 14 · ransomware sin copias ni plan                                                                                                                                                                  | ✅     |
| 2.22 | Ataque 15 · intrusos dentro sin que salte ningún aviso                                                                                                                                                     | 🟡     |
| 2.23 | El resto de OWASP: autenticación, sesiones, tokens y contraseñas                                                                                                                                           | 🟡     |
| 2.24 | Cabeceras, CORS y direcciones que el servidor visita                                                                                                                                                       | 🟡     |
| 2.25 | Dependencias inseguras                                                                                                                                                                                     | 🟡     |
| 2.26 | Límites de peticiones                                                                                                                                                                                      | 🟡     |
| 2.27 | Uso gratis: pruebas encadenadas, funciones de un plan superior y suscripción caducada. Todo, validado en el servidor                                                                                       | ✅     |
| 2.28 | La comunicación entre aparatos en la red del local                                                                                                                                                         | ✅     |
| 2.29 | La caja para Windows y las apps compiladas                                                                                                                                                                 | 🟡     |
| 2.30 | Los webhooks y las integraciones: Stripe, Verifacti, Uber, Glovo y Tapaya                                                                                                                                  | ✅     |
| 2.31 | Abuso de servicios que cuestan dinero: Fogón, correo, avisos y ficheros                                                                                                                                    | 🟡     |
| 2.32 | Las cuentas de Richi: GitHub, Supabase, Stripe, Google, Resend, dominio y correo. Una lista con la doble verificación, quién tiene acceso y qué claves renovar. **Nunca se le pide una clave por el chat** | ⬜     |

## Parte 3 · El dinero y las cifras

Con la cuenta hecha a mano. **Hecha el 24-dic**: qué falta en cada 🟡, en [su informe](auditoria-2026-12-24-parte-3-el-dinero-y-las-cifras.md), apartado 2.

| N.º  | Punto                                                                                                                                                                       | Estado |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 3.1  | Stripe, en modo de prueba: altas, bajas, renovaciones y cambios de plan                                                                                                     | 🟡     |
| 3.2  | Stripe: pagos rechazados, caducados, pendientes y duplicados; webhooks y conciliación                                                                                       | 🟡     |
| 3.3  | Cobros del TPV: efectivo, mixtos, parciales, divididos y propinas                                                                                                           | ✅     |
| 3.4  | Cobros del TPV: descuentos y devoluciones totales y parciales                                                                                                               | ✅     |
| 3.5  | Sin cobros dobles; y qué pasa si se cobra y la app se cierra antes de registrarlo                                                                                           | ✅     |
| 3.6  | Tap to Pay: se revisa cuando exista                                                                                                                                         | ➖     |
| 3.7  | Caja: apertura, cierre, arqueo, cajas abiertas varios días y jornadas que pasan de medianoche                                                                               | ✅     |
| 3.8  | Tickets y facturas: numeración, simplificadas, completas, rectificativas, QR, y con y sin envío a VeriFactu                                                                 | ✅     |
| 3.9  | El IVA por producto, en el local, para llevar y a domicilio                                                                                                                 | ✅     |
| 3.10 | **Almacén: todo lo vendido descuenta igual**, en el local, para llevar, por Uber y por Glovo. El chuletón es el mismo producto se venda por donde se venda                  | 🟡     |
| 3.11 | Almacén: modificadores, extras e ingredientes compartidos                                                                                                                   | ✅     |
| 3.12 | Almacén: cancelaciones (hecho o sin hacer), mermas, rendimientos, inventarios y conversión de unidades                                                                      | ✅     |
| 3.13 | Escandallos y costes tras una compra nueva; histórico de precios                                                                                                            | ✅     |
| 3.14 | Cambiar un precio, un escandallo o un empleado no altera lo pasado                                                                                                          | ✅     |
| 3.15 | Ventas brutas, netas, descuentos, comisiones, márgenes, food cost, coste de personal, ticket medio e impuestos: los mismos números en Panel, Servicio, Negocio, TPV y Fogón | ✅     |
| 3.16 | Redondeos, fechas y zonas horarias                                                                                                                                          | ✅     |
| 3.17 | Nada duplicado ni huérfano                                                                                                                                                  | ✅     |
| 3.18 | Empleados: fichajes, turnos, vacaciones, horas y coste                                                                                                                      | ✅     |
| 3.19 | **Ya conocido**: un fichaje sin cerrar sigue sumando horas (0204, apartado 7). Arreglado: deja de sumar a las doce horas (0213)                                             | ✅     |

## Parte 4 · Un servicio de verdad

**Hecha el 24-dic**: cómo se probó cada punto y qué falta en cada 🟡, en [su informe](auditoria-2026-12-24-parte-4-un-servicio-de-verdad.md), apartados 2 y 6.

| N.º  | Punto                                                                                                                                                             | Estado |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 4.1  | Mesas: mover, unir, separar y dividir                                                                                                                             | ✅     |
| 4.2  | Cambiar o quitar platos ya mandados; pases, tiempos, cocina y barra                                                                                               | ✅     |
| 4.3  | Dos camareros en la misma mesa                                                                                                                                    | ✅     |
| 4.4  | Recuperar comandas si la app se cierra                                                                                                                            | ✅     |
| 4.5  | Sin internet: la comunicación por la red local y todo lo que debe funcionar                                                                                       | 🟡     |
| 4.6  | Lo pendiente se guarda aunque se reinicie el aparato, y sube solo sin perder ni repetir                                                                           | ✅     |
| 4.7  | Internet lento o que va y viene, conflictos, apagón y reinicio del router                                                                                         | 🟡     |
| 4.8  | Que se vea qué está hecho, pendiente o fallido                                                                                                                    | ✅     |
| 4.9  | Impresoras, cajones, comanderos y tablets: desconectar y volver a conectar                                                                                        | 🟡     |
| 4.10 | Uber Eats, Glovo y para llevar: pedidos, modificadores, descuentos, promociones, cancelaciones y comisiones. Lo que espere a Uber o a Glovo, dicho como pendiente | 🟡     |
| 4.11 | Fogón: datos reales del local, sin cifras inventadas y sin mezclar negocios                                                                                       | 🟡     |
| 4.12 | Fogón: límites por plan, coste por cliente, qué hace si se cae el proveedor y confirmación antes de cambiar algo importante                                       | ✅     |
| 4.13 | Todos los botones hacen algo; nada a medias ni simulado                                                                                                           | ✅     |
| 4.14 | Doble pulsación, acciones sin querer, mensajes de error, cargas y confirmaciones                                                                                  | ✅     |
| 4.15 | Móvil, tablet y ordenador; coherencia visual                                                                                                                      | ✅     |
| 4.16 | Pasos de más para camareros, cocineros y gerentes                                                                                                                 | 🟡     |
| 4.17 | El alta de un restaurante nuevo                                                                                                                                   | ✅     |
| 4.18 | Que el fallo de un módulo no bloquee el resto                                                                                                                     | ✅     |

## Parte 5 · Legal, caídas y código

**Hecha el 25-dic**: [su informe](auditoria-2026-12-25-parte-5-legal-caidas-y-codigo.md).

| N.º  | Punto                                                                                                                                     | Estado |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 5.1  | VeriFactu y la facturación (Anexo, las once condiciones)                                                                                  | ✅     |
| 5.2  | PCI DSS, en lo que nos toque                                                                                                              | ✅     |
| 5.3  | RGPD y LOPDGDD, privacidad, cookies, términos y contrato de encargado                                                                     | 🟡     |
| 5.4  | Registro horario y conservación de datos                                                                                                  | ✅     |
| 5.5  | Las normas de IA                                                                                                                          | ✅     |
| 5.6  | Si nos aplica la de accesibilidad                                                                                                         | 🟡     |
| 5.7  | Licencias de librerías, fotos, iconos, tipografías e integraciones                                                                        | ✅     |
| 5.8  | Copias: una restauración real, de principio a fin y cronometrada                                                                          | ✅     |
| 5.9  | El plan si se cae el servidor, la base, internet, la luz o un proveedor                                                                   | ✅     |
| 5.10 | Vigilancia: que nos enteremos nosotros antes que el cliente                                                                               | ✅     |
| 5.11 | Actualizar sin perder datos, poder volver atrás, y versiones distintas de la app y del TPV a la vez                                       | ✅     |
| 5.12 | Código duplicado, muerto o demasiado complejo, dependencias y deuda técnica. Sin rehacer nada por iniciativa propia                       | ✅     |
| 5.13 | Costes de infraestructura y servicios                                                                                                     | ✅     |
| 5.14 | La guía para la IA (`CLAUDE.md`, los de cada carpeta y ESTADO): que esté al día, que no mienta y que ahorre búsqueda. **No se crea otra** | ✅     |

## Parte 6 · Informe final

**Hecha el 25-dic**: [su informe](auditoria-2026-12-25-parte-6-el-informe-final.md), con todos los fallos por gravedad y si se puede vender. Lo que en las otras partes sigue en 🟡 o en ⬜ está en su apartado 2.

| N.º | Punto                                               | Estado |
| --- | --------------------------------------------------- | ------ |
| 6.1 | Un resumen general: qué está listo y qué falta      | ✅     |
| 6.2 | Los fallos por gravedad y lo pendiente de verificar | ✅     |
| 6.3 | **Si Estook se puede vender o no**, siendo sincero  | ✅     |
