# Lo que hay en la app, y lo que todavía no

> **Para qué es esto:** saber qué existe de verdad antes de dar algo por hecho. Salió de `ESTADO.md`
> el 11-dic ([0182](decisiones/0182-claude-md-y-un-estado-ligero.md)) para que no se lea en cada chat:
> **se lee cuando la tarea toca algo de lo que aquí se habla**. Lo que está a medias y lo siguiente,
> en [ESTADO](../ESTADO.md); cada módulo, en su ficha del [Plan](maestros/Estook-Plan-de-Desarrollo.md)
> y en [el mapa](MAPA-de-modulos.md). **Se pone al día en el mismo pull request** que cambie lo que dice.

---

## 1 · El camino

Lo hecho, en [el mapa](MAPA-de-modulos.md); el orden, en la cabecera de la parte D del Plan ([0146](decisiones/0146-la-reorganizacion-del-11-nov.md)).

```
HECHO       M0 a M10 · antes de M8 (H, I, C, A1 a A4, E1, E2, R) · Fogón 1 · M16a · La jornada
HECHO       Estook TPV: T1 a T5 (la sala, la carta, la cocina y la caja para Windows)
HECHO       T6 · 1 y T6 · 2 (el alta y emitir, con VERI*FACTU) · las pausas del 5 y del 8-nov
HECHO       De T7: R3 · 1 · La caja (#187) y cobrar en la mesa (#188)
HECHO       La reorganización del 11-nov (0146), solo documentos · L · La limpieza (0118)
HECHO       S1 · Cada plan, lo suyo (0147)
HECHO       El rediseño (0148): la sala, la venta rápida, avisos y móvil, y el Panel
HECHO       M20 · 1 · Lo vendido baja del almacén (0149) y fuera el aprovechamiento (0150)
HECHO       M20 · 2 · Lo que se escapa (0151) · R3 · 2 · 1 · La caja, segunda parte (0152)
HECHO       LA AMPLIACIÓN (0153): fallos, comandero y carta, la ficha (M13), calendario y vacaciones (M14)
            y las reservas (M32) · la AUDITORÍA 3 y sus arreglos (0154, 0155)
HECHO       M20C · lo que queda de T7 (0156, 0157)
HECHO       T6 · 3 · NO VERI*FACTU (0158, 0159) · Estook Pay · 1 · Los precios (0160)
HECHO       La caja 1.10.0 (0179) · M29 · 1 · 1 · Para llevar del local (0181)
            · M29 · 1 · 2 · Uber Eats, los pedidos (0183, Uber ya dio la tienda de prueba: falta probarla)
            · M29 · Glovo · 1 · Los pedidos (0184, falta el acceso de Glovo)
            · El IVA de cada plato · 1 · 1 · Qué es cada plato (0185)
            · El IVA de cada plato · 1 · 2 · El IVA por modo (0185)
            · Tres fallos ocultos: la venta rápida a la vista hasta entregarla, «Nuevos» sin tarjeta y la reserva
              «Finalizada» (0186)
            · El IVA de cada plato · 1 · 3 · El almacén en tres grupos y su alta en tres pasos (0185)
            · Cobrar primero: la venta rápida a la cocina al pagarla, «Entregado» sin marcar las bebidas, la
              comanda al tocar un pedido, «Por unidades» sin gramos y Uber que se cierra (0187, en su PR)
AHORA       → El IVA de cada plato · 1 · 4 → Las bebidas en su sitio → La carta online → M29 · Glovo · 2 · La carta, el cobro y el ticket
            → AUDITORÍA de Estook TPV, con M29 · 1
ESTOOK TPV  → M29 · 2 · La carta y lo agotado en Uber → Estook Pay · 2 (0161) → T8 · Android → AUDITORÍA 2
PERSONAS    → (M13 y M14, en la Ampliación) → M15 · Fichajes → M16b · APPCC
DESPUÉS     → M12 y M11 · La carta online → M18 · Otro TPV (Esencial) → M21 → M22 → M23 → M25
            → M24 · Cadena → AUDITORÍA 4 → M26 → M27 → M28 · El visto bueno del amigo → se vende
QUITADO     M17 · Cuaderno · M30 · API pública · Estook Pulse · Negocio › Costes
```

## 2 · Lo que hay en la app, por partes

| Parte                      | Lo esencial                                                                                                                                                                                                                                                                                                                                                                  | Por qué                                                                                                                  |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **La base** (M0 a M6½)     | Cuentas, roles y permisos por local y cadena; entrar y el alta; el almacén como libro de movimientos, con coste (sin aprovechamiento)                                                                                                                                                                                                                                        | [historia](historia-de-los-modulos.md)                                                                                   |
| **Compras** (M7)           | Proveedores con días de reparto, pedido sugerido con su motivo, recepción «¿entero o con cambios?» y factura conciliada                                                                                                                                                                                                                                                      | [mapa](MAPA-de-modulos.md)                                                                                               |
| **Antes de M8**            | Crear cuenta y **pagar con Stripe** (sin pago no hay app), el admin (clientes, vendedores, ventas), la campana y los avisos                                                                                                                                                                                                                                                  | [mejoras](historia/modulos/mejoras-antes-de-m8.md)                                                                       |
| **H · Horarios**           | La semana publicada para todo el equipo, los fichajes listos para el registro horario y sus PDF                                                                                                                                                                                                                                                                              | [0068](decisiones/0068-las-respuestas-de-h.md), [0069](decisiones/0069-el-horario.md)                                    |
| **I · La app instalable**  | En la pantalla de inicio; **fichar y mermas sin señal** (también en el aparato del local, con PIN); avisos al móvil                                                                                                                                                                                                                                                          | [0070](decisiones/0070-la-app-instalable.md)                                                                             |
| **C · El chat**            | Canales y privados, fotos, documentos y voz; **«Confirmar que lo he leído»**; correo a quien no tiene móvil. **No traduce**                                                                                                                                                                                                                                                  | [0073](decisiones/0073-c1-hablar.md), [0075](decisiones/0075-las-respuestas-de-c2.md)                                    |
| **M8 · Inventario**        | Contar a ciegas y cerrar con permiso, «Toca contar», el valor en cualquier fecha, FEFO, **food cost real** y lo gastado                                                                                                                                                                                                                                                      | [0078](decisiones/0078-las-respuestas-de-m8.md), [0079](decisiones/0079-lo-gastado-y-la-desviacion.md)                   |
| **Sus repasos**            | Un solo horario e **Incidencias** que se justifican (0081); congelar y descongelar, Sentry, el chat del iPhone (0082)                                                                                                                                                                                                                                                        | [0081](decisiones/0081-un-solo-horario-y-las-incidencias.md), [0082](decisiones/0082-el-repaso-antes-de-m9.md)           |
| **La experiencia**         | Menú lateral, widgets y gráficas que se tocan, buscador que abre lo que encuentra, **el Panel en una petición**, «Pon en marcha»                                                                                                                                                                                                                                             | [0083](decisiones/0083-la-experiencia.md) a [0085](decisiones/0085-una-peticion-siluetas-buscador-y-puesta-en-marcha.md) |
| **M9 · 1 · La carta**      | Secciones, platos con foto, **canales** con comisión y envase (Uber Eats, activo en IKATZ), precio por canal, historial del plato                                                                                                                                                                                                                                            | [0086](decisiones/0086-las-respuestas-de-m9.md)                                                                          |
| **M9 · 2 · Escandallos**   | **Lo que deja cada canal**, alérgenos con dibujo, PDF sin euros, historial con «Recuperar»; la sala ve las fichas sin un euro                                                                                                                                                                                                                                                | [0087](decisiones/0087-fichas-y-escandallos.md) a [0089](decisiones/0089-lo-que-la-api-puede-en-cada-tabla.md)           |
| **El repaso del 16-oct**   | **Resumen · Escandallos · Fichas** (técnicas, pasos con foto); la ficha del producto rehecha; **kilos desde mil gramos**; más rápida                                                                                                                                                                                                                                         | [0090](decisiones/0090-el-repaso-del-16-oct.md)                                                                          |
| **M10 · La carta**         | **Agotados** que vuelven solos, leer tu carta, el equilibrio (M10 · 1); **el menú del día por semanas**, el cartel A3 y **tu zona** con Fogón (M10 · 2). Desde la 0190, **Comida, Bebidas, Menús y Carta online**, con «⋯ · Análisis · Nuevo plato» arriba; **las bebidas, por tipos**, con lo que deja cada una; la comisión de Uber y Glovo, en Estook TPV › Integraciones | [0102](decisiones/0102-m10-1-la-carta-que-trabaja.md), [0104](decisiones/0104-m10-2-los-menus-y-tu-zona.md)              |
| **M16a · La jornada**      | El día **se abre solo** y dura lo que dura; **En marcha**; **cerrar en tres pasos** (ventas, mermas, repaso) y **reabrir con motivo**                                                                                                                                                                                                                                        | [0105](decisiones/0105-m16a-la-jornada.md)                                                                               |
| **Estook TPV · la sala**   | La base y la API de mesas, cuentas, pases y cocina; unas primeras pantallas en `/tpv/` y «Tu sala» en Ajustes (M20A · 1), **que se rehacen** (0107)                                                                                                                                                                                                                          | [plan](m20a-la-sala-y-la-cocina.md)                                                                                      |
| **Estook TPV · la puerta** | **Solo en aparatos vinculados** (caja, comandero, fichar), cada uno con **su PIN de 6 cifras**; el bloqueo, el inicio y los Ajustes del TPV (T1)                                                                                                                                                                                                                             | [0108](decisiones/0108-t1-la-puerta.md)                                                                                  |
| **Lo de después**          | La sala, la carta, la cocina y la caja de Estook TPV (T2 a T5), la facturación (T6), la caja y cobrar en la mesa (T7), el rediseño, lo vendido que baja, la ficha y las nóminas, el calendario y las vacaciones, y las reservas                                                                                                                                              | [el mapa](MAPA-de-modulos.md)                                                                                            |

**Lo que no se deshace de M9** (0090): **el escandallo y la ficha técnica son cosas distintas**; Escandallos **sin modo cocina** (en servicio, la cocina tendrá Estook TPV); **las elaboraciones vuelven** el 19-oct (0099): «Añadir › Una elaboración desde cero», con lo que rinde, y se ponen dentro de los platos. **El escandallo es de una ración** (0099): la tanda es de las elaboraciones y la ficha técnica escala. **El modo cocina de Ajustes se queda** (botones y letra grandes en la tablet): lo contestó Richi el 17-oct.

## 3 · Lo que todavía NO está en la app

Para que nadie dé por hecho lo que solo está escrito.

- **Lo decidido el 11-nov, solo escrito** ([0146](decisiones/0146-la-reorganizacion-del-11-nov.md)): **no existen** el APPCC, la carta online ni la carta para imprimir. La ficha del trabajador, las vacaciones y el calendario del equipo con sus notas, sí (la Ampliación 3 y 4); del Calendario faltan las recurrencias, la suscripción, «solo lo mío» y la historia del Tablón. (Cuaderno, Pulse, Costes, Tareas y las pestañas que esperaban salieron del código con «L · La limpieza».)
- **De cada plan, lo que falta** (S1, [0147](decisiones/0147-s1-cada-plan-lo-suyo.md)): **la pantalla «Tus datos»** para quien se da de baja, solo con lo que se descarga, llega con M27. Los límites de Pro que vendrán (las reseñas de M23, los canales de M29 y la cadena de M24) se cierran igual cuando existan.
- **Lo vendido baja del almacén solo con lo cobrado en Estook TPV** (M20 · 1): lo que trae Revo o el fichero de otro TPV, con M18; el «Quedan 3» del TPV, sin construir.
- **De Estook TPV faltan**: **la invitación** (100 %, consumo interno; 0173) y **las mesas compartidas sin internet** (hoy cada comandero ve las suyas, 0172). **La app de Android no existe** (T8), ni cobrar con tarjeta en el aparato (con Tapaya, 0160).
- **«Qué ha cambiado» en IKATZ** no sale hasta que el coste de algún plato se mueva. **Lo que se escapa va en pequeño** (M20 · 2, 0151): sin aprender «lo normal», sin campana y sin la pregunta de los tres botones del [diseño](como-detecta-estook-lo-que-se-escapa.md). **En IKATZ hay un solo inventario cerrado** (11-oct): la desviación y lo gastado salen vacíos hasta el segundo.
- **Fogón 2** (lo que necesita ventas plato a plato), con M22. **Lo que deja cada plato** (estrella, caballo, puzzle y perro; «no te olvides», Richi) ya sale en Información (0142). **La propuesta del menú del día de Fogón**, cuando un local lleve cuatro semanas de menús.
- **Del cierre del día** falta el paso del APPCC (M16b). **La gestoría tiene su permiso y no tiene pantalla** (0137): llega con la exportación de M21.
- **Del chat**, llamadas, un canal de toda la cadena y hablar con el proveedor. **Del admin**, lo que nos cuesta cada cliente (M26). **Del horario**, cambiar turnos (M14) y unir dos personas que son la misma (M13).
- **Sin conexión, en Estook, solo fichar y apuntar mermas**: pedidos y recibir mercancía necesitan señal.
- **Nadie ha pagado de verdad.** Un pago en modo prueba (Pizzeriacazzo, 26-sep). **No se vende nada** hasta el visto bueno del amigo (M28).
- **Casi nada se borra solo**: solo la lista de espera a los dos días, los clientes que reservan a los ocho meses sin volver y los datos de sus reservas viejas (0155). Los demás plazos de [`conservacion-de-datos.md`](legal/conservacion-de-datos.md), con M27, **y la exportación completa del negocio**, también. La copia de seguridad semanal, encendida el 27-nov.
- **Los textos legales de la web y los de `docs/legal/` son borradores.**

## 4 · Lo que hay en producción

Siete cuentas (27-nov): `ikatz` (la de Richi, de la casa; 14 platos, Uber Eats activo y 3 semanas de horario publicadas), `pizzeriacazzo` (de Santi, pagada en modo prueba), `burger-king` (dos locales), `prueba1` y `prueba1-1`, de prueba, y dos que se dieron de alta solas desde la web, con un local cada una. Dos administradores, los dos con segundo factor. Un vendedor dado de alta, sin clientes traídos todavía.

## 5 · Lo que ya se construye pensando en Estook TPV y en Fogón

Para que lo de después no obligue a rehacer lo de ahora (el detalle, en [el mapa](MAPA-de-modulos.md), «Lo que queda preparado»):

- **Un solo plato, con su id**, del que cuelgan la carta, el escandallo y la ficha técnica (0049, 0086): la comanda (M20A) y «la ficha abierta desde cualquier plato» en cocina saldrán de ahí.
- **El coste del plato se calcula, no se guarda**, con el precio de cada día: descontar lo vendido (M20) lo congelará en el momento de la venta.
- **La desviación de los platos** y **emparejar la caja** están construidos y escondidos hasta que haya ventas plato a plato.
- **Los aparatos del local** (`estook.terminal`, el de fichar con su PIN cifrado) son los que se vinculan desde T1 con sus cinco funciones (Anexo 11.3, 0108).
- **La facturación, cuando llegue (M20B)**, ya está escrita: esquema aislado y de solo añadir, Verifacti detrás de un adaptador y las once condiciones (Anexo).
- **Fogón**: la IA **propone y una persona confirma** (0049); su contexto **nunca se arma en el navegador** (0023); y su coste por local está calculado, con los supuestos marcados ([el coste](coste-por-local.md)).

## 6 · Lo que está vivo

Dónde vive cada pieza, cada servicio y cada clave: [Arquitectura](maestros/Estook-Arquitectura.md), capítulos 10 a 13, y [`config/claves.md`](../config/claves.md). Lo que cambia y conviene tener a mano:

- **Base:** Supabase `efgtzujwjztihyiwgpwg`, Irlanda, **plan gratuito**. `.\estook.cmd bd:comprobar` la lee; `bd:comprobar-api`, la API desplegada.
- **La API**, en Supabase Edge Functions, **pedida en Irlanda** con la cabecera `x-region` (0090, lección 193).
- **GitHub:** `main` protegida, con tres comprobaciones obligatorias —`Calidad`, `Construccion y presupuestos` (desde el 19-oct junta los cuatro trozos de «Pantallas») y `Migraciones reversibles`—. **Nunca añadir `Construir` ni `Publicar`.** Las máquinas, fijas en Ubuntu 24; pasar a la 26 se hace a mano, todas a la vez y con las capturas rehechas. `Copia de seguridad` corre los lunes (secretos puestos el 27-nov): vuelca, **restaura para comprobar**, copia los ficheros y cifra. `Los navegadores, guardados` deja en la caché, desde `main`, los paquetes que necesitan las pruebas de pantalla (lección 233).
- **El peso inicial** (26-sep): `app` 317,8 KB y `admin` 222,5. Se mide y no bloquea; manda la velocidad. Richi notó la app **«un 25 % más rápida»** tras el repaso del 16-oct.
