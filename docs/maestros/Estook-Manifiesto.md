---
titulo: Manifiesto
tipo: Documento maestro de producto
fecha: Septiembre de 2026 · versión 1.4
nota: Qué es Estook, para quién, cómo se comporta hasta el último detalle, qué cuesta y cuánto se cobra. Un Panel y siete apps, cada una una app de verdad. Documentos hermanos: Arquitectura, Plan de desarrollo, Roles y administración, Auditoría de flujos y el Anexo de TPV y facturación.
---

# Qué es este documento

Este documento define qué es Estook, para quién, cómo se comporta hasta el último detalle, qué cuesta y cuánto se cobra. Es la referencia única de producto: **si algo no está aquí, se pregunta antes de construirlo.**

Marca: charcoal `#111C1F` · naranja `#FF7A00` · blanco · negro. Claim: «Tu cocina, bajo control.»

**La versión 1.4** (30 de septiembre de 2026) recoge la auditoría profunda ([decisión 0055](../decisiones/0055-la-auditoria-profunda.md)) y **lo que era la Evolución**, que deja de ser un documento aparte ([0063](../decisiones/0063-una-fuente-por-tema.md)): su visión y su mercado ya estaban aquí casi palabra por palabra. Lo que cambió en cada versión, en el [registro de cambios](CAMBIOS.md).

## Cómo se leen los seis documentos

| Documento                     | Qué responde                                     | Cuándo se lee                                          |
| ----------------------------- | ------------------------------------------------ | ------------------------------------------------------ |
| **Manifiesto** (este)         | Qué es el producto, para quién y cuánto cuesta   | Primero, y antes de diseñar una pantalla               |
| **Arquitectura**              | Cómo está hecho                                  | Antes de tocar el servidor, el modelo o un aparato     |
| **Plan de desarrollo**        | Cómo se trabaja, el diseño y en qué orden        | Antes de escribir código                               |
| **Roles y administración**    | Qué ve exactamente cada persona                  | Antes de tocar permisos                                |
| **Auditoría de flujos**       | Qué desencadena cada cambio                      | Antes de cerrar un módulo                              |
| **Anexo · TPV y facturación** | Cómo se cobra y se factura, y cómo es Estook TPV | Antes de tocar sala, cocina, cobro, caja o facturación |

**Cada tema vive en un solo sitio** y los demás enlazan. **Manda el más específico**; si dos se contradicen de verdad, se para y se pregunta (regla 13 del Plan). Y dónde estamos hoy no lo dice ningún maestro: lo dice `ESTADO.md`.

---

# 1 · Qué es Estook

Estook es **el sistema operativo del restaurante**: la aplicación donde vive todo lo que pasa en el local —la sala y el cobro si el local lo quiere, el género, los costes, la carta, el equipo, el calendario, el control sanitario, los documentos y las decisiones— con todas las piezas conectadas entre sí y una capa de inteligencia que las lee todas.

Cobrar lo puede hacer Estook con **Estook TPV** —sala, cocina, cobro y tickets en el mismo sistema, cumpliendo VeriFactu—, o lo puede seguir haciendo su TPV, conectado a Estook. Lo que ningún TPV hace bien es todo lo demás, y ahí es donde está el dinero que se escapa.

> **Estook gestiona. Estook TPV opera. Estook Link conecta. Fogón entiende.**

```
                        ESTOOK
                           │
        ┌──────────────────┼──────────────────┐
     PERSONAS          OPERACIONES         NEGOCIO
        │                  │                  │
     Equipo             Almacén            Gastos
     Horarios           Escandallos        Ventas
     Fichajes           Carta              Analitica
     Vacaciones         Servicio           Rentabilidad
                        Documentos
                           │
                           ▼
                       FOGON IA
                 analiza · predice · propone
                           │
                           ▼
                      AUTOMATIZA
                           │
                      API / DATOS
                           │
              TPV · ERP · DELIVERY · etc.
```

## Las superficies

| Lo que ve el cliente     | Quién entra                     | Qué es                                                                                           |
| ------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------ |
| **Estook**               | El restaurante y su equipo      | La gestión: el Panel y sus siete apps                                                            |
| **Estook TPV**           | La sala, la barra y la cocina   | El servicio: tomar nota, cocina, cobrar y la caja. Se instala aparte y **funciona sin conexión** |
| **La caja para Windows** | Se descarga en el PC de la caja | Estook TPV con el centro del local dentro: impresoras, cajón y la cocina sin internet (0119)     |
| **Estook Link**          | Se instala una vez en el local  | El conector: las ventas de un TPV ajeno, para quien no cobra con Estook (M18)                    |
| **Carta digital**        | El cliente del restaurante      | La carta pública con QR, sin login                                                               |
| **Web y panel interno**  | Cualquiera / nosotros           | Vender, contratar y administrar                                                                  |

**Estook TPV se usa en sus apps nativas** (Richi, 11-nov-2026; [0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 3.3): la caja para Windows y Estook TPV para Android —y el iPhone, si algún día se hace—, que **guardan los datos en la máquina** y por eso siguen cobrando sin internet. **La versión web de Estook TPV se queda**, para entrar desde cualquier parte y para probar, con su aviso de que es mejor la nativa y el botón de descarga. Estook, la gestión, es de internet.

> **Una sola base de código, en web.** Estook TPV es **otra puerta del mismo código**, no otra aplicación: la misma cuenta, el mismo PIN, los mismos permisos y los mismos datos al momento. Dónde vive cada pieza y por qué, en la [Arquitectura](Estook-Arquitectura.md), capítulo 1 ([0056](../decisiones/0056-estook-tpv-su-puerta-y-estook-link.md)).

**Lo que Estook hace:** controlar el género y las compras, calcular el coste real de cada plato, montar y analizar la carta, organizar el calendario del local, cuadrar el equipo y sus horas, llevar el APPCC, tomar nota, mandar a cocina, cobrar y emitir tickets y facturas con VeriFactu si el local usa Estook TPV —o leer las ventas de su TPV si sigue con el suyo— para cerrar el círculo, agregar los canales de reparto, generar documentos profesionales y explicarlo todo con Fogón.

**Lo que Estook no hace, y es una decisión firme:** tocar el dinero —ni pasarela de pago ni datos de tarjeta: la tarjeta la cobra el datáfono del banco del local o su proveedor de pagos, a su nombre—, hacer nóminas o guardar datos de clientes finales más allá de los que exige una factura que el propio cliente pide **y los de quien reserva en ese local** (las reservas sí, desde el 24-nov-2026, M32; [0153](../decisiones/0153-la-ampliacion.md)).

> **Estook cobra desde la versión 1.2.** El local elige entre tres formas de que entren sus ventas: **cobrar con Estook TPV**, que es la principal; **conectar su TPV**; o **apuntarlo a mano**. Lo que no se mueve es que **Estook nunca tiene el dinero en la mano**, y que la facturación vive aislada del resto y cumple VeriFactu al pie de la letra. Todo lo del cobro, en el **Anexo TPV y facturación**.

## Lo que nos hace distintos

No es ninguna función suelta. Es que **todas las piezas están conectadas**, de forma que cada dato nuevo hace más inteligente al resto del sistema:

```
Proveedor sube el precio del aceite
        ↓
Almacén detecta el coste nuevo
        ↓
Escandallos recalcula los platos afectados
        ↓
Carta recalcula su rentabilidad
        ↓
Negocio detecta la caida de margen
        ↓
Fogon analiza el impacto
        ↓
Panel genera la alerta
        ↓
Fogon recomienda la accion
        ↓
El gerente decide  ·  Estook registra el cambio
```

## Cómo sabremos que ha salido bien

El usuario no debe sentir que Estook es «otro programa de gestión». Debe poder decir: **«Estook sabe cómo está funcionando mi restaurante.»**

```
DATOS  →  INFORMACION  →  ANALISIS  →  PREDICCION  →  RECOMENDACION  →  ACCION
```

---

# 2 · El conector · Estook Link

> **Si el local cobra con Estook TPV, este capítulo no le afecta:** las ventas ya nacen dentro. El conector es para quien sigue con su TPV. **El centro del local para quien sí cobra con Estook** —impresoras, cajón y la cocina sin internet— lo hacía también Estook Link, y desde el 27-oct va dentro de **la caja para Windows** ([0119](../decisiones/0119-t5-la-caja-para-windows.md); Anexo, capítulo 6, y [Arquitectura](Estook-Arquitectura.md), capítulo 7).

## Cómo está el terreno

El conector no es uno: es uno por cada TPV, y no todos funcionan igual. Este es el estado real de los ocho que más se usan en hostelería española:

| TPV          | Dónde viven los datos                           | Vía de conexión                                                           |
| ------------ | ----------------------------------------------- | ------------------------------------------------------------------------- |
| Ágora        | Windows, base de datos local, con nube opcional | API oficial. Ya la usan Gstock y tSpoonLab para exactamente esto          |
| Glop         | Windows, base de datos local Firebird           | API oficial, con credenciales que el restaurante pide a Glop dando su CIF |
| Hosteltáctil | Windows, base de datos local                    | Local. Vía de agente o de exportación                                     |
| Last.app     | Nube                                            | API. No hay nada que leer en el local                                     |
| Revo XEF     | iPad y nube, con copia local en el dispositivo  | API y webhooks. No hay PC que leer                                        |
| ICG / HIOPOS | Híbrido, con nube                               | API del fabricante                                                        |
| Camarero10   | Nube                                            | API                                                                       |
| Qamarero     | Nube                                            | API                                                                       |

La conclusión: de los ocho, **solo tres viven en un PC con Windows**. Los otros cinco son de nube y no tienen nada que leer en el local. Una aplicación de escritorio no serviría para más de un tercio del mercado, así que no puede ser la única vía.

Y un aviso claro: leer directamente la base de datos de otro fabricante puede ir contra su licencia, y se rompe en cuanto ellos actualizan sin avisar. **No es una vía sobre la que construir un negocio.**

## La solución: un botón, tres vías por debajo

```
Ajustes → Tus ventas → Lo trae mi TPV → [ Conectar ]
                  │
          ¿cual usas? (lista con logos)
                  │
    ┌─────────────┼─────────────┐
    ▼             ▼             ▼
VIA 1 · NUBE  VIA 2 · LINK    VIA 3 · A MANO
API oficial   programa que    CSV, foto del Z
autorizas     se instala una  o total del dia
y ya          vez en el PC
```

**Vía 1 · Conexión por la nube (la preferida).** El cliente autoriza, o pega las credenciales que su proveedor le da. Sin instalar nada. Es la vía de Last.app, Revo, Camarero10, Qamarero, HIOPOS y también de Ágora y Glop cuando tienen la API contratada.

**Vía 2 · Estook Link.** Un programa pequeño para Windows, para los locales cuyo TPV vive en el PC y no expone API. Y aquí está la decisión importante de diseño:

> **Estook Link no entra en la base de datos del TPV. Vigila una carpeta.**

Casi todos los TPV de Windows saben dejar sus informes de cierre en una carpeta, programados a una hora. Link vigila esa carpeta, y cuando aparece un fichero nuevo lo lee, lo interpreta y lo sube. Nada más.

Esto lo cambia todo: no toca nada que no sea suyo, no depende de la estructura interna de nadie, no se rompe cuando el TPV actualiza, y no hay problema de licencia. Es sencillo, es legal y es aburrido, que es exactamente lo que tiene que ser un conector.

Cómo funciona Link:

- **Solo lectura.** No escribe en ningún sitio.
- **No abre puertos.** Él llama a Estook; nadie puede llamarle a él.
- Sale cifrado, con un código de emparejamiento de un solo uso que se genera en la app.
- Se instala una vez y arranca solo con Windows. Sin ventanas: un icono en la barra con el estado.
- **Consumo:** unos pocos kilobytes por envío. Sube al detectar un fichero nuevo, y si no hay nada, un latido cada quince minutos.
- Si el PC está apagado, no pasa nada: cuando arranca, sube lo que quedó pendiente.
- **Lo ponemos en marcha nosotros**, en una sesión remota de veinte minutos incluida en el alta de todos los planes con conexión.
- Las credenciales de su TPV se las pedimos nosotros por él cuando su proveedor las entrega bajo petición, que es lo habitual.
- Firmado, para que Windows no lo marque como sospechoso.

**Vía 3 · A mano, siempre disponible.** Subir el CSV del TPV, hacer una foto del Z, o escribir el total del día. Cada una con su nivel de fiabilidad marcado, porque una jornada estimada no puede entrar en la desviación de género como si fuera exacta.

## Qué se trae del TPV

El catálogo de artículos con sus precios y familias, que es lo que monta la carta sola la primera vez · ventas por artículo · importe y forma de pago · fecha y hora de servicio · turno y empleado si lo da · descuentos, invitaciones y anulaciones · cierre de caja · canal (barra, sala, terraza, reparto) si lo distingue.

**Qué no se trae y no nos interesa:** datos de tarjetas, datos personales de clientes y cualquier cosa que no sirva para calcular consumo, coste y margen.

## El emparejamiento, que es lo único que cuesta trabajo

```
Emparejar articulos · 148 encontrados
  ✓ 131 emparejados solos
  ⚠  17 por confirmar

  Hamburg. completa  → [ Hamburguesa Estook ▾ ] [ ✓ ]
  Coca-Cola 33       → [ Coca-Cola lata      ▾ ] [ ✓ ]
  Menu mediodia      → [ es un menu: desglosar   ]
```

Fogón propone por parecido, la persona confirma. Esto se hace una vez. Lo que quede sin emparejar cuenta en dinero pero no descuenta género, y aparece avisado.

**Y si su TPV no está en la lista:** se le dice la verdad. Aún no, pero funciona con CSV o con el total del día, y su petición entra en nuestra lista de próximos. **Nunca se le vende una conexión que no existe.**

---

# 3 · Para quién

**El local independiente.** Un bar o restaurante español de 3 a 25 personas, con un gerente sin tiempo. Muchos son de una generación que no ha crecido con software: si algo necesita explicación, está mal hecho.

**El grupo o la cadena.** De 2 a 40 locales, con dirección arriba, uno o varios area managers que llevan varios locales cada uno, y un gerente en cada local con su equipo. Su problema no es solo controlar: es comparar, estandarizar y detectar el local que se sale.

## Los cuatro niveles de alcance

```
ORGANIZACION   la empresa que contrata. De 1 a 40 locales
├── AREA       agrupacion opcional: "Zona Norte", "Madrid"
├── LOCAL      el restaurante. Donde ocurre la operacion
└── PERSONA    lo tuyo: tus horas, tu horario, tus fichas
```

Un local independiente usa un solo nivel y **no ve la palabra «área» en ninguna parte**. Una cadena de doce usa los cuatro. La misma aplicación.

## Los roles

**De organización:** dirección o propietario (todo) · administrador de cuenta (plan, facturación, altas de local y de personas) · chef corporativo (catálogo maestro de recetas y cartas) · compras central (proveedores y contratos marco) · RRHH (personas, horarios y fichajes) · gestoría (periodos cerrados y exportaciones, solo lectura, y solo de los locales que se le asignen).

**De área:** area manager, que hace lo de un gerente pero en sus locales y en vista comparada, sin tocar facturación ni crear locales.

**De local:** gerente · jefe de cocina · jefe de sala · cocinero · camarero.

Una persona tiene una o varias membresías, y cada una es `persona + alcance + rol`. Los permisos se heredan hacia abajo y se recortan local a local, en tres estados: sin acceso · ver · ver y editar. **Viven en el servidor:** un rol sin costes no recibe los campos de precio.

---

# 4 · Los principios innegociables

1. **Almacén es la única fuente de verdad del género.** La carta lee, no escribe.
2. **Ningún dato se pide dos veces.** Si se puede derivar, se deriva. Si lo tiene el TPV, se trae.
3. **Los documentos son salidas, nunca entradas.**
4. **El cliente pide operaciones, no cambios de tablas.**
5. **El stock es un libro de movimientos.** Los ajustes a mano también son movimientos, con autor y motivo.
6. **Nada se borra por error ni para esconder algo.** Se desactiva, se archiva o se anula, dejando rastro. Y se borra cuando lo dice la política de conservación, que es la ley ([0062](../decisiones/0062-lo-legal.md)).
7. **La seguridad se hace en el servidor.** La interfaz esconde, no protege.
8. **Un local jamás ve los datos de otro.**
9. **Toda operación es idempotente.** Importar dos veces el mismo día no descuenta el género dos veces.
10. **Fogón propone y rellena; una persona aprueba y guarda.**
11. **Fogón ve exactamente lo que ve quien pregunta.**
12. **Nada crítico depende de internet ni del presupuesto de IA.**
13. **Se prueba en móvil real** antes de dar nada por terminado.
14. **Cero jerga.** «Lo que hay en cámara», no «stock disponible».
15. **Cada app se siente una app.** No una pestaña dentro de otra cosa.
16. **Cada dato nuevo hace más inteligente al resto de Estook.** Nada entra aislado: antes de construir algo se dice qué otras partes tienen que enterarse cuando cambie.
17. **La facturación es intocable.** Un ticket o una factura emitidos no se editan ni se borran jamás, ni desde la app ni desde nuestro panel: se corrigen con otro documento. Viven aparte, y solo los escribe su propio módulo.

> **El principio 12, en Estook TPV.** Sin internet se sigue tomando nota, la cocina sigue recibiendo (con la caja para Windows) y se sigue cobrando. Lo único que espera es **el ticket**: se entrega un **justificante provisional**, que dice claramente que no es una factura, y el ticket se emite al volver la conexión. **No es que la ley lo impida** —la AEAT dice que un corte no interrumpe la facturación—: es que el registro lo genera nuestro proveedor en su servidor. El detalle, y el camino para facturar también sin internet, en el Anexo 4.11 ([0059](../decisiones/0059-emitir-un-documento-fiscal.md)).

---

# 5 · La arquitectura de la aplicación

## Un Panel y siete apps

```
                    EL PANEL
        (inicio · atencion · resumen · Fogon)
                        │
  ┌──────┬──────┬──────┼──────┬──────┬──────┐
  ▼      ▼      ▼      ▼      ▼      ▼      ▼
ALMA-  ESCAN- CARTA CALEN- EQUIPO SERVI- NEGO-
CEN    DALLOS       DARIO         CIO    CIO
```

| App         | Qué resuelve                                 | Su pregunta                                 |
| ----------- | -------------------------------------------- | ------------------------------------------- |
| Almacén     | Qué hay, qué cuesta, a quién se le compra    | ¿Qué tenemos? ¿Qué se acaba? ¿Qué caduca?   |
| Escandallos | Todo lo que vendes, plato a plato            | ¿Cuánto cuesta de verdad? ¿Qué margen deja? |
| Carta       | Componer la carta y el menú, imprimirlos     | ¿Qué funciona? ¿Qué pierde dinero?          |
| Calendario  | Qué pasa cada día en el local                | ¿Qué hay hoy? ¿Quién trabaja?               |
| Equipo      | Quién trabaja, cuándo y cuánto cuesta        | ¿Cuántas horas? ¿Cuánto cuesta?             |
| Servicio    | El día a día: jornada, ventas, APPCC, cierre | ¿Qué está pasando hoy?                      |
| Negocio     | Cómo va, dónde se va el margen               | ¿Dónde se pierde dinero? ¿Qué cambiar?      |

**Eran ocho hasta el 11-nov-2026**: Cuaderno se quitó ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md); capítulo 19). Lo que tiene que saber el turno siguiente va en el Tablón; las notas personales, en el Calendario; y el mantenimiento, en el APPCC.

Y encima de todo, **Fogón**, presente en cada pantalla, y el chat del equipo en la cabecera.

## Qué significa «cada app es una app»

No es una frase bonita. Es una regla de construcción, y cada una de las siete la cumple:

- Tiene su propio icono y su acento de color. Se reconoce de un vistazo.
- Tiene su propia navegación interna, con sus vistas.
- Tiene su propia pantalla de inicio, con lo que hay que atender hoy dentro de esa app.
- Tiene su buscador y sus filtros propios.
- Genera sus documentos desde dentro, con el botón donde están los datos.
- Tiene su historial: lo que ha pasado ahí, quién lo hizo y cuándo.
- Tiene su bandeja de pendientes y su contador, que aparece en la rueda y en el Panel.
- Se puede abrir sola desde el móvil, con su acceso directo.
- **Habla con las demás por datos, nunca por copia:** la Carta lee de Escandallos y Escandallos lee del Almacén.

## Cómo se navega

En móvil, tres posiciones abajo y la rueda de apps en el centro:

```
┌──────────────┬───────────────────┬──────────────┐
│    PANEL     │         ✦         │   AJUSTES    │
└──────────────┴───────────────────┴──────────────┘
```

La rueda se abre sobre fondo desenfocado, con un sector por app, su icono, su color y su contador de pendientes. Las apps que el rol no tiene **no aparecen** y los sectores se reparten. Se puede pulsar, o mantener el dedo y arrastrar. Pulsación larga sobre el botón central: acciones rápidas del rol.

**En el centro de la rueda, el logotipo del Panel**, y pulsarlo lleva al Panel: desde cualquier app, el camino de vuelta está siempre en el mismo sitio. La rueda sale **abajo, a mano del pulgar**, y **no tiene botón de cerrar**: se cierra pulsando fuera o con Esc. Un botón de cerrar ocupaba justo el sitio donde va el dedo.

Dentro de una app, en móvil, la barra de abajo pasa a ser la de esa app, con sus **destinos** —los sitios que contestan una pregunta— y nada más:

```
ALMACÉN      │ Resumen │ Productos │ Movimientos │ Compras │ Mermas │
ESCANDALLOS  │ Resumen │ Escandallos │ Fichas │ Analisis │
CALENDARIO   │ Calendario │ Tareas │ Turnos │
```

Y arriba, dentro del destino, sus **vistas**: la misma pantalla mirada de otra forma.

```
PRODUCTOS    ( Todo )  Bajo minimo   Sin precio   Desactivados
CALENDARIO   ( Mes )   Semana        Dia
```

> **Ninguna app tiene un «Más».** Un cajón de sastre no responde a ninguna pregunta, así que nadie sabe qué hay dentro hasta que lo abre. Y **un destino que todavía no se ha construido no ocupa posición**: se cuenta aparte, diciendo en qué módulo llega. La tabla entera está en B5 del Plan.

En escritorio, un menú a la izquierda que se pliega, con todas las apps y sus destinos colgando (plegado, el logo del local y el icono de cada app), y arriba una barra fina con el buscador, los avisos, el chat, el claro y el oscuro y tu cara (0083). La ficha se abre en panel lateral derecho sin tapar la lista. Atajos: `⌘K` buscador universal · `⌘1`–`⌘8` apps · `⌘G` genera el PDF de la pantalla · `⌘J` Fogón.

En tableta, por debajo de 1.024 px se comporta como el móvil, y por encima como el ordenador.

**Regla de profundidad:** máximo tres niveles. App → destino → ficha. **La vista no es un nivel**: es un filtro de la pantalla del medio, el título no cambia y el botón de volver sigue llevando al mismo sitio.

---

# 6 · El Panel · el centro de control

El Panel no es una app: es el sitio donde se entra, se mira y se organiza. Y es distinto para cada persona.

**No es un tablero de información: es un centro de control.** La diferencia cabe en una pregunta: no «¿cómo va todo?», sino **«¿qué necesita mi atención ahora?»**.

## La zona de atención

Por encima de los widgets hay una zona fija que no se puede quitar y que se ordena sola por prioridad:

```
ESTOOK

Buenos dias, Carlos.

HOY
  Ventas previstas        2.840 €
  Personal previsto       1.120 €
  Food cost previsto       28,4 %

⚠ 3 cosas necesitan atencion

  ● Pollo
    Stock critico. Prevision: se agota el viernes a las 20:30.

  ● Carta
    2 platos han caido por debajo del margen objetivo.

  ● Equipo
    Carlos tiene 3 h 20 m mas planificadas que su objetivo semanal.

  [ Ver todo ]
```

La zona de atención **también es distinta por rol**. Un cocinero no ve «margen bajo objetivo»: ve «tres fichas nuevas y dos cosas que caducan». El detalle está en el documento de Roles.

## Debajo, el Panel de cada uno

Una rejilla de widgets que cada uno coloca a su gusto, arrastrando. La configuración se guarda **por persona y por dispositivo**: el gerente puede tener un Panel en el ordenador y otro distinto en el móvil.

| Widget                | Qué enseña                                                            |
| --------------------- | --------------------------------------------------------------------- |
| Cifras del día        | Ventas, materia prima, personal, margen, con objetivo y comparación   |
| Calendario            | Lo de hoy y lo de mañana: turnos, entregas, limpiezas, tareas         |
| Mi turno              | A qué hora entro, con quién, y qué me toca                            |
| Avisos de Fogón       | Tarjetas con acción y con ✕                                           |
| Hoy hay que hacer     | Lo pendiente, de todas las apps                                       |
| Gráfica de ventas     | Semana, mes o año                                                     |
| Dónde se va el margen | Las cuatro fugas principales                                          |
| Bajo mínimo           | Lo que hay que pedir, con su previsión de agotamiento                 |
| Caducidades           | Lo que hay que sacar antes del jueves                                 |
| Fichas nuevas         | Lo que hay que aprenderse (cocina)                                    |
| Platos bajo objetivo  | Los que están dejando poco                                            |
| Competencia y reseñas | Una línea cada uno                                                    |
| Salud de los datos    | Lo que le falta a Estook para funcionar bien                          |
| Acciones rápidas      | Los botones que cada uno quiera                                       |
| Fijados               | Lo que cada uno haya clavado desde cualquier app                      |
| Fichar                | Entrar y salir del turno, con lo que llevas hoy y esta semana         |
| Quién está trabajando | Quién ha fichado y desde qué hora, y quién falta por llegar           |
| Personas              | El equipo, con quién está en línea y cuándo entró cada uno            |
| Merma de hoy          | Lo tirado hoy, los catorce días de antes y apuntar una en tres toques |
| Ventas de hoy         | Lo que dice el cierre de caja: facturado, ticket medio y food cost    |

**Lo que se quita se vuelve a poner** desde «Añadir», que enseña todos los widgets que el rol puede tener, puestos o no. Y **el Panel se guarda en el servidor**: si un cambio no se ha podido guardar, lo dice en rojo y deja reintentar. Un Panel que se deshace al recargar sin decir nada es peor que uno que no se puede mover.

## Fijar cualquier cosa al Panel

Desde cualquier pantalla de cualquier app hay un botón de fijar. Un plato, un producto que se está vigilando, una nota, una ficha, un proveedor, un informe. Aparece como tarjeta viva, con su dato actualizado.

Un cocinero se fija sus tres fichas del plato nuevo. Un gerente se fija el margen del pulpo mientras dura la subida del pescado. **El Panel se convierte en el escritorio de cada uno.**

## Qué trae puesto cada rol

Nadie empieza con el Panel vacío:

- **Gerente y propietario:** cifras del día, calendario, avisos de Fogón, dónde se va el margen, bajo mínimo, reseñas.
- **Jefe de cocina:** calendario, bajo mínimo, caducidades, platos bajo objetivo, gasto de cocina, APPCC pendiente.
- **Jefe de sala:** mi turno, calendario del equipo, ventas del turno, agotados, alérgenos.
- **Cocinero:** mi turno, fichas nuevas, caducidades, mis tareas, notas de cocina. **Ningún importe.**
- **Camarero:** mi turno, menú del día, agotados, alérgenos, mis horas.
- **Area manager:** comparativa de sus locales, lo que se sale de la media, calendario de sus locales.
- **Gestoría:** periodos cerrados, exportaciones, avisos de cuadre.

Y a todo el que ficha, **Fichar arriba del todo**: es lo primero que se hace al llegar, y si el horario dice que entras en cinco minutos, el widget lo dice. Quien puede apuntar mermas —camareros incluidos— lo tiene a un toque, desde el widget, desde las acciones rápidas o desde el botón «+».

**Cómo se cumple hoy** (entrega O, decisión 0047): cada puesto —quien lleva el local, un jefe, cocina y sala— arranca con **lo de esta lista que ya existe**, sacado de sus permisos y no del nombre de su rol; lo que llega con su módulo (las fichas, el APPCC) entra en su Panel el día que exista. Encima, **Lo de hoy**, la zona de atención, ordenada por el servidor.

> **Regla sin excepción:** cada número lleva debajo, en letra pequeña, de dónde sale y de qué periodo es.

---

# 7 · Estook Pulse · quitado

**Quitado el 11-nov-2026** ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 1.7). Richi: «fuera del plan Estook Pulse; se elimina». No hay un número de «salud del negocio»: cómo va el local lo dicen el Panel y Negocio › Resumen.

> **La regla que se queda: nunca se enseña un número solo.** Cada cifra lleva de dónde sale, de qué periodo es y con qué se compara.

**La salud de los datos sigue**, y no era lo mismo: dice si Estook tiene lo que necesita para funcionar, es de todos y sirve sobre todo al arrancar.

---

# 8 · Onboarding · los primeros tres minutos y los primeros tres días

> **Va a cambiar.** Richi pidió el 1-ene-2027 un alta que deje el local listo para vender, sin saltarse lo que hace falta. Cómo será, en [la línea del cliente](../la-linea-del-cliente.md) ([0274](../decisiones/0274-las-condiciones-y-el-camino-nuevo.md)). Lo de abajo es lo que hay hoy, hasta que apruebe la maqueta (Plan, M38).

## El alta

Una conversación corta, una pregunta por pantalla, con botones grandes y la opción de saltar cualquier cosa.

1. **«¿Cómo te llamas?»** Nombre y correo. Ese correo recibe lo importante.
2. **«¿Qué tipo de local tienes?»** Bar de tapas · Restaurante de carta · Cafetería · Obrador · Food truck · Otro. Determina la plantilla de APPCC, las categorías de producto, los objetivos de margen y qué apps vienen encendidas.
3. **«¿Cuántos locales?»** Con dos o más se crea la organización primero y se ofrece duplicar el local.
4. **«¿Cuál es tu restaurante?»** Se escribe el nombre y salen los resultados de Google. Al tocar el tuyo se rellenan nombre, dirección, teléfono y horarios, se traen tus reseñas y se detectan los locales de tu zona. Y se guarda **su posición exacta**, que es el centro del radio de fichaje desde el primer día ([decisión 0030](../decisiones/0030-el-local-se-situa-con-google.md)).
5. **«Sube tu logo y elige tu color.»** Se aplican a la app y a todos los documentos, con previsualización.
6. **Régimen fiscal y objetivos.** Península, Canarias o Ceuta y Melilla, y los porcentajes objetivo de materia prima y personal.
7. **Invita a tu equipo**, si quieres ahora.
8. **El paseo:** cinco pantallas cortas sobre el Panel, la rueda, Generar PDF, el chat y Fogón.

Y en la última pantalla, una pregunta más, la única que no hace falta para empezar: **«¿Cómo entran tus ventas?»** —«Lo apunto yo» o «Lo trae mi TPV»—. No es un paso: si se deja sin contestar se entra igual, y la pregunta la vuelve a hacer el Panel. Se cambia cuando se quiera en Ajustes ([decisión 0027](../decisiones/0027-la-caja-se-cierra-sin-tpv.md)).

> El onboarding pregunta por el local y enseña a usar la app. **No pide catálogo, ni proveedores, ni recetas.** Eso viene después, cuando ya se entiende para qué sirve.

## Los datos de ejemplo: pocos y con un botón para quitarlos

Una app vacía el primer día es la peor primera impresión posible. Y una app llena de trescientos productos que no son tuyos es peor todavía.

- Estook crea **seis o siete productos, dos elaboraciones, tres fichas y una carta de cuatro platos**. Lo justo para entender cómo un producto alimenta una ficha y una ficha alimenta la carta.
- Todo lleva una etiqueta gris **«ejemplo»** bien visible.
- **No cuenta para nada:** ni avisos, ni análisis, ni salud de los datos, ni informes.
- Un solo botón, **«Quitar los ejemplos»**, los borra todos de golpe.
- Al crear el primer producto de verdad, Estook lo pregunta.

## Cómo entran tus ventas · y la conexión, el segundo día

Pedirle credenciales de otro programa en el minuto dos es la forma más rápida de asustar a un gerente. Y hay locales que **no van a conectar nada nunca**: un bar con una caja de veinte años. Por eso lo que se pregunta no es «conecta tu TPV», sino **cómo entran las ventas**, y hay dos respuestas buenas:

```
┌──────────────────────────────────────────────┐
│ ¿COMO ENTRAN TUS VENTAS?                     │
│                                              │
│ ( Lo apunto yo )     ( Lo trae mi TPV )      │
│  Al cerrar la caja    Dime cual. Mientras    │
│  escribo el total,    no este conectado,     │
│  o subo el fichero    se cierra a mano igual │
│  de ventas del TPV                           │
│                                              │
│ [ Recuerdamelo ]  Se puede cambiar en Ajustes│
└──────────────────────────────────────────────┘
```

Se hace al final del alta y, si se dejó, en esta tarjeta del Panel, **que se va en cuanto se contesta**. Las dos respuestas acaban en el mismo sitio —el cierre de caja de cada día—, así que cambiar de camino no pierde nada. La lista de TPV no promete conexión: dice cuál tienes, y la conexión de cada uno llega cuando esté verificada ([decisión 0027](../decisiones/0027-la-caja-se-cierra-sin-tpv.md)).

**Y una tercera respuesta desde la versión 1.2: «Cobro con Estook».** La tarjeta de arriba gana ese botón, el primero. Elegirlo **no activa el cobro**: abre el **alta de facturación** —datos fiscales del titular, series y la autorización para que los registros lleguen a Hacienda— y, mientras no esté completa, la sala y la cocina funcionan pero el botón de cobrar sale bloqueado diciendo qué falta (M20B).

## El asistente, en cuatro pantallas

**1 · ¿Qué TPV usas?** Una rejilla con los logos, buscador y un «el mío no está». Nada de escribir a mano el nombre.

**2 · Cómo se conecta el tuyo.** Aquí es donde Estook se gana la confianza: cada TPV tiene su propia explicación, con su sistema, sus capturas y lo que hay que pedir. **Nunca una instrucción genérica.**

```
GLOP · Windows

Glop entrega las claves de conexion a peticion del titular.

1. Escribe a soporte de Glop desde el correo de tu empresa
   pidiendo las claves de la API, con tu CIF.
   ▸ Te lo redactamos nosotros:  [ Copiar el correo ]
2. Cuando te las manden, pegalas aqui.
3. Si prefieres no esperar, puedes empezar con un fichero.

[ Tengo las claves ]   [ Prefiero el fichero ]
```

**3 · La vía que le toque.** Con credenciales, se pega y se prueba en el momento. Sin ellas, se instala Link en una sesión remota de veinte minutos que hacemos nosotros. Y si nada encaja, el fichero.

**4 · Comprobación.** Se trae un día de prueba y se enseña qué ha entrado: «He leído 148 artículos y las ventas de ayer: 1.284 €, 96 tickets.» **Hasta que no se ve un dato real, la conexión no se da por buena.**

## Lo que trae la conexión, y dónde aterriza cada cosa

| Lo que trae                            | Dónde aterriza                     | Para qué sirve                           |
| -------------------------------------- | ---------------------------------- | ---------------------------------------- |
| Artículos con precio y familia         | Escandallos, como platos sin ficha | Ya tienes la lista de todo lo que vendes |
| Ventas por artículo, con fecha y hora  | Servicio                           | Descontar género y saber qué se vende    |
| Importes, formas de pago y tickets     | Servicio y Negocio                 | Cuadrar la caja y el ingreso             |
| Descuentos, invitaciones y anulaciones | Negocio                            | Control de lo que se escapa              |
| Familias y categorías                  | Escandallos y Carta                | La organización ya hecha                 |
| Modificadores y extras                 | Escandallos                        | Que un extra de queso descuente queso    |
| Menús y fórmulas                       | Escandallos                        | Para explotarlos a sus platos            |
| Canal, mesa o zona, si lo distingue    | Negocio                            | Margen por canal, con su comisión        |
| Empleado que cobra, si lo da           | Negocio                            | Ventas por persona                       |
| Cierre de caja                         | Servicio                           | El cuadre del día                        |
| Almacén o proveedores, si los lleva    | Almacén                            | Para no teclearlo                        |

**Lo que ningún TPV tiene:** los ingredientes de cada plato y lo que cuestan. Un TPV sabe que vendiste una hamburguesa a 14,50 €; no sabe qué lleva dentro ni lo que te costó. **Eso lo pone el restaurante en Escandallos, y es exactamente lo que hace Estook.**

## El catálogo de referencia

Estook **no mete nada en tu almacén.** Te lo rellena cuando tú se lo pides.

Al crear un producto, el buscador consulta un catálogo de referencia de unos 250 productos habituales de hostelería española. Escribes «aceite de oliva» y salen las variantes con su unidad de compra, su factor, su categoría y sus alérgenos ya puestos. Aceptas, pones tu precio y tu proveedor: **un producto bien definido en quince segundos en vez de en dos minutos**, y sin el error clásico de confundir la unidad de compra con la de uso.

Lo mismo con las recetas de referencia. Nadie obliga, y lo que no se usa no existe.

> La diferencia es de fondo: el catálogo de referencia es **una ayuda que se consulta**, no un almacén que hay que limpiar.

## Y el resto del arranque

- Importadores desde Excel, CSV, PDF y foto, con el mapeo propuesto por Fogón y confirmado por una persona.
- **Importación por acumulación:** fotografía los albaranes de una semana y el almacén se construye solo.
- **Camino de mínimo esfuerzo:** «empieza por tus diez platos más vendidos». Con diez fichas, Estook ya da avisos útiles.
- **Barra de progreso con valor, no con tareas:** «con lo que llevas ya calculo el margen de 6 platos; con 4 más te digo cuál te está costando dinero».
- **Modo demostración** aparte, con un restaurante ficticio entero. Se entra y se sale sin dejar rastro.

---

# 9 · El dinero: impuestos, canales y objetivos

**Impuestos.** Un bar maneja tres tipos a la vez: comida al 10 %, bebida alcohólica al 21 %, pan y leche al 4 %. Cada producto y cada plato llevan **su tipo impositivo**, no un porcentaje escrito a mano, y los tipos tienen vigencia: cuando cambia la ley se abre una vigencia nueva y **ninguna venta pasada se mueve**. El local declara su régimen en el alta: península y Baleares con IVA, Canarias con IGIC, Ceuta y Melilla con IPSI. En una fórmula con tipos mixtos, el impuesto se prorratea por el peso de cada componente.

> **Aviso para el TPV · [VERIFICAR con el asesor].** Los tipos de arriba son los de la venta de productos. En un servicio de restauración —lo que se consume en el local— lo habitual es un tipo único de hostelería, bebidas incluidas, y para llevar o a domicilio puede ser distinto. Como el ticket lleva el tipo impreso y va a Hacienda, **ningún tipo se da por bueno en el TPV sin que lo confirme el asesor**, y cada plato lleva el suyo por canal.

Los precios de la carta se guardan **con impuestos incluidos**, que es como los piensa el hostelero, y por dentro se desglosan. El margen se calcula siempre sobre la base sin impuestos.

**Canales.** El mismo café vale distinto en barra, en terraza y en reparto, y en reparto la plataforma se lleva su comisión. Cada canal tiene su comisión y **cada plato su precio en cada canal, puesto a mano** (sin precio, vale el de sala), con cada cambio guardado en el historial del plato; y **el margen de reparto se calcula con la comisión ya descontada** ([0086](../decisiones/0086-las-respuestas-de-m9.md)).

**Objetivos.** Materia prima, personal y margen por familia. Son los que ponen en verde o en rojo los semáforos de toda la aplicación, y los que usa Fogón para decir si algo está bien o mal. Vienen propuestos según el tipo de local.

---

# 10 · Idiomas

Interfaz en español, catalán, gallego, euskera e inglés, **elegida por persona, no por local**: en la misma cocina puede haber quien la quiera en castellano y quien la quiera en inglés.

**Fichas técnicas traducibles:** Fogón propone la traducción, una persona la aprueba, y el cocinero ve los pasos en su idioma. Una ficha que no se entiende no sirve de nada.

Carta digital en los idiomas que el local elija, con el del móvil del cliente seleccionado solo.

---

# 11 · Cadena · cuando hay varios locales

**Panel de cadena.** Comparativa por local de ventas, materia prima, personal, margen, mermas, desviación, cumplimiento de APPCC y valoración, con su objetivo y su semáforo. Arriba del todo, **gestión por excepción**: solo lo que se sale de la media, con su explicación. Un toque baja al local, otro vuelve.

**Catálogo maestro.** Productos, recetas, cartas, plantillas de APPCC, plantillas de tarea y objetivos que viven en la organización o en el área:

| Política    | Qué significa                                                                    |
| ----------- | -------------------------------------------------------------------------------- |
| Obligatorio | El local lo lee del maestro. No puede editarlo, y un cambio arriba llega a todos |
| Sugerido    | El local puede desviarse, y su desviación queda registrada y visible             |
| Libre       | El local lo gestiona por su cuenta                                               |

Así una franquicia bloquea la receta del plato estrella y deja libre la carta de vinos.

**Lo que nunca se hereda:** el stock, los albaranes, los precios de compra reales, los fichajes y los canales de chat. Son del local siempre.

**Comparativa de compras:** «Bar Puerto está pagando el aceite un 11 % por encima del precio de grupo.» Es el tipo de aviso por el que una cadena paga.

**Visitas y auditorías de local.** El area manager visita con un checklist en el móvil, puntúa, adjunta fotos y firma. Queda el informe, la comparación entre locales y las acciones pendientes con responsable y fecha. Hoy esto se hace en una libreta o en un Excel.

**Movilidad de personal:** asignar a alguien un turno en otro local desde el mismo cuadrante, con sus horas y su coste imputados allí.

---

# 12 · APP · ALMACÉN

El corazón. Lo que la app sabe que hay y lo que no. Todas las demás leen de aquí.

_Su navegación: Resumen · Productos · Movimientos · Compras · Mermas_ (manda la tabla B5 del Plan)

## Hoy

La pantalla de inicio de la app: lo que hay que atender ahora. Bajo mínimo **con su previsión de agotamiento**, caducidades de esta semana, pedidos por recibir, precios que han subido, productos sin precio e inventario pendiente. Cada línea con su botón.

## Productos

Cada producto guarda nombre, categoría, foto, unidad de compra («caja 3 kg»), unidad de uso (g/ml/ud), factor, peso variable, código de barras, tipo impositivo, alérgenos, mínimo en cámara y proveedor principal.

> **Y no se pregunta todo eso al darlo de alta.** El alta pregunta, con estas palabras: **producto**, **en qué se mide** (kg, L, unidades…), **cuánto trae** —en unidades, «cuántas unidades vienen»— y **el precio de todo eso**. Debajo, la cuenta hecha: «sale a 1,20 €/kg». Y dos cosas que antes faltaban: **cuánto hay ahora**, que entra en el libro como su primera línea, y **cuándo caduca lo más próximo**. Proveedor y categoría, opcionales.
>
> **No hay «cuánto se aprovecha»** (Richi, 22-nov-2026, [0150](../decisiones/0150-fuera-el-aprovechamiento.md)): **lo que entra es lo que se guarda, y lo que pide el escandallo es lo que sale**. Llega un kilo de atún: se guarda un kilo. Lo que se tira al limpiarlo se apunta como merma, al recibirlo (se guarda lo limpio y el resto es merma) o al limpiarlo después. Sin porcentajes ni cuentas para la plantilla. Y **cuántos gramos lleva una ración no es del producto: es de la ficha técnica** ([decisión 0021](../decisiones/0021-el-producto-se-mide-en-una-unidad.md)).

**En la lista, dos botones por producto:** un **+ verde** —ha llegado género, con el precio de siempre ya escrito; si ha cambiado, se guarda como precio nuevo desde hoy y el de antes queda en el histórico— y un **− rojo** —ha salido, y se dice por qué: gastado o vendido, una merma con su motivo, a otro local u otra cosa—. Todo acaba en el libro de movimientos, con quién y cuándo. Y en la ficha, un enlace pequeño: **«¿No cuadra lo que hay? Corrígelo»**.

> **Coste por unidad de uso = precio ÷ factor**
> Es lo que usan los escandallos. El precio del formato no costea nunca.

**El stock: la cifra manda, el historial explica.** Siempre visible y siempre editable a mano. Si el jefe de cocina dice que hay 4 kg, hay 4 kg: se apunta el ajuste con quién y cuándo. **Nunca se bloquea a nadie por cuadrar.** Por dentro, ese ajuste es un movimiento más del libro.

**Entrada de género por donde se pueda:** a mano, por foto del albarán, por documento o CSV, por lector de código de barras, dictándoselo a Fogón, o desde un escandallo al escribir un ingrediente que no existe. **Solo dos campos obligatorios: nombre y cantidad.**

Un producto sin precio se usa igual: cuenta cero, sale en amarillo en las fichas que lo llevan y Fogón lo recuerda hasta el primer albarán donde aparezca.

El consumo se valora a **precio medio ponderado**, recalculado en cada entrada. Es lo único que evita que el margen salte cada vez que llega un albarán caro.

## Almacén predictivo

Además del stock, cada producto enseña **consumo medio, velocidad de consumo, días restantes, previsión de agotamiento con fecha y hora, caducidades, precio histórico, evolución del proveedor y sugerencia de pedido con su motivo**:

```
POLLO

  Actual              4,2 kg
  Consumo diario      3,1 kg
  Prevision           se agota el viernes a las 20:30

  PEDIDO RECOMENDADO
  35 kg

  Motivo: mantener unos 5 dias de cobertura.
```

Y la comparación entre proveedores para lo mismo, que es donde aparece el dinero fácil.

## Proveedores

Ficha con CIF, teléfono, correo, web, días de reparto, pedido mínimo, forma de pago y notas. Botones grandes: WhatsApp con el pedido escrito, llamar, correo, web. Se llena solo: qué te sirve, gasto del mes, subidas detectadas, incidencias y puntualidad. Y **contratos marco** con precio de referencia, para comparar lo pactado con lo que de verdad te cobran.

## Pedidos

`BORRADOR → ENVIADO → RECIBIDO`. La sugerencia por bajo mínimo respeta el calendario de reparto y avisa si el pedido no llega al mínimo del proveedor. Al recibir, lo primero que pregunta es **«¿entero o con cambios?»**: entero son dos toques.

Y algo que casi ningún programa hace: **la factura del proveedor se concilia con sus albaranes**, con las diferencias señaladas. El albarán mueve stock; la factura confirma el precio.

## Inventario y Mermas

- **Inventario cíclico:** cada semana las referencias que suman el 80 % del valor, el resto una vez al mes.
- **El stock mínimo se calcula, no se escribe:** `consumo medio diario × días hasta el próximo reparto + 20 % de seguridad`, recalculado cada semana.
- **Al consumir, primero lo que antes caduca.** Con varios lotes manda la fecha, no el orden de llegada.
- **El food cost, teórico y real, uno al lado del otro.** El real sale de `(inventario inicial + compras − inventario final) ÷ ventas`. La brecha es donde está el dinero: por debajo de dos puntos es normal, por encima de tres hay algo que mirar, por encima de ocho hay una fuga. En Estook, con Estook TPV, los dos salen en Almacén › Movimientos › Consumo, y hasta tres puntos se da por bueno ([0151](../decisiones/0151-m20-2-lo-que-se-escapa.md)).
- **La desviación dice por qué.** Estook propone la causa más probable: consumo de personal sin registrar, error de escandallo, unidad de conteo distinta, recepción mal registrada o diferencia entre albarán y factura.
- **Quien compra no tiene por qué cerrar el inventario.** Es un permiso aparte.
- **La calibración:** si la cocina sirve un 6 % más de pulpo cada semana, eso pasa a ser el factor del producto. Necesita tres inventarios; hasta entonces sale como «aprendiendo».
- **Mermas en tres toques** con motivo obligatorio, también por voz y con foto. La comida del personal y las invitaciones van con motivo propio y como **partida aparte** del food cost.

_Documentos: inventario valorado · listado de productos con precios · etiquetas de cámara · hoja de inventario · informe de desviación · parte de mermas · pedido para el proveedor · comparativa entre proveedores · gasto por proveedor._

_Habla con: Escandallos (le da el coste), Servicio (le descuenta el consumo), Calendario (le pone las entregas), Negocio (le da el gasto)._

---

# 13 · APP · ESCANDALLOS

Aquí se calcula toda la carta, plato a plato. Es la app que convierte Estook en una herramienta de dinero y no de papeleo.

_Su navegación: Resumen · Escandallos · Fichas · Análisis_

## El escandallo y la ficha técnica, cada uno en su sitio

Son dos cosas, y van en dos pestañas (Richi, 16-oct · [0090](../decisiones/0090-el-repaso-del-16-oct.md)): **el escandallo desgrana el plato** —lo que lleva, cuánto y lo que cuesta— y **la ficha técnica enseña a hacerlo**. La ficha técnica no se escribe dos veces: coge el plato de la Carta y lo que lleva de su escandallo, y solo añade los pasos, cada uno con su foto si se quiere. Para hacerla, el plato tiene que estar en la Carta y tener su escandallo.

**El escandallo.** Ingredientes con cantidad editable, porcentaje sobre el total, coste por línea, coste total, base sin impuestos, margen, precio recomendado, alérgenos con símbolos oficiales y simulador de gramajes.

```
HAMBURGUESA ESTOOK                       version 4
────────────────────────────────────────────────
  Carne picada       180 g      1,44 €     42 %
  Pan brioche          1 ud     0,55 €     16 %
  Queso                2 ud     0,38 €     11 %
  Salsa de la casa    30 g      0,21 €      6 %
  Patatas            150 g      0,29 €      8 %
  Otros                         0,55 €     17 %
────────────────────────────────────────────────
  COSTE       3,42 €
  PVP        14,50 €     Food cost    23,6 %
  MARGEN     11,08 €     Objetivo    ≤ 30 %  ✓
```

**La ficha técnica.** Lo que lleva en gramos (del escandallo), los pasos numerados con su foto, el tiempo y las notas de emplatado y conservación. **Es la ficha de cocina y de sala** (0086): **sin un euro**, para leerla en el móvil, imprimirla o llevársela en PDF, y para que los nuevos aprendan.

## Por qué las fichas técnicas son el motor de todo

> **Sin ficha, un plato es un nombre y un precio. Con ficha, es un cálculo.**

```
FICHA DEL PLATO
├─ ingredientes × coste por unidad de uso → coste del plato
├─ coste vs. PVP                          → margen y food cost
├─ margen vs. objetivo                    → aviso de plato bajo objetivo
├─ × ventas del TPV                       → consumo teorico
│                                         → movimientos del Almacén
│                                         → desviacion contra el inventario
│                                         → coste real del dia
├─ ingredientes                           → alergenos y valor nutricional
├─ ingredientes                           → que pedir y cuanto
├─ pasos y fotos                          → formacion del equipo
└─ rendimiento                            → hoja de produccion del dia
```

El indicador de salud de los datos enseña cuántos platos llevan ficha y qué se está perdiendo: «38 de 96 platos con ficha. Los 58 que faltan son el 41 % de tus ventas, y de esa parte no puedo decirte el margen ni descontar género.»

**Un plato sin ficha no bloquea nada:** se vende, cuenta en dinero, y sale marcado en «sin ficha».

Y hacerlas es más rápido de lo que parece: **los platos ya están en la Carta** con su nombre y su precio —se montan ahí primero, y aquí se desgranan (0086)—, o vienen del TPV, los ingredientes se buscan en el catálogo de referencia, **Fogón propone un borrador** a partir del nombre del plato y de recetas parecidas, y el jefe de cocina solo ajusta gramajes. De diez minutos por ficha a dos.

## Margen explicado

Cada plato enseña PVP, coste, food cost, margen, margen en euros, objetivo y desviación. Y cuando algo cambia, Fogón lo explica:

```
ACEITE  +12 %

  Afecta a          7 platos
  Bajo objetivo     2 platos
  Impacto maximo    -3,8 puntos de margen
```

> Respeta el sistema de dependencias existente. **Nunca se modifican ventas históricas. Nunca se recalcula el pasado con precios de hoy.**

## Sin modo cocina

Lo hubo (0087) y se quitó el 16-oct (0090): en servicio, la cocina tendrá **Estook TPV**, donde llegan las comandas; fuera del servicio, los cocineros abren Estook para gestionar, y la ficha técnica se lee en el móvil o en su PDF. No se mezclan las dos cosas.

## Lo demás que la hace una app de verdad

- **Biblioteca con colecciones:** por categoría, por temporada, por dificultad, y colecciones propias.
- **Elaboraciones** con escandallo, coste y rendimiento propios («rinde 2 litros»), anidables, con detección de ciclos; **su stock, con la hoja de producción**. **Por ahora no se ofrecen** (0090): Richi no quiere otro escandallo de las salsas. Lo construido sigue en la base y las recetas que ya las llevaban las siguen enseñando.
- **Extras y sustituciones**: se configuran en **Estook TPV**, plato a plato, que es donde se venden; cada extra gasta lo suyo del almacén (0092).
- **Una sola receta a la vista, con historial** (0086): al cambiarla se confirma y se guarda, y esa es la de ahora. El historial, plegado, dice quién cambió qué y cuándo, y deja ver la de antes y recuperarla. Por dentro guarda cada receta entera, porque **lo vendido se cuenta con la receta de ese día**. Sin versiones numeradas ni comparador: Estook limpio.
- **Por ración o por tanda, y escalado:** la receta se escribe para una ración o para la olla entera («sale para 25»), y la ficha técnica se escala en pantalla y en el PDF: «esto es para 10, dame para 35» (0092).
- **Análisis:** qué platos están bajo objetivo, cuáles no se revisan desde hace seis meses, cuáles llevan un producto sin precio.
- **La ficha se imprime o se descarga en PDF**, sin QR: quien quiere la de hoy la abre en Estook (0092).

## Tres cosas que la competencia no da bien

**Alérgenos calculados** a partir de los ingredientes. Salen en la ficha, en la carta digital y en el listado de alérgenos, que es obligación legal informar. **El valor nutricional, cuando el catálogo de Estook traiga los datos de cada producto** (0086): teclearlos uno a uno es mucho trabajo para un bar.

**Hoja de producción del día.** Cruzando el menú programado, las ventas previstas y lo que ya hay elaborado, sale la lista de mise en place. Es lo primero que mira un jefe de cocina al llegar.

**Escalado a evento.** «Esto es para 10, tengo un catering de 120»: gramajes, compra necesaria y coste total, en un botón.

_Habla con: Almacén (le pide el coste), Carta (le da coste y margen), Servicio (le explica el consumo), Negocio (le da la rentabilidad)._

---

# 14 · APP · CARTA

Aquí se compone lo que va impreso y lo que ve el cliente. **El plato es uno solo y nace aquí** (0086): la Carta es la dueña de **lo que se vende y a cuánto** —su sección, su descripción, su foto y su precio en cada canal— y Escandallos, de **lo que lleva y lo que cuesta**. Cada dato, un dueño; los dos miran el mismo plato.

_Su navegación: Carta · Canales · Menús · Análisis_

**Más limpia, y con su carta online** (Richi, 11-nov-2026; [0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 1.5; lo que entra, en el Plan, M11 y M12). Al entrar en Carta **se ve la carta, sin pestañas**; «Agotados» solo aparece, y en rojo, cuando hay algún plato agotado. En los tres puntitos, **«Carta online»**: el enlace de la carta del local, su QR para descargar o imprimir —solo, o con «¡Escanea el QR para ver la carta!»— y **la carta para imprimir**, en cinco diseños (desenfadado, clásico, juvenil, formal y sobrio), vectorial y en PDF de imprenta, con el logo solo en la portada: «te ahorras el diseñador».

## Montar la carta

Secciones que se añaden y se ordenan arrastrando. Dentro, platos con nombre, precio, descripción y foto, **y se añaden varios de golpe** —nombre y precio, fila a fila— porque así se pasa una carta de papel. Su ficha, en Escandallos, les da los alérgenos y el coste; mientras no la tienen, salen en «sin ficha». **Lo que se vende tal cual** —el chuletón, la lata, la botella— **se trae del Almacén de golpe, ya vinculado**, y la carta dice **sus alérgenos con su dibujo, si pica y si es vegetariano o vegano**, y cuántas unidades lleva la ración cuando importa (0087). Cada plato se marca **agotado** desde el móvil, en dos toques, y desaparece de la carta digital, del PDF y del análisis. Estook recuerda que hay que marcarlo también en el TPV.

**Precios por canal.** El mismo café vale 1,30 € en barra, 1,60 € en terraza y 1,80 € en reparto, donde además la plataforma se lleva su comisión. **Los canales tienen su sección** (0086), con todas las plataformas programadas —hoy se activa Uber Eats, que es la que se usa—, su comisión y su envase; y **cada plato lleva su precio a mano en cada canal**, que es como se hace. Activar un canal no lo conecta: recibir sus pedidos es Estook Link.

**Menús** ([0103](../decisiones/0103-las-respuestas-de-m10-2.md)). El **menú del día** nace hecho —Primeros, Segundos y Bebida, y «¿entra pan, café, postre?»—, con secciones que se añaden y se quitan, **un precio**, suplementos («entrecot +4 €») y **lo que deja en el peor y en el mejor caso**, con el plato que lo hunde señalado. «Añadir plato» trae uno de la carta o crea uno nuevo, que es un plato más y se desgrana en Escandallos. **«Otro menú»** —ejecutivo, degustación, de grupo— está a un botón discreto. **«Descargar»** se despliega: el cartel para el local, en grande y en vectorial, el PDF, compartir y la imagen para redes. Se guarda el de cada día. Quien no sirve menús lo dice la primera vez y la pestaña se esconde, hasta que la enciende en Ajustes. El prorrateo de impuestos cuando llevan bebida, con la facturación (M20B).

**El menú del día de Fogón.** Lo propone cruzando lo que caduca, lo que hay, lo que no se ha repetido en dos semanas y el margen objetivo, **cuando el local lleve cuatro semanas haciéndolo** (0103): antes no tiene historia de la que aprender.

## El análisis, que es lo que nadie más te da

|                | Se vende mucho                     | Se vende poco     |
| -------------- | ---------------------------------- | ----------------- |
| **Deja mucho** | Estrella · dale sitio              | Puzzle · empújalo |
| **Deja poco**  | Caballo · baja coste o sube precio | Perro · quítalo   |

Y la matriz de decisión, que es la misma idea vista de frente:

```
POPULARIDAD
     ↑
     │  ⭐ ESTRELLA          🔥 POPULAR
     │
─────┼───────────────────────────────→ RENTABILIDAD
     │
     │  ⚠ REVISAR            💰 RENTABLE
```

**Llega con Estook TPV** (0103), que da lo vendido de cada plato sin que nadie lo apunte: sin ventas de verdad, el cuadro diría cosas falsas. Fogón clasifica en estrellas, rentables, populares, a revisar y candidatos a retirar. **Nunca retira ni modifica nada por su cuenta.**

**El equilibrio de la carta:**

- Cuántos platos hay de cada familia y si la carta está descompensada.
- El rango de precios: si hay un salto raro, si falta algo en la franja media.
- Cuántos platos comparten ingrediente principal, que es lo que dispara las mermas.
- Cuántos llevan producto de temporada y qué va a pasar cuando suba.
- **El tamaño de la carta:** una carta de 80 platos no se puede ejecutar bien ni comprar bien, y Estook lo dice.

**Y la comparación con tu zona:** qué cobran los de al lado por el menú y por los platos que también tienes tú. **La busca Fogón en internet** cuando se lo pides —«Analiza mi zona»—, con el enlace y la fecha de cada precio, y la deja guardada; las medias las calcula Estook, y con menos de tres locales no juzga un plato (0103). **Una vez cada diez días**: buscar en internet cuesta más que preguntar, y los precios de una calle no cambian de un día para otro (0104, [0135](../decisiones/0135-r4-precios-ia-y-papeles.md)).

## Diseños y carta digital

Plantillas de verdad —minimal, elegante, bar, tradicional, moderno—, en vectorial, con la marca del local. Se genera con los datos reales, así que cambiar un precio no obliga a rehacer el diseño.

La **carta digital** es la página pública del local con su QR en tres formatos: mesa, cartel y pegatina. Precios del canal elegido, filtros por alérgeno y dieta, idiomas por el móvil del cliente, agotados en vivo y enlace para dejar reseña. Carga en menos de un segundo, aparece en Google, **sin cookies ni seguimiento**.

---

# 15 · APP · CALENDARIO

Todo lo que pasa en el local, en un sitio. **No es un calendario de turnos: es el calendario del negocio.**

_Su navegación: Calendario · Vacaciones · Turnos_ (Tareas se quitó el 11-nov-2026: las limpiezas periódicas son del APPCC).

**Una app completa de calendario** (Richi, 11-nov-2026; [0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 1.1 y 1.2; lo que entra, en el Plan, M14). El gerente, el jefe de cocina y el jefe de sala ponen **recordatorios** —una limpieza, una revisión, la visita de Sanidad, una reserva de 50, un evento de cinco días— para **todos, solo sala o solo cocina**, y el grupo recibe el aviso ese día, o cada día si son varios. Cada empleado tiene **sus notas personales**, con recordatorio si quiere. Y en **Vacaciones**, los jefes las ponen o los empleados las piden, y se validan o se propone otro día; cada uno ve los días que le quedan.

| Qué vive aquí |                                                               |
| ------------- | ------------------------------------------------------------- |
| Turnos        | Quién trabaja, en qué tramo y en qué puesto                   |
| Entregas      | Los repartos de cada proveedor, sacados de sus días           |
| Limpiezas     | Campana, cámaras, extractores, fondos, con su periodicidad    |
| Tareas        | Apertura, cierre, y las que se creen                          |
| Mantenimiento | Revisiones de equipos y visitas de técnicos                   |
| APPCC         | Los registros que tocan hoy                                   |
| Menús         | Qué menú del día está programado                              |
| Eventos       | Reservas grandes, catering, celebraciones                     |
| Cierres       | Vacaciones del local, festivos, días especiales               |
| Personas      | Vacaciones, bajas y permisos aprobados                        |
| Caducidades   | Lo que caduca, sacado de los lotes                            |
| Avisos        | Lo que publica quien lleva el local, para los roles que elija |

**Los módulos publican; el Calendario pinta** ([decisión 0031](../decisiones/0031-el-calendario-recoge-lo-de-todos.md)). Compras escribe sus entregas, el Almacén sus caducidades, Equipo sus turnos, Servicio su APPCC, y si el origen cambia, su evento cambia con él. Y quien lleva el local publica **avisos** —«Inspección el jueves», «Cena de equipo el 20»— eligiendo **qué roles los ven**: toda la plantilla, solo la cocina, solo la sala. Lo filtra la base, no la pantalla. Hoy y mañana salen en el Panel desde M7.

## Lo que hace que sea una app y no una rejilla

- Turnos partidos con dos o más tramos.
- Copiar la semana anterior.
- **Coste en vivo mientras montas:** la semana lleva 1.240 € y el objetivo son 1.150 €.
- Avisos automáticos: descanso menor de 12 h, más de 40 h, turno sin cubrir, choque con una vacación aprobada.
- **Borrador y publicado.** Hasta publicar, el equipo no lo ve.
- Al publicar, cada uno recibe **lo suyo**, no el cuadrante entero.
- Al cambiar algo, **solo se avisa al afectado**, y el aviso dice qué cambia.
- Vista «Solo el mío».

## Horarios inteligentes

Un botón: **generar horario con Fogón**. Se le pide «hazme el horario de la semana que viene» y usa, cuando existan: disponibilidad, contratos, horas objetivo, vacaciones, ausencias, turnos anteriores, eventos, necesidades mínimas de cada puesto y coste laboral.

```
HORARIO PROPUESTO

  Coste estimado         1.184 €
  vs semana anterior      -6,3 %

  COBERTURA
    Cocina                  98 %
    Sala                   100 %

  ⚠ El miercoles falta 1 camarero entre 20:00 y 22:00

  [ Editar ]  [ Aceptar horario ]
```

> **Nunca se publica automáticamente.** El cuadrante propuesto nace en borrador, y publicar es un acto de una persona.

**Lo que ya tiene para empezar:** el **horario publicado** de cada semana —quién entra, qué día y a qué hora; desde el 9-oct, el único ([0081](../decisiones/0081-un-solo-horario-y-las-incidencias.md))— y **sus horas de verdad**, fichadas, frente a las de su contrato, con las extra de cada uno. Es lo primero que un cuadrante necesita saber, y lo que Fogón leerá para proponerlo. Del mismo horario salen los avisos al móvil: el del horario publicado, el de un cambio en lo tuyo y **«entras en 5 minutos: ficha ya»**.

---

# 16 · APP · EQUIPO

Quién trabaja, con qué condiciones, cuántas horas y cuánto cuesta.

_Su navegación: Resumen · Personas · Fichajes · Incidencias. El horario de la semana vive en Calendario › Turnos, y el Resumen lleva a él ([0082](../decisiones/0082-el-repaso-antes-de-m9.md))._

**La ficha del trabajador** (Richi, 11-nov-2026; [0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 1.3; lo que entra, en el Plan, M13). Al invitar a alguien, Estook pregunta si su ficha se hace **a mano o automática**: en automática se sube el contrato, **Fogón lee** las horas, el tipo de contrato, la incorporación, la jornada, el convenio y las vacaciones, y **el gerente revisa y confirma**. Quien ya está tiene «Subir contrato». De la ficha salen las horas, las vacaciones y la exportación de sus fichajes por fechas.

## Personas

Ficha con rol, alcance, contacto, contrato y sus documentos. Alta por invitación con **PIN generado y mostrado en pantalla** para darlo en mano. Retirar acceso mata el PIN al instante, deja los turnos futuros sin cubrir con aviso y **conserva la persona**, porque sigue en lo que hizo. Quien se va y vuelve se reactiva con todo.

**Y sin correo también** ([0057](../decisiones/0057-quien-es-quien-en-el-tpv.md)): a un extra, a un ayudante o a quien no quiera dar su correo se le da de alta con su nombre y su PIN. Ficha, sale en el cuadrante y entra en los terminales del local; lo que no puede es entrar desde un móvil propio, que pide algo suyo.

El **coste por hora** vive aquí, con vigencia y con permiso propio. Y para quien no quiera meter sueldos, la alternativa por defecto: **coste medio por puesto**, que da un porcentaje de personal correcto sin datos individuales.

**La ficha de cada persona** se abre desde donde aparezca su nombre —la lista del equipo, el widget de Personas, Equipo › Resumen— y enseña: su puesto, si está **en línea** o **cuándo entró por última vez**, sus horas de hoy, de la semana y del mes, sus últimos fichajes y **sus incidencias** —si faltó o llegó tarde a su turno publicado— con «Ver más» (0081).

**Lo que cobra, aparte y privado.** Por hora, o al mes con sus horas de contrato —y entonces Estook lo reparte: `sueldo ÷ (horas semanales × 52 ÷ 12)`—. **Cada uno ve lo suyo.** El de los demás lo ve y lo pone solo quien tiene el permiso de coste de personal, **nunca hacia arriba** —un gerente no ve ni pone lo que cobra quien está por encima de él— y **nadie se pone el suyo**. A quien no tiene ese permiso el dato no le llega: no se esconde, no se envía.

El acceso de cada uno —PIN nuevo, contraseña nueva, cerrar Estook en sus aparatos, retirar— va dentro de un solo botón, **«Acceso»**, y cerrar y retirar preguntan antes. En la lista, en vez de «dentro», se lee **«en línea»** o **la última vez que entró**.

## Fichajes

Se ficha **en un toque**, desde el Panel o desde Equipo › Resumen: «Fichar la entrada», «Fichar la salida».

- **Se pide la ubicación al entrar y al salir**, y se guarda a cuántos metros del local se hizo. **Dónde está el local lo dice su ficha de Google**, que se elige en el alta ([decisión 0030](../decisiones/0030-el-local-se-situa-con-google.md)); mientras no esté conectado, se marca una vez en Ajustes —«estoy en el local: márcalo»— **desde un móvil dentro del local**, con el radio que acepta. Un ordenador o un TPV no tienen GPS y marcan la manzana: Ajustes lo avisa.
- **El permiso no cuenta como espera.** Si el móvil pregunta «¿permitir la ubicación?», se espera a que se conteste; y si la posición exacta no llega, vale la aproximada de la wifi, con su precisión apuntada.
- **Nunca bloquea.** Si la persona no da permiso, si no hay señal o si el aparato no la da, se ficha igual y **queda escrito por qué**. Un fichaje hecho lejos no se rechaza: se señala, y lo mira quien lleva el equipo.
- **Nada de huella ni de biometría.** Y en un aparato del local en modo quiosco, con PIN, cuando llegue.

**Cada uno ve lo suyo. Quien lleva a otros, lo de los suyos**: el jefe de cocina, la cocina; el jefe de sala, la sala; el gerente y quien está por encima, todos. Lo decide la base de datos, no la pantalla ([decisión 0025](../decisiones/0025-fichar-pide-donde-y-no-bloquea.md)).

**El registro no se borra.** Se corrige —la salida que alguien olvidó, una entrada mal puesta— **con nombre y motivo**, y **la corrección es un registro nuevo que no borra el original**: los dos se ven. **El trabajador ve cualquier cambio en lo suyo y recibe un aviso.** Se conserva cuatro años, y se exporta entero para la Inspección ([0062](../decisiones/0062-lo-legal.md)).

**Resumen**, para quien lleva gente: las horas de cada uno en la semana, el mes o los últimos treinta días, **frente a su contrato**, con las extra y los turnos de más de doce horas señalados; y el coste, si se tiene permiso para verlo. Y el número que casi nadie enseña, cuando haya cuadrante (M14): **lo planificado contra lo fichado**. «Planificaste 32 horas y se ficharon 38», con su desglose y el coste de la diferencia.

## Ausencias

Vacaciones, bajas, permisos y asuntos propios, con solicitud, aprobación y saldo. **Sin** calendario de festivos de cada pueblo **ni** bolsa de horas: complican mucho y ayudan poco ([0201](../decisiones/0201-el-camino-hasta-vender.md), apartado 4).

---

# 17 · APP · SERVICIO

El día a día: abrir, controlar y cerrar.

_Su navegación: Jornadas · APPCC · Cierres de caja · Reservas · Delivery_ ([0241](../decisiones/0241-jornadas-cierres-personal-y-los-objetivos.md)). Jornadas dice cómo ha ido el día en una sola pantalla; **los cierres de caja tienen su sitio en el menú**, que los pidió Richi (28-dic); y lo que vende cada persona vive en Negocio › Personal.

## Sala, cocina y cobro · Estook TPV

_Para el local que cobra con Estook. **Aquí va el resumen: la especificación entera, y lo único que manda, es el Anexo TPV y facturación.**_

**Para el cliente se llama Estook TPV**: Estook es donde gestiona, y Estook TPV, el servicio. **Es la misma cuenta**, con el mismo PIN y los mismos datos al momento: lo que se cobra a las 14:31 está en Negocio a las 14:31, sin subir un CSV ni emparejar nada. Se instala aparte, con su icono, y **sigue funcionando sin internet**.

**Sala.** El plano de mesas por zonas, con su estado de un vistazo. Y **tres formas de vender, porque no todo es una mesa**: mesa, barra —se pide y se cobra en el mismo gesto— y para llevar.

Se abre una mesa con sus comensales, se toma nota con la carta de su canal, y **cada plato se puede asignar a un comensal**, que es lo que luego permite dividir la cuenta de verdad. Se manda a cocina por tandas y se **marcha** la siguiente cuando toca. Se mueven, se juntan y se dividen mesas, y **se traspasan a otro camarero** al cambiar el turno. **Quitar un plato deja siempre autor y motivo**; si ya estaba en cocina, además pide permiso y cocina se entera.

**Y la mesa puede llevar un aviso de alergia.** Se elige de los catorce alérgenos que Estook ya tiene en las fichas, y a partir de ahí la sala avisa antes de mandar un plato que lo lleve y la comanda sale marcada en cocina. Un TPV sin escandallos no puede hacer esto.

**Cocina.** Una pantalla en tiempo real, a pantalla completa y **sin un solo importe**: lo que entra, cuánto lleva, lo que está listo y el aviso a sala. Funciona sin IA.

**Cada partida ve lo suyo.** El de la plancha no tiene que leerse los postres de otras cuatro mesas para encontrar lo que le toca. Y hay **pantalla de pase**, que ve el pedido entero y es lo que hace que la mesa salga junta y caliente.

**Y desde cualquier plato se abre su ficha técnica**, con su foto, sus gramajes y sus pasos, en el idioma del cocinero. Un cocinero nuevo deja de necesitar que alguien le explique cada plato en mitad del servicio. Eso solo lo puede hacer quien ya tiene las fichas, y es la razón por la que existe Estook.

**Y si la cocina prefiere papel**, la comanda se imprime **en la impresora que ya tenga el local**, sea de la marca que sea, y sigue saliendo aunque todas las tablets estén apagadas. La pantalla hace más que el papel —tiempos, prioridades, marcar plato a plato— y por eso se ofrece primero; el papel es un añadido, no un requisito.

**Precuenta.** Se imprime o se enseña cuando la mesa pide la cuenta. Dice «PRECUENTA · No válido como factura» y no lleva número de factura ni QR.

**Cobro.** Efectivo, tarjeta en el datáfono del local o las dos cosas. La cuenta se divide por comensal, por platos o a partes iguales, y **cada cobro sale con su ticket**, con el QR tributario y la leyenda VERI*FACTU, **lo pida el cliente o no**: lo que elige es llevárselo en papel, por correo o en un QR. Si el ticket no se puede emitir, la mesa no se cierra. Sin internet, justificante provisional y el ticket al volver.

**El dinero no pasa por Estook.** El efectivo va al cajón, que **se abre solo al cobrar en efectivo**; la tarjeta, al datáfono del banco. Y más adelante, **el datáfono conectado**: el importe viaja solo y vuelve «aprobado», sin teclear. Y con **Estook TPV para Android**, **el TPV portátil cobra con tarjeta en la mesa**: el cliente acerca la tarjeta o el móvil al propio aparato, que imprime el ticket ahí mismo (Anexo, 10.7). En todos los casos el dinero va a la cuenta del local.

**Caja.** Apertura con fondo, entradas y salidas con motivo, y arqueo con su descuadre. **Abrir el cajón sin venta se puede, con motivo, y queda apuntado.** El local elige **caja central o la bolsa de cada camarero**, que la liquida al acabar. El cierre de cada caja es el **informe Z**, con **arqueo ciego** —se cuenta sin ver lo que debería haber— y **el total del datáfono cuadrado con lo cobrado con tarjeta**. **El cierre del día suma las cajas y se rellena solo**, con origen «Estook TPV».

**Tickets y facturas.** Todos los emitidos, con su estado ante Hacienda. Si un cliente pide factura, se hace desde su ticket en un toque (el ticket se canjea, no se borra). Una devolución es una rectificativa, nunca una edición.

**Dónde vive.** En **Estook TPV**, una aplicación aparte con su inicio ([0107](../decisiones/0107-estook-tpv-el-tpv-entero.md), Anexo capítulo 11): cada aparato del local se vincula con un código y se le dice qué es —caja, comandero, pantalla de cocina o de barra—, y entra quien teclea su PIN. Lo que se consulta vive dentro de Servicio, en Estook: **la caja es una vista de Jornada** y **los tickets y facturas, una vista de Ventas**.

## Jornada

Se abre sola con el primer fichaje o la primera venta importada. Fija la **fecha operativa** con la hora de corte del local: lo cobrado hasta las 06:00 cuenta del día anterior, **y lo calcula el servidor**.

## Ventas

| Origen                     | Fiabilidad | Qué permite                                                        |
| -------------------------- | ---------- | ------------------------------------------------------------------ |
| Estook TPV                 | Máxima     | Todo, en el momento: cada plato, sus extras, mesa, camarero y hora |
| Conexión con el TPV        | Alta       | Todo: consumo real, desviación, análisis de carta                  |
| Canal de reparto conectado | Alta       | Todo, con su comisión descontada                                   |
| CSV del TPV                | Alta       | Todo, con un minuto de trabajo                                     |
| Foto del Z                 | Media      | Consumo aproximado, marcado como estimado                          |
| Total del día              | Baja       | Caja y gasto al día, consumo repartido por mix histórico           |

> **Regla que no se rompe:** una jornada estimada no entra en la desviación de género sin avisar. Sale sombreada y etiquetada.

**Sin TPV conectado, la caja se cierra a mano, y en un minuto.** El total del día, cómo se cobró —efectivo, tarjeta, otros—, tickets y comensales, y si se quiere **qué platos salieron y cuántos**. O se sube el CSV que saca el TPV y se rellena solo. Con eso ya hay ticket medio y, al cruzarlo con el libro de movimientos, **food cost del día**. O se le hace una foto al Z y lo lee Fogón. Negocio › Ventas lo lee de ahí, sin volver a escribirlo.

**Al apuntar un plato, el importe se pone solo**: con el precio de la carta cuando exista (M10), y hasta entonces con el de la última vez que se apuntó ese plato. Se ve de dónde sale —«a 12,50 € cada uno, como la última vez»— y se puede cambiar.

## Delivery

Los pedidos que entran por los canales de reparto: qué está entrando ahora, de qué canal, y con qué comisión. **Uber Eats el primero**, y detrás Glovo y Just Eat.

Vive aquí y no en Carta porque lo que se mira en esta pantalla son los pedidos de hoy, que es la pregunta de Servicio. Lo que se publica en cada canal y a qué precio es de Carta, y ahí está: «Carta · Análisis · Por canal». Un plato puede valer distinto en la carta de sala y en la de reparto, con la comisión por medio, así que **el margen de delivery se mira aparte**; pero una venta de reparto descuenta género del libro de movimientos igual que la del TPV, así que **el almacén no se entera de por dónde entró**.

**La pantalla existe desde M6½ y no tiene botón de conectar.** Nombra los canales y dice qué va a entrar por ahí; la integración de verdad es **M29**, con lo que exige Uber Eats —cuenta de desarrollador, aprobación y el plazo de once minutos y medio para aceptar— escrito en la Arquitectura, capítulo 10. Un botón que abriera un cartel sería el fallo que este proyecto persigue desde M4 en el sitio donde más caro sale: el que hace pensar que el dinero ya está entrando solo.

**Y si el local cobra con Estook**, el pedido de reparto no se queda en esta pantalla: **entra en la misma cocina** que las mesas, por partidas, y —si la carta del canal se publica desde Estook— lo agotado en Estook se agota en la plataforma. Ninguna tablet de cada plataforma encima de la barra (Anexo, 10.8).

## APPCC

**Un sistema inteligente de tareas, no un formulario enorme** (Richi, 11-nov-2026; [0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 3.4). **Hecho entero** el 28-dic ([0239](../decisiones/0239-el-appcc-para-sanidad.md)). En Servicio, debajo de Jornadas, con cuatro vistas, **Hoy · Alérgenos · Papeles · Historial** ([0236](../decisiones/0236-el-appcc-la-investigacion-y-la-propuesta.md)), que juntan lo de siempre (recepción, temperaturas, limpieza, trazabilidad, proveedores, alérgenos, plagas, mantenimiento, higiene y formación, incidencias y documentación); el gerente configura, los jefes registran lo de su área y a los trabajadores solo les llega lo que se les asigna; los controles se generan solos; y sus informes salen en PDF para Sanidad. **Estook no se inventa límites legales.**

El plan lo monta el gerente o el jefe de cocina, con plantillas por tipo de local. El equipo lo rellena en dos toques y queda a su nombre: en su móvil, con su cuenta; en la tablet de cocina, pulsando su nombre. **Fuera de rango, el problema queda abierto hasta que se diga qué se hizo**, y el día se puede cerrar. Un punto sin registrar sale `NO REGISTRADO` en rojo, y no se puede registrar en el pasado.

Y la **trazabilidad de lote**: de un lote concreto, en qué elaboraciones entró y qué días se sirvió. Es la pregunta exacta que hace una inspección.

## Cierre en cuatro pasos y sesenta segundos

1. De dónde salen las ventas de hoy (la app propone la mejor fuente).
2. Mermas, por voz, por botones o ninguna.
3. El APPCC que falte.
4. Repaso, y queda a nombre de quien cierra, con su PIN.

Al cerrar se calcula el consumo teórico, se descuenta del almacén, se guarda la jornada con su origen y fiabilidad, y se dispara el análisis nocturno de Fogón. **Reabrir exige motivo escrito y queda en auditoría.**

**Lo que ya existe desde M16a** ([0105](../decisiones/0105-m16a-la-jornada.md)): **el día se abre solo** a la hora de corte y dura lo que dura —25 horas la noche en que se atrasa la hora—; **se cierra en tres pasos**, las ventas, las mermas y el repaso, y **en cuatro si el local lleva el APPCC** ([0237](../decisiones/0237-el-appcc-el-dia-a-dia.md)); queda a nombre de quien cierra por su sesión, **sin PIN en su móvil** (el PIN, cuando se cierre desde un aparato del local); y **lo reabre quien puede cerrar la caja**, escribiendo por qué, a la vista en el cierre. Servicio › Jornada › **En marcha** enseña el día y lo que pasa ahora, y se pone al día sola cada minuto. Lo vendido ya baja solo del almacén (M20).

---

# 18 · APP · NEGOCIO

Cómo va, por qué, y qué hacer.

_Su navegación: Resumen · Dinero · Platos · Personal · Reseñas_ ([0242](../decisiones/0242-el-resumen-el-dinero-y-los-platos.md)). Pulse y Costes se quitaron el 11-nov-2026 (0146), y Informes, el 28-dic: lo suyo está en el Resumen y en Dinero.

## Resumen

Día, semana, mes y año: ventas, materia prima, personal, prime cost, mermas, desviación y margen, con su objetivo y su comparación. Y la otra mitad del negocio: **productividad**. Ventas por hora trabajada, ventas por franja cruzadas con el personal que había, ticket por comensal y días fuertes y flojos.

**Presupuesto, después de vender.** Objetivo de ventas y de costes por mes, con el seguimiento al lado.

En cadena, la comparativa entre locales con gestión por excepción.

## Costes · quitado

**Quitado como destino el 11-nov-2026** ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 1.6): ya estaba en bastantes sitios. El food cost, en Ventas; las mermas, en Almacén; lo que no deja margen, en Escandallos; lo gastado, en Consumo. **Dónde se va el margen** se dice en Dinero › Lo que queda ([0242](../decisiones/0242-el-resumen-el-dinero-y-los-platos.md)), con cada línea llevando a donde se arregla.

## Reseñas y Competencia

**Reseñas.** Fogón **las busca en internet**, la primera vez el día que se crea la cuenta y después cada semana, y dice lo que más se repite, lo bueno, lo malo, las últimas y **qué hacer para mejorar**, con cuántas ha leído y de dónde. Al lado, la nota de Google y su evolución. **No se contestan desde Estook** ([0201](../decisiones/0201-el-camino-hasta-vender.md), apartado 3; por construir, con Servicio y Negocio). Y el cruce que importa: si las quejas de espera coinciden con los viernes noche, sugiere refuerzo, sin señalar a nadie.

**Competencia:** los locales de tu zona con su precio de menú, su valoración y su evolución, refrescados una vez por semana.

**Lo que viene de Google se lee una vez al día**, al cerrar la jornada, y se guarda: abrir una pantalla no llama a Google nunca. Cada llamada cuenta contra un tope por local y día, y si se llega, se para ([decisión 0030](../decisiones/0030-el-local-se-situa-con-google.md)).

## Exportar

**La exportación de datos ordenados, tipo resumen de todo** (Richi, 11-nov-2026), y lo que la gestoría necesita, en su formato: desglose por tipo de IVA, ventas por método de pago, compras por proveedor, horas del periodo. Por trimestres, en Excel, en PDF y en los formatos de A3, Sage, Contasol y Holded ([0243](../decisiones/0243-la-gestoria.md)). Y la **auditoría consultable**: quién, qué, cuándo, antes y después.

---

# 19 · APP · CUADERNO · quitada

**Quitada el 11-nov-2026** ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 1.4). Richi: «no vale para nada; con Calendario y Tablón lo cubrimos».

| Lo que iba a tener                          | Dónde queda                                                                |
| ------------------------------------------- | -------------------------------------------------------------------------- |
| Lo que tiene que saber el turno siguiente   | El **Tablón** del Panel                                                    |
| Mis notas                                   | Las **notas personales** del Calendario (capítulo 15)                      |
| Equipos y mantenimiento, con sus revisiones | **APPCC › Mantenimiento** (capítulo 17) y los recordatorios del Calendario |

---

# 20 · FOGÓN

No es un chat pegado al lado. Es **la capa que lee las siete apps**, y precisamente porque el ecosistema es cerrado puede decir cosas que un asistente suelto no podría.

## Presente en todas las apps, con el contexto de cada una

| Dónde       | Qué dice                                                                   |
| ----------- | -------------------------------------------------------------------------- |
| Almacén     | «El aceite ha subido un 12 %. Afecta a 7 platos y 2 quedan bajo objetivo.» |
| Escandallos | «El coste de esta receta ha subido un 8,2 % desde junio.»                  |
| Carta       | «Este plato vende mucho y tiene uno de los peores márgenes de la carta.»   |
| Equipo      | «El cuadrante actual cuesta un 6,8 % más que la semana pasada.»            |
| Negocio     | «El problema de este mes no son las ventas: es el coste de materia prima.» |

## Qué cruza

- El precio del albarán de ayer con el escandallo de un plato y con sus ventas del mes.
- Las quejas de espera de las reseñas con el cuadrante de los viernes.
- Lo que caduca el jueves con el menú del día que aún no está montado.
- Lo planificado con lo fichado y con las ventas por franja.
- El equilibrio de la carta con lo que cobran los de tu calle.

## Qué puede hacer

Analizar · resumir · comparar · detectar anomalías · recomendar · rellenar · generar documentos · proponer acciones · preparar horarios · leer albaranes · analizar cierres · analizar cartas · explicar datos.

## Cómo Estook le ahorra trabajo

Cada llamada al modelo cuesta dinero y tarda. La aplicación está construida para que Fogón trabaje lo mínimo, **y eso es también lo que la hace rápida**:

1. **Los números no los calcula la IA.** Coste, margen, food cost, desviación, horas y comparaciones salen de consultas a la base de datos. Fogón recibe el resultado ya hecho y solo lo explica. Es más barato, más rápido y, sobre todo, **no se equivoca**.
2. **Las reglas van en código.** «Bajo mínimo», «caduca en tres días», «plato bajo objetivo», «turno sin cubrir» son condiciones, no opiniones. **Dieciocho de cada veintidós avisos no llaman al modelo y cuestan cero.**
3. **Las fichas técnicas son datos, no texto.** Preguntar «¿cuánto me cuesta la hamburguesa?» no necesita a nadie leyendo una receta.
4. **El contexto va cacheado.** El resumen del local se envía una vez y las siguientes cuestan una décima parte.
5. **Cada tarea, a su modelo.** Redactar o leer un albarán, al económico. El análisis del cierre y las propuestas de precio, al grande.
6. **Lo pesado va en lote y de noche.**
7. **Las respuestas frecuentes se guardan** por local y día.
8. **Las imágenes se reducen antes de enviarse.**
9. **Se pide lo justo.** Fogón nunca recibe una tabla entera: pide el dato concreto.

_El objetivo: que un local de uso normal se quede por debajo de un euro y medio de IA al mes, con Fogón contestando en dos segundos. **Es un objetivo, no una medida**: se mide al construir Fogón, y la cuenta de hoy, con sus supuestos, está en [`coste-por-local.md`](../coste-por-local.md)._

## Lo que nunca puede hacer

1. **Guardar sin aprobación.** Propone y rellena; una persona confirma, y queda en auditoría marcado como venido del asistente.
2. **Ver más de lo que ve quien pregunta.** Un cocinero preguntando por márgenes recibe un «eso no lo llevas tú».
3. **Hablar con la base de datos.** Usa un catálogo cerrado de herramientas, cada una con sus permisos.
4. **Recibir una sola clave privada.**
5. **Inventarse una cifra.** Si el dato no está, lo dice.
6. **Ejecutar una operación crítica unilateralmente.** Ni publicar un cuadrante, ni retirar un plato, ni lanzar un pedido.

> Y una regla de seguridad que importa más de lo que parece: **el texto que viene de fuera —reseñas, webs de proveedores, albaranes, notas— se trata como dato, jamás como instrucción.**

## Cómo habla

Español de España, directo, máximo cuatro frases. Al gerente le habla de todo. Al jefe de cocina, de costes de cocina, precios, fichas, mermas y APPCC. Al cocinero, de sus tareas y caducidades, **sin un solo importe**. A sala, del menú, alérgenos y agotados.

**Ejemplos reales:**

- «El rabo de toro te deja un 2 % de margen. Sus ingredientes han subido un 14 % desde marzo.» → _Ver escandallo · Subir precio_
- «Sube el pulpo: la caja entró un 18 % más cara. Para tu 70 %, serían 19,90 €.» → _Aplicar_
- «Quedan 2,1 kg de merluza que caducan el 19 y hoy no está en el menú.» → _Ponerla en el menú_
- «El martes es tu día más flojo desde junio: te sobran dos horas de sala.» → _Abrir cuadrante_
- «Llevas tres mañanas con la cámara de pescado por encima de 4 °C.» → _Ver registros_

**Y por voz.** En cocina, con las manos ocupadas, la voz es la interfaz natural: apuntar una merma, registrar una temperatura, preguntar un gramaje, dejar una incidencia.

**Y la aplicación habla igual que Fogón.** Un título dice qué es y un botón dice qué hace. **Nada de párrafos que expliquen lo que ya se ve**: «Elige tu tema» y las opciones, no tres líneas sobre qué es un tema. Si algo necesita explicación, se explica una vez, corta y en su sitio; lo demás es ruido que enseña a no leer.

---

# 21 · El centro de alertas

Un sistema transversal con una regla que lo distingue de cualquier lista de notificaciones:

> **Una alerta que no se puede accionar no es una alerta: es ruido.**

```
🔔 7

  ● Stock critico
  ● Contrato proximo a vencer
  ● Margen bajo objetivo
  ● APPCC pendiente
  ○ Horario publicado
  ○ Sincronizacion con el TPV completada
```

Cada alerta lleva, sin excepción: **qué ocurre · por qué ocurre · qué impacto tiene · qué acción se recomienda · un botón para actuar.**

Fogón prioriza. Y la regla que impide el ruido: _un aviso cerrado no vuelve hasta que el dato que lo originó cambie; con «ahora no» vuelve en siete días; y nunca hay más de un aviso vivo por causa y producto._

---

# 22 · Los documentos

Un hostelero que consigue en un botón el cuadrante para la pared, la carta bonita para el atril y la carpeta de la inspección lista, **ya no se va**.

- Se generan **desde dentro de cada app**, en la pantalla donde están los datos. No hay una sección de documentos, porque un documento no es un sitio: es una salida.
- Previsualización real antes de generar, y tres acciones: enviar por correo o WhatsApp, imprimir, descargar.
- Dos versiones de cada uno: una completa y una sobria.
- Todos con el logo, el color, la dirección y el CIF del local, **jamás con los nuestros**.
- **Se guarda la receta, no el fichero:** regenerarlo dentro de un año da el mismo documento. Salvo los legales, que se guardan lo que diga su plazo ([`conservacion-de-datos.md`](../legal/conservacion-de-datos.md)).
- Cada uno diseñado a medida de su contenido. Nada de una plantilla genérica para todo.

**Documentos inteligentes.** Cuando alguien sube un documento, Fogón lo lee y propone:

```
Subir: contrato_proveedor.pdf

  Fogon extrae
    Proveedor          ·  Fecha de inicio
    Fecha de fin       ·  Condiciones
    Precios            ·  Renovacion

  Y genera aviso: «El contrato vence en 27 dias.»
```

Igual con los albaranes. **Fogón propone la lectura, una persona confirma, y la operación real la ejecuta el dominio.**

_Reglas que no se negocian: ninguna tabla se desborda, la cabecera se repite al partir, «pág. X de Y», legible en blanco y negro, tipografías incrustadas y huella de verificación al pie._

---

# 23 · Chat del equipo

Arriba, junto a la campana. **Es la forma oficial de hablar del trabajo**, y por eso queda registrado. Un chat normal, como los que todo el mundo ya usa, pero que sabe de qué local se habla ([0066](../decisiones/0066-sin-asesor-por-ahora-verifacti-y-el-chat.md)). **Hecho** ([0073](../decisiones/0073-c1-hablar.md), [0075](../decisiones/0075-las-respuestas-de-c2.md)), salvo lo de «Conectado al contexto», más abajo.

**Dónde se habla.**

- **El chat del equipo**, arriba del todo: todo el local.
- **Los canales que crean el gerente y los jefes** —«Cocina», «Barra», «Encargados»—, con su nombre y quién entra. «Todo el equipo» es el único que viene hecho, y no se borra (0075).
- **Privados**, entre dos personas o en un grupo pequeño, que abre cualquiera.

**Qué se puede mandar.** Texto, fotos, documentos y **notas de voz**, que en una cocina es lo que de verdad se usa · **tarjetas**: un horario, una ficha técnica, un plato, un pedido o un aviso se comparten y llegan como una tarjeta que se abre en su sitio, con los permisos de quien la recibe —a un cocinero le llega la ficha, no su coste—.

**Lo que tiene un chat de hoy.** **Entregado y leído**, con sus marcas; en un grupo, quién lo ha leído y quién no · responder a un mensaje concreto · reacciones · menciones, que avisan al móvil · mensajes fijados arriba, como comunicación oficial · buscador. **El chat no traduce** (0075).

**Lo que lo hace oficial.**

- **«Confirmar que lo he leído»**: quien manda algo importante —un cambio de horario, una norma de alérgenos— puede pedirlo, y ve quién ha confirmado y quién falta. Es la diferencia con un grupo de mensajería cualquiera.
- **Silencio fuera del turno.** A nadie le suena el trabajo fuera de su horario salvo que él lo encienda: es su derecho a desconectar, y es ley. El mensaje le espera.
- **Quien se va, sale solo.** Al retirarle el acceso deja de leer y de escribir, y lo que dijo se queda. No hay que echar a nadie de ningún grupo.

**Conectado al contexto.** Un jefe de cocina escribe «se ha terminado el pulpo». Estook puede ofrecer convertirlo en una incidencia, en un agotado, en un aviso a sala o en una tarea.

> **Con acción explícita, siempre.** Escribir un mensaje no marca un plato como agotado. Se ofrece, y alguien pulsa. **Nada de efectos secundarios ocultos.**

**Reglas:** cada uno ve los canales de su rol y sus privados. El gerente ve todos los canales del local, **nunca los privados de otras personas, tampoco el dueño**. El equipo de Estook no lee ninguno. Los ficheros van con enlace firmado y caduco, como el resto.

---

# 24 · Integraciones

La filosofía no cambia: **API oficial cuando existe, Estook Link para Windows, importación manual como último recurso**, con sincronización, idempotencia y estado de conexión a la vista.

Lo que se añade es una sección propia, con estados honestos:

```
🔌 INTEGRACIONES

TPV
  ● Agora        Conectado · ultima sincronizacion hace 4 min
  ○ Glop         Conectar
  ○ Last.app     Conectar
  ○ Revo         Conectar

CONTABILIDAD          DELIVERY           DATAFONOS         OTROS
  Holded                Glovo              Stripe Terminal   Google
  Sage                  Uber Eats          Viva.com
  Contasol              Just Eat           SumUp
```

> **No se enseña una integración que no existe como conectable real.** Tres estados y ninguno miente: **disponible**, **próximamente**, **manual**.

**Los datáfonos son del local** (Anexo, 10.7): conectarlos ahorra teclear el importe, y el dinero va a su cuenta. **No es la suscripción de Estook**, que también se paga con Stripe pero es otra cosa y vive en Ajustes › Suscripción.

## Los canales de reparto

Un pedido de una plataforma de reparto es una venta como otra cualquiera, y tiene que entrar por el mismo sitio:

```
Uber Eats ─────┐
               │
Glovo ─────────┤
               ├──→ ADAPTADORES ──→ ESTOOK
Just Eat ──────┤
               │
TPV ───────────┘
```

Cada proveedor tiene su adaptador; **todos transforman a los modelos internos de Estook**. No se crea una estructura de datos paralela: sería una segunda fuente de verdad.

Los pedidos alimentan ventas, almacén, escandallos, carta, analítica, rentabilidad, alertas y Fogón, exactamente igual que los del TPV. Con idempotencia por identificador de pedido, auditoría, reintentos y recuperación ante pérdida de conexión.

Y siempre que la API lo permita, Estook gestiona desde su interfaz el ciclo del pedido: aceptar, rechazar, cancelar o marcar como preparado.

> **El canal de reparto es externo:** Estook agrega y analiza sus pedidos, y no pasan por el cobro de la sala. Si el local cobra con Estook, **sí entran en su cocina** (Anexo, 10.8). El detalle técnico de cada integración está en la [Arquitectura](Estook-Arquitectura.md), capítulo 10.

---

# 25 · La API pública · quitada

**Quitada del todo el 11-nov-2026** ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md), 2.2). La API de dentro ya existe y sigue siendo la separación entre las pantallas y el dominio; Fogón usa sus herramientas por ese mismo camino, de forma controlada. Lo que entra de fuera —un TPV ajeno (M18), Uber Eats (M29)— entra por sus conectores, con los mismos comandos, permisos y auditoría.

---

# 26 · Ajustes

**Tres grupos, de lo tuyo a lo de todos** ([0272](../decisiones/0272-los-ajustes-nuevos.md)). Cada cosa está en un solo sitio, dice cómo está sin entrar, y nadie ve lo que no es suyo:

- **Tú**: Tu cuenta (contraseña, PIN, doble factor, sesiones, idioma, ayuda y salir) · Pantalla (letra, tema y modo cocina) · Avisos.
- **El local, con su nombre**: Datos y marca · Fichajes (desde dónde, cuándo es tarde y las pausas) · **Costes y objetivos** (los que ponen en verde o rojo los semáforos de toda la app) · **Ventas y canales** (Estook TPV o tu TPV, la carta, los pedidos online, Uber Eats, Glovo, las reservas y los menús) · **Facturación** (la empresa, las series, la autorización ante Hacienda y la declaración responsable; solo con Estook TPV) · Cobro con tarjeta.
- **Tu empresa**: Plan y locales · Empresa y seguridad.

**Arriba, la Puesta en marcha**: lo que falta, lo que está en marcha y lo que está listo, con su número en el botón de Ajustes. **El buscador encuentra también lo que se ajusta en otro sitio** («impresora» lleva a Estook TPV).

Queda por construir encender y apagar partes de la app, con el aviso de qué pasa: se ocultan, no se borran.

---

# 27 · Interfaz y experiencia

## De dónde se copia y de dónde no

De los buenos SaaS verticales y de los mejores TPV se adoptan **patrones**: navegación muy clara, agrupación por flujos de trabajo, menos ruido, acciones principales visibles, interfaces distintas según el rol, enseñar solo lo disponible y estados muy claros. **No se copia diseño, código, textos ni identidad.**

## Lo que no se negocia

1. **Se prueba en móvil real antes de entregar.** Ni un desbordamiento, ni un título cortado.
2. Tablas anchas → tarjetas en móvil.
3. Las cifras no se parten: tipografía tabular.
4. **Toque de 44 px mínimo.** Se usa con prisa y con las manos mojadas.
5. **Claro de fábrica, y oscuro si lo eliges.** El tema se elige en Ajustes —claro, oscuro o el del sistema— y se guarda en ese aparato, como el tamaño de letra: la tableta del pase quiere el claro a las dos de la tarde y el portátil de la oficina quiere el oscuro a las once de la noche, y puede ser la misma persona. Los dos temas cumplen los mismos mínimos de contraste, medidos. (Antes ponía «esquema claro fijo»; está cambiado en la [decisión 0024](../decisiones/0024-el-color-del-local-pinta-la-app.md).)
6. Estados vacíos con acción y errores en cristiano con botón.
7. **Deshacer siempre, diez segundos**, en todo lo que no tenga consecuencia legal.
8. Cero jerga y cero emojis, salvo los símbolos oficiales de alérgenos.
9. Una acción principal por pantalla. Formularios progresivos.
10. Nada de scroll infinito en el Panel.
11. Cada app con su icono y su acento de color, sobre el mismo fondo. **Y cada widget del Panel lleva el acento de la app de la que cuenta algo**, para que se lea de un vistazo de dónde sale cada cifra sin tener que leer el título.
12. **El color del local puede pintar la aplicación entera**, con su interruptor en Ajustes. El color que se guarda es el que eligió el local; el que se pinta se ajusta hasta cumplir el contraste, y se dice cuando ha hecho falta. Un color de marca no puede dejar un texto ilegible.
13. Tamaño de letra en tres pasos: el pase de cocina se lee de lejos.
14. **En el ordenador y en el TPV, lo que se abre encima es una ventana en el centro**, con el ancho de un formulario —lo que se lee sin girar la cabeza—, nunca de lado a lado de la pantalla. En el móvil sube desde abajo. Y una ficha se lee de un vistazo: **una etiqueta y su dato**, lo raro plegado, y ni una frase que explique lo que ya se ve.

## El principio que ordena todo lo demás

La aplicación no pregunta «¿qué tabla quieres modificar?». Pregunta **«¿qué quieres hacer?»**.

| Nunca                         | Siempre                      |
| ----------------------------- | ---------------------------- |
| Editar movimiento del almacén | Ajustar lo que hay en cámara |
| Crear entidad turno           | Crear horario                |
| Crear registro de APPCC       | Completar el control de hoy  |

## Velocidad, con números

| Acción                             | Objetivo |
| ---------------------------------- | -------- |
| Abrir una app desde la rueda       | 200 ms   |
| Abrir el Panel con un año de datos | 1 s      |
| Abrir una ficha técnica            | 300 ms   |
| Buscar en el buscador universal    | 150 ms   |
| Generar un PDF de una página       | 2 s      |
| Cargar la carta digital en 4G      | 1 s      |

**Una pantalla que no cumple su presupuesto de velocidad no está terminada.**

> **Sobre el tamaño del paquete.** Se mide en cada cambio y se vigila, pero **ya no es una norma que bloquee**: si una pantalla necesita algo que la hace mejor, entra, con su razón escrita y con el rendimiento comprobado. Lo que el usuario nota es el tiempo, no los kilobytes. Sigue en pie, eso sí, que **ninguna dependencia entra sin justificarse**.

## Las cuatro preguntas

Cada pantalla responde a: **¿dónde estoy? ¿qué puedo hacer? ¿qué necesita mi atención? ¿cuál es el siguiente paso?** Si no las responde, está mal diseñada.

## Salud de los datos

Un indicador con lo que le falta al local para que Estook funcione bien: cuántos platos tienen ficha, cuántos productos tienen precio, cuántos días llevan el APPCC completo, cuántas ventas tienen origen fiable. Convierte una tarea aburrida en un número que sube.

## Las gráficas

**Cada gráfica contesta una pregunta** —«¿voy mejor que la semana pasada?», «¿a qué hora se me llena?»— y siempre dice con qué se compara. Con profundidad y bien acabadas, pero **sin perspectiva que deforme las cifras**: una gráfica de Estook puede ser bonita; no puede mentir. El catálogo y sus reglas, en B9 del Plan ([0064](../decisiones/0064-las-graficas-contestan-una-pregunta.md)).

---

# 28 · Reglas de lógica

Detalles pequeños que, mal resueltos, hacen que un hostelero abandone en la primera semana.

- **El stock negativo se permite.** Si el sistema dice que no queda género, deja de creerse el sistema. Se apunta, se marca en rojo y sale en «Hoy» y en Almacén como «No cuadra», con por qué y el botón que lo arregla (0202).
- **La comida del personal no es merma**, ni las invitaciones. Van con motivo propio y como partida aparte, o el food cost miente.
- **Al servir, primero lo que caduca antes.**
- **El bajo mínimo sabe qué día reparte tu proveedor.** Avisar el jueves de un pescado que llega los martes no sirve de nada.
- **El menú del día importado del TPV se explota** a los platos que lo componen.
- **Importar dos veces el mismo fichero no cambia nada.**
- **Si sube el IVA, decides tú.** Estook enseña las dos cifras y aplica lo que digas.
- **La misma persona en dos empresas entra con un solo correo.** Invitar a un correo que ya existe añade una membresía, **nunca duplica la persona**.
- Si alguien tiene dos roles sobre el mismo local, **gana el más amplio**.
- **Lo que se hace con PIN queda a nombre de esa persona, con la hora y el aparato.** No es una firma electrónica: es identificarse en un aparato del local ([0057](../decisiones/0057-quien-es-quien-en-el-tpv.md)).
- **La cocina no tiene ordenador.** Las fichas se leen en el móvil o la tablet, y donde no hay, se imprimen o se descargan en PDF (0092).
- **Un producto en uso no se borra:** se desactiva y sigue en el histórico.

---

# 29 · Casos límite

| Situación                                              | Qué hace la app                                                                                                                                                                                |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Se cae el wifi en cocina                               | Fichajes, APPCC y mermas se guardan en el móvil y suben al recuperar señal (entrega I)                                                                                                         |
| El PC del local está apagado                           | Link sube lo pendiente al arrancar. No se pierde una venta                                                                                                                                     |
| El TPV cambia de versión y rompe el fichero            | Link avisa, guarda el original y se ofrece el camino manual                                                                                                                                    |
| Llegan ventas de un día ya cerrado                     | Entran en su jornada por fecha de servicio y avisan del ajuste                                                                                                                                 |
| Artículo del TPV sin emparejar                         | Cuenta en dinero, no descuenta género, y sale avisado                                                                                                                                          |
| Dos personas editan la misma ficha                     | Gana quien guarda primero; al segundo se le enseña qué cambió                                                                                                                                  |
| El producto cambia de formato                          | Precio nuevo con su formato; se compara por unidad de uso                                                                                                                                      |
| Pescado a peso variable                                | Se pide en piezas y entra en kilos reales; el coste va por peso real                                                                                                                           |
| Se vende un plato sin ficha                            | Cuenta en dinero, no descuenta género, sale en «sin ficha»                                                                                                                                     |
| Registrar una temperatura de hace tres días            | No se puede. Lo anterior queda `NO REGISTRADO`                                                                                                                                                 |
| Un local del grupo se queda sin gerente                | El area manager asume su Panel: ya lo tenía por alcance                                                                                                                                        |
| Se cambia una receta maestra que un local había tocado | Los obligatorios se actualizan; los desviados reciben aviso                                                                                                                                    |
| Se vende o se cierra un local del grupo                | Se deja de pagar al acabar lo pagado, sin cortar un servicio; queda en lectura, fuera de las medias, y se puede volver a abrir (0234)                                                          |
| Un pedido de reparto llega dos veces por webhook       | Se descarta el duplicado por identificador de pedido                                                                                                                                           |
| Impago                                                 | Solo lectura a los 7 días, archivo a los 60. **Nunca se borran datos**                                                                                                                         |
| Baja voluntaria                                        | Exportación completa en un clic y 60 días de lectura                                                                                                                                           |
| Se agota el presupuesto de IA                          | Se aplaza lo automático y se abarata el modelo. **Lo que el usuario pide se responde siempre**                                                                                                 |
| Se cae internet en pleno servicio (Estook TPV)         | Con la caja para Windows, la sala y la cocina siguen como si nada. Al cobrar sale un justificante provisional, que no es factura; al volver, los tickets se emiten en orden, con la incidencia |
| Hacienda no responde                                   | Se cobra y se emite con normalidad; los registros esperan en cola y se envían solos                                                                                                            |
| Un cliente pide factura con su NIF                     | Factura completa que sustituye a su ticket (canje). El ticket original sigue intacto                                                                                                           |
| Se devuelve un plato ya cobrado                        | Rectificativa del ticket, nunca editarlo. El género vuelve al libro solo si vuelve de verdad                                                                                                   |
| Hacienda rechaza un registro                           | Aviso al gerente con el motivo en cristiano y la corrección que toca. El original no se toca                                                                                                   |
| La impresora se queda sin papel o sin red              | Se avisa en sala y en el Panel, y los trabajos esperan en cola hasta que vuelva. Con la caja para Windows, **la cocina sigue recibiendo e imprimiendo aunque se caiga internet**               |

---

# 30 · La web pública

Separada de la app, con enlace a entrar. Bifurcación en la portada: **tengo un local / tengo varios locales**.

**Camino de local único:** qué es y en qué ayuda → recorrido con capturas reales → **los documentos que genera**, que se pueden abrir y ver (es el bloque que más convierte, porque es lo único tangible) → cómo cobra con Estook o se conecta con tu TPV → precios → preguntas frecuentes → crear cuenta (o probar gratis, cuando haya oferta). Autoservicio de principio a fin.

**Camino de cadena:** página propia con la comparativa entre locales, el catálogo maestro, el rol de area manager y los informes de grupo.

Además: una página por app, una de la carta digital, una de Fogón, una para gestorías, comparativa honesta con el mercado, casos por tipo de local, centro de ayuda público y páginas legales.

**Lo que no lleva:** testimonios inventados, logos de clientes que no existen, contadores falsos ni chat emergente a los tres segundos. Y ningún dato de un restaurante real.

> Y una decisión de tono, ajustada en la versión 1.2: **«con tu TPV o con el nuestro»** va arriba. Quien quiere seguir con su TPV lo conecta; quien quiere un solo sistema cobra con Estook. **Nunca se habla mal de ningún TPV.**

---

# 31 · Acceso y prueba

**Un correo, una identidad.** En Estook se entra con **Google** o con el **correo**, y después **la contraseña o el PIN**: **todo el que tiene PIN entra con él** y antes escribe un código que le llega al correo: la plantilla (camareros, cocineros y jefes de sala y de cocina), solo la primera vez en cada aparato; quien lleva un local, recursos humanos y la gestoría, cada vez. A los diez fallos se saca otro PIN ([0228](../decisiones/0228-quien-tiene-pin-entra-con-su-pin.md)). La contraseña que se pone nueva lleva más de 10 caracteres, una mayúscula, un número y un símbolo. En los aparatos del local —Estook TPV y fichar—, solo el PIN. **Lo olvidado se recupera sin esperar a nadie** ([0109](../decisiones/0109-el-pin-y-la-contrasena.md)): «He olvidado mi contraseña» manda un enlace al correo para ponerla, y «He olvidado mi PIN», uno que da un PIN nuevo para ese local. Dos formas de llegar por primera vez: **crear cuenta** desde `estook.com` —con Google, o con el correo y un código de seis cifras que demuestra que es tuyo— o **una invitación** de quien lleva el local. El mismo correo con Google y con contraseña es la misma persona (decisión 0042).

Después de entrar, en este orden: se comprueba el estado de la suscripción → si pertenece a varias organizaciones, se elige → si llega a varios restaurantes, entra en el Centro de control ([0230](../decisiones/0230-el-centro-de-control.md)) → si no ha terminado el onboarding, sigue por donde iba.

**Cambiar de local no cierra la sesión:** cambia el contexto, y el color y el logo de la cabecera, para que nadie apunte una merma en el local equivocado.

**Se paga al empezar, y la prueba es una oferta.** Quien crea su cuenta monta su negocio y elige plan. **Cuando hay campaña**, se enciende desde el admin una prueba gratis de 12 días y las cuentas creadas mientras está encendida entran con ella; la web lo anuncia sola. **La prueba pide tarjeta**: ese día no se cobra nada, el primer cobro es al acabar, se avisa por correo siete días antes y cancelando antes no se paga ([0048](../decisiones/0048-el-pago-con-stripe.md)).

Durante la prueba: 10 preguntas a Fogón y 3 documentos al día, 5 albaranes por foto en total, una consulta de competencia y sin acceso para la gestoría. **La conexión con el TPV sí entra en la prueba**, porque es justo lo que hay que demostrar. Los avisos de Fogón siguen funcionando, que son los que enganchan y cuestan cero.

> **El cobro con Estook no entra en la prueba, y no es tacañería.** Cobrar exige dar de alta el NIF del negocio en producción ante el proveedor de VeriFactu y firmar su autorización ante Hacienda: es un trámite real con un coste real, y no se hace para doce días. Durante la prueba, **la sala y la cocina funcionan enteras** —se toma nota, sale en cocina, se ve la precuenta—, que es lo que hay que demostrar; el botón de cobrar se abre al contratar, con el alta de facturación. La pantalla lo dice así, sin letra pequeña.

Al acabar la prueba sin contratar: **solo lectura, con todo exportable**. A los 60 días, archivo. **Nada se borra mientras dure su plazo**, y pagar lo devuelve todo tal cual; cuánto se guarda cada cosa después, en [`conservacion-de-datos.md`](../legal/conservacion-de-datos.md).

**Seguridad:** contraseñas con hash moderno, PIN único por local con bloqueo a los cinco intentos, enlaces de recuperación de un solo uso que no dicen si un correo existe, doble factor exigible desde la organización, límites de peticiones, enlaces de fichero firmados y caducos, y auditoría de todo lo que toca dinero, permisos o registros legales. **Nunca vemos ni guardamos datos de tarjeta.**

---

# 32 · Negocio

Estook no toca dinero: ni con Estook Pay, que lo ingresa Tapaya al local. Si el local cobra con Estook, sus tickets y facturas pasan por un proveedor de VeriFactu que se paga por NIF. La estructura de costes sigue siendo ligera: unos pocos euros por local y mes.

## Lo que cuesta servir a un local

**La cuenta entera, con de dónde sale cada precio, está en [`docs/coste-por-local.md`](../coste-por-local.md)**, y es la única: sus tablas salen de un fichero y se comprueban solas ([0065](../decisiones/0065-el-coste-por-local-y-la-copia-aplazada.md)). En corto, sin IVA:

| Local                                        | Le cuesta a Estook | Deja |
| -------------------------------------------- | ------------------ | ---- |
| Esencial, uso normal                         | ≈ 3,15 €           | 92 % |
| Pro sin TPV, uso normal                      | ≈ 4,40 €           | 94 % |
| Pro con Estook TPV, restaurante de carta     | ≈ 7,70 €           | 89 % |
| Pro con Estook TPV, bar muy ocupado y a tope | ≈ 34,00 €          | 51 % |
| Pay con Estook TPV, bar de tapas             | ≈ 17,00 €          | 78 % |

**Lo fijo:** hoy, nada; para vender, unos 65 € al mes; con Estook TPV, unos 163 €. **La IA tiene techo: nunca más de 1,65 € por local y mes**, que el servidor corta antes de llamar al modelo ([0135](../decisiones/0135-r4-precios-ia-y-papeles.md)); lo que gasta de verdad se mide con el piloto (Fogón 1 usa Claude Haiku 5.5, el más barato: [0097](../decisiones/0097-fogon-1-las-respuestas-y-la-base.md)).

> **Coste añadido si el local cobra con Estook.** El proveedor de VeriFactu (Verifacti) cobra **por NIF activo en producción**, no por local ni por aparato: **14,99 € al mes el primer NIF y 1,99 € cada NIF más**, sin IVA (con diez clientes, 3,29 € cada uno). Incluye **3.000 facturas al mes por NIF**, y a partir de ahí 0,002 € cada una, que es lo que de verdad mueve el coste: un bar de tapas hace el triple de tickets que un restaurante de carta facturando lo mismo. Las cuentas, con los tres casos, en [`docs/el-precio-de-verifacti.md`](../el-precio-de-verifacti.md).

## Los planes

Tres planes, con una diferencia clara: **el primero trae los datos de tu TPV, el segundo es Estook con su propio TPV, y el tercero cobra además con tarjeta sin datáfono.** **Todos los precios son sin IVA: el IVA va aparte**, son **por local**, y **desde tres locales cada uno paga un 5 % menos**, en cualquier plan (los del 2-dic-2026: [0160](../decisiones/0160-estook-pay-1-los-precios-y-tapaya.md)). Aparatos y empleados ilimitados, sin permanencia y con la facturación fiscal dentro. **Estook no cobra comisión por los cobros: gana solo con la cuota.**

### ESTOOK ESENCIAL · 39 € + IVA por local y mes · próximamente

Para el bar que sigue con su TPV y quiere llevar el restaurante con Estook. **Se enseña, pero todavía no se contrata**: llega con los conectores, y el primero es Ágora (Richi, 2-dic-2026).

Las siete apps completas · carta digital con QR · documentos sin límite · auditorías con autoevaluación · acceso para la gestoría · **Fogón Esencial**: 100 créditos al mes, con el modelo económico.

Las ventas y el catálogo de **su TPV** entran **conectadas**: quien cobra con otro TPV solo trae sus datos, y no se le pide Pro ([0120](../decisiones/0120-estook-tpv-es-de-pro.md); Richi, 28-oct).

_Lo que cuesta y lo que deja, en [`coste-por-local.md`](../coste-por-local.md)._

### ESTOOK PRO · 69 € + IVA por local y mes

Estook y Estook TPV, cobrando con **tu propio datáfono**. Todo lo de Esencial, y además:

- **Cobro con Estook**, que es **Estook TPV**, de Pro y de Pay ([0120](../decisiones/0120-estook-tpv-es-de-pro.md)): sala, cocina, caja y tickets y facturas cumpliendo VeriFactu. _Las cuentas salen con el precio del proveedor delante: el margen aguanta entre el 89 % y el 51 % según cuántos tickets haga el local ([`el-precio-de-verifacti.md`](../el-precio-de-verifacti.md))._
- **Canales de reparto conectados**, con su comisión descontada.
- **Fogón Pro**: 500 créditos al mes. Lee los papeles, propone el cuadrante y mira tu zona.
- Análisis de equilibrio de carta y comparación con tu zona.
- Reseñas: lo que dicen de ti en internet, cada semana, y qué mejorar _(por construir; hasta entonces, la respuesta propuesta que hay hoy)_.
- Auditorías completas con plantillas propias.
- Puesta en marcha remota incluida. El soporte es el mismo en todos los planes ([0223](../decisiones/0223-stripe-cobra-al-momento.md)): 672 29 62 26 e info@estook.com, de 9:00 a 22:00, de lunes a domingo.

_Lo que cuesta y lo que deja, con TPV y sin él, en [`coste-por-local.md`](../coste-por-local.md)._

### ESTOOK PAY · 79 € + IVA por local y mes · próximamente

Todo lo de Pro, y **se cobra con tarjeta sin datáfono**: en el móvil Android del camarero o en un TPV Android con NFC e impresora, con **Tapaya** ([0160](../decisiones/0160-estook-pay-1-los-precios-y-tapaya.md)). La caja de Windows también cobra, mandando el cobro al aparato vinculado.

- **La comisión la paga el bar a Tapaya**, que se la factura directamente: desde 0,90 % + 0,10 € por cobro con una tarjeta de particular europea, más con las de empresa o de fuera de Europa ([0160](../decisiones/0160-estook-pay-1-los-precios-y-tapaya.md), sección 3). Estook ni cobra ni paga nada por los cobros. **Richi está negociando con Tapaya una tarifa más baja** (2-dic).
- **Pay cuesta 79 € desde el primer día.** Mientras Tapaya verifica la cuenta (suele ser cuestión de minutos, casi siempre menos de 48 horas), todo funciona menos el cobro con tarjeta, que se enciende solo al aprobarse. Si Tapaya la rechaza, el local elige pasar a Pro, que le devuelvan parte de lo pagado o cancelar.
- **Se contrata cuando el cobro con Tapaya esté hecho** (Estook Pay · 2).
- **Se cuenta como lo que es**: Pro con los pagos con tarjeta integrados, y se cobra con el teléfono, con Tap to Pay. No se repite lo que ya lleva Pro. **En las tarjetas de los planes se dice qué se ofrece, no cómo funciona por dentro** ([0252](../decisiones/0252-el-alta-sin-codigo-y-la-tarjeta-de-pay.md)).
- **Pedir y cobrar en la mesa desde el móvil del cliente**: pendiente de valorar.

**Varios locales.** Desde tres, un 5 % menos cada uno: cuatro locales en Pro, 4 × 65,55 € = 262,20 € + IVA al mes. Lo de un grupo —la vista de cadena, el catálogo maestro, las áreas y los informes de grupo— va con tener varios locales, no con un plan (Cadena dejó de serlo el 2-dic-2026). **A partir de 11 locales** no hay precio en la web: formulario corto y presupuesto, porque a ese tamaño entran integración con su ERP, informes propios, formación y responsable asignado.

**PAUSA · 9 € + IVA por local y mes.** Para chiringuitos que cierran en invierno o locales en reforma. Solo lectura, datos conservados y exportables. **Empieza al acabar lo ya pagado, dura como mucho seis meses y se puede una vez cada doce.** Se vuelve cuando se quiera, sin penalización, pagando ese día solo la diferencia por lo que queda del mes; a los seis meses vuelve sola al plan de antes, con un correo siete días antes.

**Anual:** un mes gratis pagando por adelantado (once meses). Esencial 429 € · Pro 759 € · Pay 869 € por local, más IVA.

**Gestión, el plan de entrada** ([0224](../decisiones/0224-lo-que-decidio-richi-del-informe-final.md), [0227](../decisiones/0227-sin-saldo-la-contrasena-y-el-si-a-las-maquetas.md) y [0232](../decisiones/0232-gestion-por-fuera-y-encendido.md), decidido por Richi): 14,99 € + IVA por local y mes, o 164,89 € + IVA al año. Lleva el restaurante con fotos, sin límite de personas, y las ventas son el total de cada día. No lleva Estook TPV ni tiene Pausa.

**Cómo se cuentan los planes** ([0235](../decisiones/0235-elegir-plan-rehecha.md), Richi, 27-dic): los textos viven en `packages/dominio/src/registro.ts`, y la app y la web dicen lo mismo. Estook no cobra a los clientes de nadie: en Pro, la tarjeta va por el datáfono que el local tenga contratado fuera, y Estook lo registra. Junto a los planes no se habla de comisiones: las de terceros van en las condiciones. **El APPCC va en todos**, y los cuatro lo dicen ([0239](../decisiones/0239-el-appcc-para-sanidad.md), 8).

**Subir y bajar, sin saldo a favor ni reembolsos** ([0229](../decisiones/0229-subir-hoy-y-bajar-al-acabar-lo-pagado.md)). **Subir** —un plan mayor, un local más, de mes a año, volver de la Pausa— entra al momento y ese día se cobra la diferencia, también pagando al mes. **Bajar**, darse de baja y la Pausa entran al acabar lo ya pagado, y hasta ese día se pueden quitar. La pantalla dice antes de confirmar cuánto se cobra hoy, qué día entra y cuánto se paga después. Un cobro repetido o equivocado sí se devuelve.

## Los créditos de Fogón

La IA es el único coste que crece con el uso, así que se mide y se enseña. **Lo que no cuesta, no consume.**

**Lo que no gasta un solo crédito:** los avisos automáticos del Panel, las alertas de bajo mínimo y caducidad, los semáforos, los cálculos de coste y margen, la desviación y los informes. **Dieciocho de cada veintidós avisos son gratis, y son los que enganchan.**

| Acción                               | Créditos |
| ------------------------------------ | -------- |
| Preguntar algo a Fogón               | 1        |
| Respuesta propuesta a una reseña     | 1        |
| Rellenar un escandallo o los pasos   | 2        |
| Traducir una ficha técnica           | 2        |
| Leer un albarán por foto             | 3        |
| Leer la carta por foto, cada página  | 3        |
| Analizar tu zona (busca en internet) | 8        |
| Análisis del cierre del día          | 5        |
| Propuesta de menú del día            | 5        |
| Propuesta de precios o de cuadrante  | 5        |
| Resumen semanal del negocio          | 8        |
| Importar un listado                  | 10       |

**Leer la carta en PDF con texto no gasta nada**: la lee Estook, sin IA (0102). Solo una foto o un PDF escaneado pasa por Fogón, página a página.

**Analizar tu zona, una vez cada diez días**: los precios de la calle no cambian de un día para otro.

**Y un techo en euros que no se ve**: Fogón nunca gasta más de **1,65 € por local y mes** (y una décima parte al día). Es lo que paga Estook, y el servidor lo mira antes de cada llamada ([0135](../decisiones/0135-r4-precios-ia-y-papeles.md)).

**Cuando se acaban.** Al 80 % se avisa. Al llegar al tope, **todo lo que no cuesta sigue funcionando igual**. Solo se pausa lo que llama al modelo.

**Ampliar créditos**, sin cambiar de plan: 500 por 9 € · 1.500 por 22 € · 5.000 por 59 €. Los del plan se renuevan cada mes y no se acumulan; los comprados duran doce meses.

---

# 33 · Dónde estamos frente al mercado

_Investigado en septiembre de 2026._

## Hay dos categorías, y no somos la que parece

**Los TPV cobran, y desde la versión 1.2 Estook también puede.** Para quien sigue con su TPV, el TPV es nuestro conector; para quien quiere un solo sistema, somos su TPV.

| Producto   | Precio al mes                       |
| ---------- | ----------------------------------- |
| Glop       | desde 20 € (o pago único 130-290 €) |
| Ágora      | 32-40 € + módulos                   |
| Camarero10 | desde 39,90 €                       |
| Last.app   | 45-160 €                            |
| Revo XEF   | 50-70 €                             |
| Square     | gratis + 1,15 % por transacción     |

**La gestión de cocina y back-office es lo nuestro.**

| Producto            | Precio                             | Qué es                                                     |
| ------------------- | ---------------------------------- | ---------------------------------------------------------- |
| Yurest · Cuiner     | desde 40 €                         | TPV o personal, alcance corto                              |
| **Estook Gestión**  | **14,99 € + IVA**                  | El restaurante con fotos, sin TPV y sin conectar ventas    |
| **Estook Esencial** | **39 € + IVA**                     | Gestión completa con IA                                    |
| ia.rest             | 59 €/local                         | TPV con IA                                                 |
| Gstock ONE          | ~82 € · **no publica precio**      | El comparable directo, sin carta, calendario ni auditorías |
| **Estook Pro**      | **69 € + IVA**                     | Todo automatizado con IA potente, y con Estook TPV dentro  |
| **Estook Pay**      | **79 € + IVA**                     | Lo de Pro, y cobra con tarjeta sin datáfono (Tapaya)       |
| Gstock Premium      | ~124 € · **no publica precio**     | Informes y analítica de proveedores                        |
| Apicbase            | ~160-249 € · **no publica precio** | Internacional, para grupos y cocinas centrales             |
| MarketMan           | ~220 € / local                     | Internacional                                              |
| Mapal · Easilys     | a medida                           | Colectividades y compra centralizada                       |

## Los cinco hallazgos que deciden cosas

**1 · Los dos competidores directos esconden el precio.** Gstock manda a «solicitar tarifas»; Apicbase tampoco publica. Para un bar de veinte mesas, pedir presupuesto es una barrera. **Nosotros publicamos el precio, y eso cuesta cero construirlo.**

**2 · Somos bastante más baratos que el comparable internacional**, con un margen del 90 %: Esencial, entre tres y cinco veces; Pro, a 69 €, menos de la mitad, y con el TPV dentro. Hay que **decir el del comparable**, porque nos favorece. **Desde el 2-dic-2026 Pro (69 €) queda por debajo de Gstock ONE (~82 €)** y con el TPV dentro, y Pay (79 €) también, cobrando con tarjeta sin datáfono.

**3 · Last.app se integra con Apicbase y con Gstock.** Un TPV moderno quiere un back-office conectado, no construirlo. De ahí salen dos decisiones: **la API pública subía de prioridad** —se quitó del plan el 11-nov-2026 ([0146](../decisiones/0146-la-reorganizacion-del-11-nov.md))—, y en la web dejamos de hablar de los TPV como rivales. Con el TPV propio competimos con ellos en una parte del mercado: se dice con respeto y sin atacar a nadie.

**4 · La IA de la competencia se queda en previsión de demanda.** Apicbase predice qué pedir. Es útil, y es todo. **Nadie explica por qué ha caído un margen, ni cruza las quejas de las reseñas con el cuadrante, ni encadena una subida de precio hasta la alerta.** Ahí está Fogón, y ahí está el producto.

**5 · El moat de Last.app son 250 integraciones.** En su categoría gana quien se conecta con todo. Asumimos que en la nuestra pasa igual: **las integraciones son producto, no un apaño.**

> La posición no cambia y la investigación la confirma: **no somos los más baratos, somos los que hacen más**, y encima somos los únicos que dicen lo que cuestan.

## Cuando un pago falla

```
dias 1-7  se sigue trabajando, con un aviso arriba que dice los dias que quedan
          y que no se pierde nada, y un correo cada dia
dia 8     SOLO LECTURA. Se puede mirar, exportar y sacar documentos
dia 60    cuenta archivada
```

Así lo decidió Richi con E2 ([0048](../decisiones/0048-el-pago-con-stripe.md)). **Nada se borra mientras dure su plazo**, y pagar lo devuelve todo tal cual.

## Punto de equilibrio

_Con 600 € fijos al mes, y contando el ingreso **sin IVA**. La tabla, en [`coste-por-local.md`](../coste-por-local.md)._

**Con quince locales de pago, el proyecto cubre gastos, por poco. Con cincuenta, es un sueldo. Con doscientos, es una empresa.**

## Los frenos

Topes técnicos en el código: Google Places 0,10 €/día con corte duro · correos 30/día · almacenamiento 2 GB · 12 consultas al modelo por persona cada 10 minutos.

**La regla de degradación:** primero se aplaza lo automático, después se abarata el modelo, después se recorta el contexto, y lo último que se toca es lo que el usuario ha pedido activamente. **Nada crítico depende del presupuesto:** generar un PDF, fichar, registrar el APPCC o recibir un pedido funcionan siempre.

---

# 34 · Riesgos

| Riesgo                                                      | Cómo se cubre                                                                                                                                                                                                                                                                         |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Un TPV cambia su formato y rompe el conector                | Link guarda el fichero original, avisa y deja el camino manual                                                                                                                                                                                                                        |
| Un fabricante de TPV no quiere que nos conectemos           | Por eso Link lee carpetas y no bases de datos. Y por eso hay tres vías                                                                                                                                                                                                                |
| El cliente no consigue las credenciales de su TPV           | Se las pedimos nosotros por él en la puesta en marcha                                                                                                                                                                                                                                 |
| Una plataforma de reparto cambia su API o revoca el acceso  | Cada canal es un adaptador aparte. Si cae, el resto sigue                                                                                                                                                                                                                             |
| Un cliente ve datos de otro                                 | Aislamiento en tres capas y prueba automática permanente                                                                                                                                                                                                                              |
| Fogón dice una cifra inventada                              | Los números los calcula la base. Pruebas de regresión sobre respuestas                                                                                                                                                                                                                |
| El proveedor de IA sube precios o cierra                    | La IA vive detrás de una interfaz propia: cambiar de modelo es cambiar un adaptador                                                                                                                                                                                                   |
| Google cambia condiciones de Places                         | Reseñas y Competencia están aisladas. Si caen, el resto va igual                                                                                                                                                                                                                      |
| Se pierde la base de datos                                  | La copia semanal, cifrada, fuera de Supabase y **restaurada para comprobarla**, encendida desde el 27-nov ([`copias-de-seguridad.md`](../copias-de-seguridad.md)). Antes del primer cliente de pago, además, la diaria de Supabase Pro. Con el TPV, la recuperación a un punto exacto |
| El proyecto se vuelve inmantenible                          | Arquitectura escrita antes de programar y pruebas obligatorias por módulo                                                                                                                                                                                                             |
| Un TPV deja de querer integrarse porque ahora competimos    | Integración solo por API oficial o por fichero. Link lee carpetas                                                                                                                                                                                                                     |
| Un ticket o una factura salen mal ante Hacienda             | Facturación aislada, proveedor especializado, entorno de pruebas y revisión del asesor antes de producción                                                                                                                                                                            |
| Se cae internet en el local                                 | La caja para Windows mantiene la sala, la cocina y la impresión. Justificante provisional y el ticket al volver. Router 4G recomendado en el alta                                                                                                                                     |
| Un TPV caído en pleno servicio                              | Soporte en horario de servicio antes de vender el primer TPV, y el latido de cada terminal a la vista de soporte                                                                                                                                                                      |
| Una respuesta perdida deja un ticket a medias ante Hacienda | El documento se prepara y se numera antes, y se manda con una clave que impide registrarlo dos veces (Anexo 4.9)                                                                                                                                                                      |
| El repositorio es público y enseña el plan de negocio       | Pasa a privado en la mudanza a Cloudflare; los datos personales ya no se escriben en los documentos                                                                                                                                                                                   |
| El proveedor de VeriFactu cae o cierra                      | Vive detrás de una interfaz propia. Sus caídas de Hacienda las cubre su cola                                                                                                                                                                                                          |

---

# 35 · Lo que Estook no hace

No toca el dinero: no es pasarela de pago ni guarda datos de tarjeta. **Las reservas, sí, desde el 24-nov-2026** ([0153](../decisiones/0153-la-ampliacion.md), M32): sobre el mismo plano de mesas de Estook TPV, apagadas de fábrica. **No obliga a cambiar de TPV**: se conecta al tuyo o te da el suyo. No hace nóminas ni contratos: los guarda y los lee para rellenar la ficha (M13). No lleva la contabilidad. No guarda datos personales de clientes finales, salvo los que exige una factura que el cliente pide **y los de quien reserva, que son de ese local y de nadie más** (M32). No contesta reseñas: las lee y te dice qué mejorar. Y Fogón no ejecuta nada crítico por su cuenta, **y nunca emite, anula ni corrige un ticket o una factura**.

Y no promete adivinar el futuro. **Enseña lo que pasa, con la fuente al lado, y propone lo que haría un buen jefe de cocina con esos datos delante.**
