# La auditoría a fondo · Parte 6 · El informe final

> **25 de diciembre de 2026.** La última de [la auditoría a fondo](la-auditoria-a-fondo.md): qué está listo, qué queda de las seis partes y si Estook se puede vender. **No es asesoramiento legal.** Producción, solo leída. Lo de las cuatro últimas entregas (la [#338](https://github.com/estook/EstookApp-V.2/pull/338) a la de este informe) cuenta como arreglado, pero **hasta que Richi las fusione y despliegue no está en la app**.

## En dos palabras

- **Hoy no se puede vender ninguna de las tres cosas.** No es por fallos del código: es por lo que hay alrededor.
- **La app de gestión es la que está más cerca**: le faltan un servidor de pago, el cobro de verdad, dos papeles legales, que quien se va se lleve sus datos y que Richi la pruebe.
- **El TPV sin facturación** solo vale como comandero, junto a la caja que ya tenga el local. Le falta un servicio entero con aparatos de verdad.
- **El TPV con facturación es lo que más tarda**: de las once condiciones del Anexo queda algo en diez.
- **Ochenta fallos encontrados y arreglados** en seis partes, uno de ellos crítico. Sin arreglar no queda ninguno crítico ni alto.

## 1 · Qué está listo y qué falta (6.1)

| Qué                                      | Cómo está        | Lo que falta                                                                                       |
| ---------------------------------------- | ---------------- | -------------------------------------------------------------------------------------------------- |
| **Almacén, compras y recuentos**         | Listo            | Que Richi lo pruebe con papeles de verdad                                                          |
| **Escandallos, carta y carta online**    | Listo            | Los diseños para imprimir (camino, 2 y 8)                                                          |
| **Calendario, equipo y nóminas**         | Listo            | Probarlo                                                                                           |
| **Panel, Servicio y Negocio**            | Funciona         | Está previsto rehacer Servicio y Negocio (camino, 3)                                               |
| **APPCC**                                | No existe        | Entero. Es lo siguiente del camino                                                                 |
| **Sala, cocina y comandero**             | Listo            | Un servicio con impresora, router y tablets de verdad                                              |
| **Cobrar y la caja**                     | Listo            | Lo mismo, con el cajón y la Epson                                                                  |
| **Tickets y facturas con VeriFactu**     | Listo en pruebas | Las condiciones del apartado 3. Solo se ha emitido contra la empresa de pruebas                    |
| **Sin internet, con la caja de Windows** | Listo            | Probarlo quitando la fibra                                                                         |
| **Uber Eats**                            | Listo            | Las ofertas y el permiso de producción, que esperan a Uber                                         |
| **Glovo**                                | A medias         | Su acceso. Lo vendido por Glovo **no baja del almacén** hasta «Glovo · 2»                          |
| **Cobrar con tarjeta en el aparato**     | No existe        | Estook Pay · 2 (camino, 4 y 5)                                                                     |
| **Contratar y pagar Estook**             | Listo en pruebas | Pasar `stripe:probar` y encender Stripe ([0222](../decisiones/0222-stripe-listo-para-encender.md)) |

## 2 · Los fallos de las seis partes (6.2)

### Arreglados

**P0** es crítico y **P3**, leve.

| Parte                      | P0    | P1     | P2     | P3     |
| -------------------------- | ----- | ------ | ------ | ------ |
| 1 · Velocidad y capacidad  | —     | 5      | 5      | 1      |
| 2 · Seguridad              | 1     | —      | 10     | 6      |
| 3 · El dinero              | —     | —      | 9      | 9      |
| 4 · Un servicio de verdad  | —     | 3      | 11     | 5      |
| 5 · Legal, caídas y código | —     | 3      | 3      | 7      |
| Después (0220 y 0222)      | —     | 1      | —      | 1      |
| **En total: 80**           | **1** | **12** | **38** | **29** |

En seguridad no se cuentan los cuatro que están arreglados solo en parte: van abajo.

### Los trece importantes, vueltos a mirar

Cada uno: el arreglo sigue en el código y su prueba, en verde el 25-dic, después de los cambios de estas cuatro entregas.

| Qué pasaba                                                                     | Gravedad | Lo que lo vigila                                                      |
| ------------------------------------------------------------------------------ | -------- | --------------------------------------------------------------------- |
| Una empresa podía cambiar la contraseña de alguien que también trabaja en otra | P0       | `la-cuenta-es-de-la-persona`                                          |
| Cobrar hacía la lista de los cobros de todas las empresas                      | P1       | `que-un-ano-no-pese`                                                  |
| Lo vendido entre dos fechas, de 0,4 a 10 segundos con varios restaurantes      | P1       | `que-un-ano-no-pese`                                                  |
| Movimientos y el food cost leían el almacén de todos                           | P1       | `que-un-ano-no-pese`                                                  |
| Para enseñar hoy se leía el año entero                                         | P1       | Las cifras se compararon en la parte 1. **No tiene prueba de tiempo** |
| El permiso se preguntaba en cada fila                                          | P1       | `que-un-ano-no-pese`                                                  |
| Dos comanderos sin internet en la misma mesa: lo del segundo no subía          | P1       | `subir` y `sin-internet`                                              |
| La alergia de un pedido de Uber o Glovo se cortaba                             | P1       | `la-nota-del-reparto`                                                 |
| La impresora de cocina, apagada un rato: la comanda se perdía                  | P1       | `las-impresoras`                                                      |
| La copia no guardaba los permisos y no servía                                  | P1       | `la-copia-de-seguridad`, y cada copia se ensaya                       |
| Con la base caída, el TPV no pasaba a trabajar solo                            | P1       | `api` y `estook-no-responde`                                          |
| Un fichaje puesto por el encargado salía como hecho por el trabajador          | P1       | `la-app-instalable`                                                   |
| Quien pagó con una tarjeta de prueba se quedaba gratis al encender Stripe      | P1       | `el-pago-de-verdad`                                                   |

### Sin arreglar

**De seguridad quedan once: cuatro medios, ya arreglados en parte, y siete leves. Ninguno crítico ni alto.** Unos van con la mudanza, y otros los decide Richi. Su detalle no se escribe aquí. **Falta pasar el plugin Claude Security a las apps**: se han mirado con él el servidor y la base. No se pasa sin el sí de Richi, porque gasta mucho.

De lo demás, todos leves:

| Qué                                                                                                   | Qué se hace                                        |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Al cerrar la caja, la comparación con el datáfono no resta lo devuelto con tarjeta                    | Lo decide Richi                                    |
| La caja se vuelve a leer cada 30 segundos, y eso son peticiones que se pagan                          | Lo decide Richi                                    |
| En una tablet floja, el Almacén pinta todos los productos de golpe: 1,2 segundos                      | Lo decide Richi                                    |
| Quien lleva varios locales abre el Chat o Mi ficha sin elegir uno y lee «inténtalo en un momento»     | Lo decide Richi                                    |
| Lo vendido por Glovo no baja del almacén                                                              | Espera el acceso de Glovo                          |
| Una mesa pagada a partes, cambiada por factura y con algo devuelto: la lista de Cobros no lo resta    | Tickets, el cierre y el Panel sí. Al tocar Negocio |
| Si se pierde la respuesta de un envío **y además** se va internet, una comanda podría salir dos veces | Muy raro. Se mira con la caja de verdad            |
| Buscar en Movimientos algo que no existe tarda 1,6 segundos con un año de datos                       | Dejarlo                                            |

### Sin comprobar

- **Con aparatos**: impresora, cajón, lector, router, apagón, y la caja y una tablet encendidas tres días.
- **Stripe de verdad**: hecho el programa que lo prueba; falta la clave de prueba.
- **Verifacti de verdad al cobrar** en un local con prisa, y emitir en real.
- **Glovo**, y las ofertas de Uber.
- **Lo que contesta Fogón** con el modelo de verdad, también si alguien intenta engañarle.
- **Cada puesto contra cada orden**: se ha hecho con los ataques desde fuera y con lo delicado, no con todo.
- **Poner una copia en un Supabase nuevo.** Se ha hecho en una base aparte. La copia semanal con sus permisos corre sola por primera vez el lunes 28.
- **Más de 500 restaurantes a la vez**: está calculado, no medido.
- **Un ataque de una empresa especializada**: no hay dinero ahora (Richi, 23-dic).

## 3 · ¿Se puede vender? (6.3)

### La app de gestión: **todavía no; es la primera que podrá**

Lo que ya hay está para vender. Lo que falta:

| Orden | Qué                                                                                                               | Quién        | De más, al mes                                            |
| ----- | ----------------------------------------------------------------------------------------------------------------- | ------------ | --------------------------------------------------------- |
| 1     | Probar lo crítico de la lista del apartado 4                                                                      | Richi        | —                                                         |
| 2     | Pasar `stripe:probar`, y encender Stripe con sus pasos                                                            | IA y Richi   | Su comisión por cobro                                     |
| 3     | Decidir **qué se vende**: Esencial está en «próximamente», y hoy el único plan que se contrata es Pro, con el TPV | Richi        | —                                                         |
| 4     | El contrato de encargado de datos y las condiciones, revisados por un abogado, y aceptados en el alta             | Abogado e IA | Una vez; pedir presupuesto                                |
| 5     | La mudanza: Supabase de pago, Cloudflare y el repositorio en privado                                              | IA y Richi   | 22,50 € (Supabase) y **GitHub, hasta unos 100 €** (abajo) |
| 6     | «Tus datos»: que quien se va se lo lleve todo, y borrar solo lo que toca (Plan, M27). **No está hecho**           | IA           | —                                                         |
| 7     | El alta de autónomo, al entrar el primer cliente que pague                                                        | Richi        | La cuota de autónomo, que depende de cada uno             |
| 8     | El visto bueno del amigo (camino, 13)                                                                             | El amigo     | —                                                         |

El camino pone antes el APPCC, los menús, rehacer Servicio y Negocio, y varios locales. **Son para tener un producto mejor; ninguno impide vender por la ley ni por seguridad.** Es de Richi si vende antes.

### El TPV sin facturación: **solo como comandero, y todavía no**

Sala, cocina, barra y reservas pueden trabajar sin facturar: un comandero no factura (Anexo, 9). El local sigue cobrando y dando los tickets con su caja de siempre. **Cobrar con Estook y no dar ticket no es una opción**: quien vende tiene que dar factura o ticket, y un programa que los hace tiene que cumplir el reglamento, que a quien lo vende le obliga **desde el 29 de julio de 2025**.

Además de lo de la app de gestión:

| Orden | Qué                                                                                       | Quién | De más, al mes |
| ----- | ----------------------------------------------------------------------------------------- | ----- | -------------- |
| 1     | Un servicio entero con impresora, cocina, comanderos y sin internet (la 5, la 6 y la 105) | Richi | —              |
| 2     | Decidir cómo se atiende a un local en pleno servicio                                      | Richi | —              |
| 3     | Un modo «solo comandero», sin cobrar, si se quiere vender así. **Hoy no existe**          | IA    | —              |

**Recomendación: no venderlo suelto.** Es trabajo nuevo para un producto que dura lo que tarde en estar la facturación.

### El TPV con facturación: **no**

El motor está hecho y ha dado bien en pruebas de Hacienda. De las once condiciones del Anexo:

| N.º | Condición                                                 | Cómo está                                                       | Quién        | De más, al mes                   |
| --- | --------------------------------------------------------- | --------------------------------------------------------------- | ------------ | -------------------------------- |
| 1   | Todas las pruebas en verde                                | Las de la máquina, sí. Faltan las de aparatos                   | Richi        | —                                |
| 2   | Nada por verificar                                        | Quedan preguntas para el asesor                                 | Asesor e IA  | —                                |
| 3   | La declaración responsable, firmada y publicada en la app | La pantalla está; falta firmarla                                | Richi        | —                                |
| 4   | El asesor ha visto el planteamiento                       | **Hecha** (11-nov)                                              | —            | —                                |
| 5   | Verifacti: el NIF y la representación de cada restaurante | Verifacti ya se paga. Se hace con cada local                    | Richi        | 1,99 € por cada NIF más          |
| 6   | Cómo darse de baja sin perder los registros               | Las reglas, escritas (Anexo, 4.13). Falta el papel, paso a paso | IA           | —                                |
| 7   | Impresoras de verdad                                      | **Falta**                                                       | Richi        | —                                |
| 8   | Supabase de pago con vuelta a un punto exacto             | **Falta**                                                       | Richi e IA   | 22,50 € y 90 €                   |
| 9   | El contrato de encargado, aceptado                        | **Falta**                                                       | Abogado e IA | Una vez                          |
| 10  | Soporte en horario de servicio                            | **Falta** decidirlo                                             | Richi        | Según cómo se haga               |
| 11  | Cloudflare y el repositorio en privado                    | **Falta**                                                       | IA y Richi   | GitHub, hasta unos 100 € (abajo) |

### Lo que cuesta de más, al mes

Sin contar lo que ya se paga (Verifacti y el dominio). Precios leídos el 25-dic en la página de cada empresa; un dólar, 0,90 €.

| Qué                                                                                                                 | Al mes            | Cuándo                         |
| ------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------ |
| [Supabase Pro](https://supabase.com/pricing), con la copia de cada día                                              | 22,50 €           | Antes del primer cliente       |
| La vuelta a un punto exacto de Supabase                                                                             | 90 €              | Antes de facturar de verdad    |
| [GitHub](https://docs.github.com/en/billing/concepts/product-billing/github-actions), con el repositorio en privado | De 0 a unos 100 € | Al pasarlo a privado           |
| [Resend](https://resend.com/pricing), el correo                                                                     | 18 €              | Al pasar de 100 correos al día |
| [Sentry](https://sentry.io/pricing/), si entra alguien más                                                          | 23,40 €           | No hace falta el primer día    |

**Vender la gestión: 22,50 €. Con facturación: 112,50 €. Y en los dos, GitHub**, que es nuevo: los documentos decían cero, y medido no lo es. En el último mes se lanzaron 516 comprobaciones de unos 40 minutos: unos 20.600, y hay 2.000 gratis. Baja lanzando menos o usando un ordenador propio. Además, la versión gratuita **solo protege `main` en repositorios públicos**, según [su página de precios](https://github.com/pricing): se mira al preparar la mudanza.

Aparte, una sola vez, el abogado y el asesor: sin presupuesto pedido, no se da una cifra.

### En qué orden

1. **Fusionar y desplegar** las cuatro entregas de hoy.
2. **Las pruebas críticas** del apartado 4, en casa y en IKATZ.
3. **Stripe**, encendido y con un pago propio devuelto.
4. **El restaurante del amigo**, con su impresora y sin pagar. Es lo que más dudas quita.
5. **El abogado y el asesor**, con [la lista de preguntas](../legal/preguntas-al-asesor.md).
6. **La mudanza.** Con eso, **la gestión se puede vender**.
7. **La vuelta a un punto exacto, el soporte y la declaración firmada.** Con eso, **el TPV con facturación**.

Mientras tanto, la IA sigue con el camino: el APPCC.

## 4 · Lo que tiene que probar Richi

**Una sola lista, en orden**, en [las pruebas pendientes](../pruebas-pendientes.md), apartado 0. Los pasos no se repiten aquí.

## 5 · Lo que decide Richi

**Contestadas por Richi el 25-dic** los números 1 a 12 ([0224](../decisiones/0224-lo-que-decidio-richi-del-informe-final.md)): no se vuelven a preguntar. Quedan del 13 al 19.

**Una sola lista**, con lo de las partes 1 a 5. Mirado qué está ya contestado o hecho:

**Ya contestadas, no se vuelven a preguntar**: de la velocidad, la A (Supabase de pago antes del primer cliente) y la B (hecha, [0214](../decisiones/0214-el-ticket-nada-mas-cobrar.md)); de la parte 3, todas menos la 6 de abajo; las de la parte 4 ([0217](../decisiones/0217-lo-que-decidio-richi-de-la-parte-4.md)); y las de la parte 5 ([0220](../decisiones/0220-el-ticket-a-partes-el-aviso-y-las-licencias.md)).

| N.º | Qué pasa hoy                                                                                       | Un ejemplo                                                                               | Recomendación                                                                                  |
| --- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 1   | **Qué se vende primero.** Solo se contrata Pro, que lleva el TPV. Esencial está en «próximamente»  | Un bar quiere solo el almacén y los turnos: hoy no tiene qué contratar                   | **Empezar por la gestión**, con un plan sin TPV. Es lo que antes puede estar                   |
| 2   | **Cuándo se vende.** El camino pone antes el APPCC, los menús, Servicio y Negocio y varios locales | El amigo da su visto bueno en febrero, y quedan meses de camino                          | **El APPCC, sí, antes**: es de lo que más ayuda. Lo demás puede ir ya con clientes             |
| 3   | **El soporte en servicio**: no está decidido quién contesta ni a qué horas                         | Sábado, 21:30: la caja no imprime. ¿A quién llaman?                                      | Un teléfono con horario escrito, y pocos locales al principio                                  |
| 4   | **Una pantalla de seguridad**, con su maqueta hecha y sin construir                                | Se la enseña la IA en el chat                                                            | **Sí**                                                                                         |
| 5   | **Pasar Claude Security a las apps.** Se ha pasado al servidor y a la base                         | —                                                                                        | **Sí**, antes del primer cliente y por zonas. Gasta mucho: elegir un día sin otra cosa         |
| 6   | **El datáfono al cerrar la caja**: no se resta lo devuelto con tarjeta                             | Cobras 500 € y devuelves 20: el datáfono dice 480 y Estook, que faltan 20                | **Sí**, restarlo                                                                               |
| 7   | **La caja se lee cada 30 segundos** aunque nadie la toque (la C de la velocidad)                   | Unas 120 peticiones por hora y aparato que se acaban pagando                             | **Sí**, cada 2 minutos: ya hay avisos al momento                                               |
| 8   | **El Almacén en una tablet floja** pinta todo de golpe (la D)                                      | 1,2 segundos al abrirlo                                                                  | **Solo si un cliente tiene tablets así**                                                       |
| 9   | **Buscar en Movimientos algo que no existe** (la E)                                                | 1,6 segundos con un año de datos                                                         | **Dejarlo**                                                                                    |
| 10  | **Varios locales, en dos partes** ([0201](../decisiones/0201-el-camino-hasta-vender.md), 7)        | Quien tiene tres bares quiere ver los tres juntos; el catálogo de la marca puede esperar | **Sí**: primero la lista, el resumen y entrar en cada uno. Lo demás, cuando lo pida una cadena |
| 11  | **El Chat y Mi ficha sin elegir local**                                                            | La gestoría los abre y lee «inténtalo en un momento», y no se arregla esperando          | **Sí**: que diga «Elige un local»                                                              |
| 12  | **El NIF del cliente al pagar Estook** es opcional                                                 | Un bar paga sin ponerlo y luego su gestor le pide la factura con NIF                     | **Sí**, obligarlo: quien contrata es una empresa                                               |
| 13  | **NO VERI\*FACTU**: qué certificado sirve para firmar                                              | Dijiste «el gratuito»                                                                    | Que la IA lo mire en la fuente oficial. No corre prisa: lo recomendado es VERI\*FACTU          |
| 14  | **Si el camarero cobra por defecto**, y **cuántos tickets entran en el precio**                    | Un bar muy lleno cuesta 27 € al mes de Verifacti                                         | Que cobre; y sin tope hasta tener clientes y medir                                             |
| 15  | **Fogón**: qué modelo es «el grande» y si se venden créditos de más                                | —                                                                                        | Decidirlo en la mudanza, con el gasto medido                                                   |
| 16  | **Las páginas de la web que faltan** (una por área y el blog)                                      | Alguien busca «programa de escandallos» y Estook no sale                                 | Las páginas por área, antes de vender; el blog, después                                        |
| 17  | **GitHub, al pasar a privado**: las pruebas dejan de ser gratis                                    | Unos 100 € al mes al ritmo de diciembre                                                  | Pasarlas a un ordenador propio o lanzar menos. La IA trae los números antes de la mudanza      |
| 18  | **Tres detalles leves de seguridad**, en la carpeta privada                                        | No se cuentan aquí                                                                       | Que la IA los explique en el chat del día que se pase Claude Security                          |
| 19  | **Tres cosas pequeñas** del [camino](../MAPA-de-modulos.md), apartado 3                            | Agotar el pulpo desde el chat                                                            | Ninguna por ahora                                                                              |
