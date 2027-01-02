# La línea del cliente · desde que llega hasta que vende

> **Propuesta, del 1 de enero de 2027** ([0274](decisiones/0274-las-condiciones-y-el-camino-nuevo.md)). Es lo que pidió Richi: «una línea de tiempo desde que el cliente se registra», cómoda, amena, profesional y acompañada, sin pedir un dato dos veces y con **una apertura** para que nadie descubra algo con el cliente delante.
>
> **Aquí está el orden y qué se pide en cada momento.** Cómo se ve cada pantalla se aprueba con su maqueta antes de programarla (la fila 5 del [camino](MAPA-de-modulos.md)). **Todavía no está construido**: la columna «Hoy» dice qué existe.

## 1 · Entera, de un vistazo

```
 ANTES DE ENTRAR          TU LOCAL, LISTO                 ABRIR EL LOCAL       EL PRIMER DÍA
 ─────────────────        ──────────────────────────      ─────────────────    ───────────────────
 1 Código de vendedor     6  Tu PIN                       15 Las pruebas       17 El TPV, en corto
 2 Tu restaurante         7  Tu local                        de apertura       18 Consejos, cuando
 3 Tú, y aceptar          8  Tu empresa                   16 «Ya puedes           tocan
 4 Tu plan                9  Tu facturación                  vender»           19 Ayuda en el momento
 5 El pago                10 Cómo cobras
                          11 Tu carta
                          12 Tu equipo
                          13 Tu caja y tus aparatos
                          14 Por dónde vendes
```

- **Una pregunta por pantalla**, con lo que ya se sabe puesto. Cada una dice **para qué sirve el dato** en una frase.
- **Arriba, siempre**: por dónde va, y «Te ayudamos: 672 29 62 26».
- **Se guarda a cada paso.** Se puede cerrar y seguir en otro aparato, justo donde estaba.
- **Cada plan ve solo lo suyo** (apartado 4).

## 2 · Paso a paso

### Antes de entrar

| N.º | La pantalla                  | Qué se pide y para qué                                                                                                                                                                                                             | Hoy                                                                                                             |
| --- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 1   | **¿Vienes de un vendedor?**  | Su código, o «Continuar sin código». Sola, en grande. Si llegó por el QR de un vendedor, ya sale puesto                                                                                                                            | **Hecho**                                                                                                       |
| 2   | **¿Cuál es tu restaurante?** | Escribe el nombre, sale de Google y lo toca. Trae el nombre, la dirección, el teléfono, el horario y el punto en el mapa. «No sale» o «Aún no he abierto» lleva a escribirlo a mano                                                | Está **después** de pagar. Hoy, aquí, se escribe solo el nombre                                                 |
| 3   | **¿Quién eres?**             | Nombre, correo y contraseña, o Google. Y la casilla de las condiciones y el contrato de datos, cada uno con su enlace. Llega un código al correo                                                                                   | **Hecho**, con el contrato desde la 0274                                                                        |
| 4   | **Elige tu plan**            | El plan y los locales. **Con Pay se dice ya** que, para cobrar con tarjeta, habrá que darse de alta con el NIF, el IBAN y el DNI (0276). Con varios, cada uno con el suyo cuando esté la fila 4 del camino                         | **Hecho**, con un plan para todos                                                                               |
| 5   | **El pago**                  | NIF, nombre fiscal y domicilio, para la factura de Estook; y la tarjeta, en Stripe. **Si en ese domicilio todavía no se pueden hacer tickets, se dice antes de pagar** (hecho, 0276). **Esos tres datos ya no se vuelven a pedir** | Hecho, pero **se escriben otra vez** en la facturación. El cobro con tarjeta ya los coge de ella, si está hecha |

### Tu local, listo

Empieza con una bienvenida: qué se va a hacer, cuántos pasos son y qué conviene tener a mano (el NIF, el número de cuenta, la carta y la impresora).

| N.º | La pantalla                | Qué se pide y para qué                                                                                                                   | Si falta                                                                                                                                       | Hoy                                                                         |
| --- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 6   | **Tu PIN**                 | Cuatro cifras, para entrar en el TPV y fichar. A quien entró con Google también, con «Apúntalo»                                          | No se puede saltar: sin él no entra en la caja                                                                                                 | En Ajustes                                                                  |
| 7   | **Tu local**               | Comprobar lo que trajo Google: dirección, teléfono, horario y tipo. Y el logo y el color, con «Todavía no tengo logo»                    | La dirección y el teléfono, sí o sí: salen en el ticket                                                                                        | En el alta, saltable                                                        |
| 8   | **Tu empresa**             | Autónomo o sociedad, y comprobar el NIF, el nombre fiscal y el domicilio **que ya puso al pagar**                                        | No se vende sin ella                                                                                                                           | En Ajustes, escribiéndolo otra vez                                          |
| 9   | **Tu facturación**         | Dónde tributa, las series, y la autorización ante Hacienda: qué es, quién la firma y cuánto tarda. VERI\*FACTU, explicado en tres frases | No se abre la caja sin ella. La firma que tarda queda **«en marcha»**                                                                          | Los cinco pasos, en Ajustes                                                 |
| 10  | **Cómo cobras**            | Efectivo y tu datáfono; o, en Pay, el alta con el IBAN, el DNI y los papeles. Lo de la empresa ya va puesto                              | Se abre igual en efectivo y con tu datáfono. El alta queda «en marcha», y **sin ella no se cobra con tarjeta desde Estook**: se dice ahí mismo | En Ajustes                                                                  |
| 11  | **Tu carta**               | Foto o PDF de la carta y Fogón la lee; o tu primer plato, a mano. El IVA lo propone Estook y los alérgenos los confirma alguien          | Sin un plato no hay nada que vender. Sin sus alérgenos, ese plato no se vende por internet                                                     | En Carta                                                                    |
| 12  | **Tu equipo**              | A quién invitas y de qué. Y **el papel que informa al equipo**, hecho, antes de que nadie fiche                                          | «Trabajo solo» vale                                                                                                                            | En el alta y en Equipo. El papel está escrito y **no sale en ningún sitio** |
| 13  | **Tu caja y tus aparatos** | Descargar Estook TPV para Windows (y para Android, cuando exista), vincularlo con su código, buscar la impresora y sacar un papel        | Se puede abrir sin impresora, diciéndolo                                                                                                       | En Ajustes y en el TPV                                                      |
| 14  | **Por dónde vendes**       | La carta online, los pedidos online, Uber Eats y Glovo                                                                                   | «Ahora no» vale                                                                                                                                | En Ajustes y en Carta online                                                |

### Abrir el local

Lo que pidió Richi: **que se prepare todo antes**, no con alguien esperando.

| N.º | La pantalla                 | Qué pasa                                                                                                                                                                                                                         | Hoy                                                      |
| --- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 15  | **Las pruebas de apertura** | Cinco toques, con la caja delante: una comanda que sale en la cocina, un ticket que sale por la impresora, el cajón que se abre, un cobro de prueba, y cortar internet un minuto y ver que sigue. Cada uno se pone en verde solo | El ticket de prueba existe. Lo demás, suelto o no existe |
| 16  | **Ya puedes vender**        | El resumen: qué está listo, qué está en marcha (y quién lo tiene) y qué queda para otro día. Y un botón, «Abrir el local»                                                                                                        | No existe                                                |

**Practicar sin miedo.** Hasta que se pulsa «Abrir el local», lo que se prueba en la caja no debería contar en las ventas ni en el almacén. Toast lo hace así, con un modo de prueba que se apaga el día de apertura. **Hay que estudiar cómo**, porque un ticket emitido no se borra: se trae con la maqueta de la fila 5.

### El primer día

| N.º | Qué                            | Cómo                                                                                                                                                                                                               |
| --- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 17  | **Estook TPV, en corto**       | Ya sabe lo que se hizo en la app: no repite nada. Al entrar por primera vez, tres señales en la pantalla de verdad: la sala, mandar a cocina y cobrar. Se quitan solas al usarlas. «Ya lo conozco» las quita todas |
| 18  | **Los consejos, cuando tocan** | El primer cierre de caja, el primer pedido online, el primer inventario: una frase en su sitio, una vez                                                                                                            |
| 19  | **Ayuda en el momento**        | «¿Algo no va?», a un toque y **también sin internet**: no imprime, no hay internet, no cobra, no entra un pedido. Qué hacer, en tres pasos, y el teléfono                                                          |
| —   | **El paseo por Estook**        | Qué es cada sección. **Se puede saltar**, y volver a ver desde Ajustes. Hoy son cuatro pasos                                                                                                                       |

**Por qué el paseo no es obligatorio.** Apple pide que un tutorial sea corto y opcional, y que se enseñe haciendo ([guía](https://developer.apple.com/design/human-interface-guidelines/onboarding.md)); Nielsen Norman Group recomienda la ayuda en el momento en vez de un tutorial al empezar ([artículo](https://www.nngroup.com/articles/mobile-tutorials/)). Lo que sí es obligatorio es dejar el local listo, que es lo que se rompe si falta.

## 3 · Lo que no se puede saltar, sin encerrar a nadie

**Obligatorio es lo que depende de él; lo que depende de otros, «en marcha».** Son los estados que ya usa la Puesta en marcha de Ajustes ([0272](decisiones/0272-los-ajustes-nuevos.md)).

| Estado        | Qué quiere decir                                                       | Ejemplo                                                    |
| ------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------- |
| **Listo**     | Puesto y comprobado                                                    | El NIF, que Hacienda reconoce                              |
| **En marcha** | Lo suyo está hecho; lo tiene otro. Estook avisa cuando acaba           | La firma de la autorización; el alta del cobro con tarjeta |
| **Te falta**  | Lo tiene que poner él. Dice qué no funcionará sin ello                 | «Sin la facturación no se abre la caja»                    |
| **Ahora no**  | Ha dicho que no le hace falta. No se vuelve a pedir, y está en Ajustes | Uber Eats                                                  |

- **Puede mirar Estook entero en cualquier momento.** Lo que se cierra es vender, no entrar.
- **La tarjeta «Puesta en marcha»** sigue en el Panel y en Ajustes hasta que todo está en verde.
- **Una sola pieza en dos sitios**: cada pantalla del alta es la misma hoja que hay en Ajustes. Si una cambia, cambian las dos.

## 4 · Cada plan, lo suyo

| Paso                  | Gestión                                 | Esencial                                                   | Pro                    | Pay                               |
| --------------------- | --------------------------------------- | ---------------------------------------------------------- | ---------------------- | --------------------------------- |
| Del 1 al 7            | Sí; el PIN, para fichar                 | Sí                                                         | Sí                     | Sí                                |
| 8 · Tu empresa        | Solo si quiere factura con NIF          | Al pagar                                                   | Sí                     | Sí                                |
| 9 · Tu facturación    | No                                      | No                                                         | Sí                     | Sí                                |
| 10 · Cómo cobras      | No                                      | **Tu TPV de siempre** (abajo)                              | Efectivo y su datáfono | Más el alta del cobro con tarjeta |
| 11 · Tu carta         | Su primer producto y lo que vendió ayer | La que trae su TPV, o por foto; y lo que cuesta cada plato | Sí                     | Sí                                |
| 12 · Tu equipo        | Sí                                      | Sí                                                         | Sí                     | Sí                                |
| 13 · Caja y aparatos  | No                                      | No                                                         | Sí                     | Sí, y el móvil o el TPV que cobra |
| 14 · Por dónde vendes | No                                      | La carta online                                            | Sí                     | Sí, con el pago online            |
| 15 y 16 · Abrir       | «Todo listo», sin pruebas               | Una: que las ventas de un día entran bien                  | Las cinco pruebas      | Las cinco, y una con tarjeta      |

Qué lleva cada plan se comprueba contra el código al hacer la maqueta: esta tabla es el reparto, no la lista.

### Con Esencial: «Tu TPV de siempre»

Lo pidió Richi el 2-ene ([0276](decisiones/0276-lo-que-contesto-richi-el-2-ene.md), 7): quien tiene Esencial cobra con otro TPV, así que **conectarlo es un paso de su alta, al principio**, aunque hoy no haya ninguno conectado.

1. **¿Qué TPV usas?** La lista, con sus logos, y «No está en la lista». Junto a cada uno, si ya conecta o si es «próximamente». **Nunca se enseña como conectado uno que no lo está.**
2. **Si conecta**, su guía: qué pulsar en su TPV, con fotos, y el correo ya escrito para pedir el permiso. Mientras contestan, queda «en marcha».
3. **Si todavía no conecta**, se apunta cuál es para avisarle, y elige cómo entran sus ventas mientras tanto: **la foto del ticket de cierre, el fichero de ventas de su TPV, o a mano**. Las tres existen ya.
4. **Trae lo que ya tienes.** Del TPV vienen los platos, sus precios, sus secciones y las ventas. Si no conecta, la carta se lee de una foto o de un PDF.
5. **Lo que no viene del TPV, dicho ahí mismo**: los ingredientes, lo que cuesta cada plato y los alérgenos. Eso se pone en Estook, y se le lleva a ello.

**Un ejemplo.** Un bar con otro TPV contrata Esencial. Lo elige en la lista, aparecen sus 84 platos con su precio, y Estook le pide empezar por lo que llevan los cinco que más vende.

**Quien llega a Pro o a Pay desde otro TPV** también trae su carta, de la misma manera, y no conecta nada: cobra con Estook TPV. **Cómo se construye la conexión**, en el Plan, M18. Hasta que haya un TPV que conecte, Esencial está en «próximamente» y no se contrata.

## 5 · Los que no empiezan de cero

| Quién                    | Qué ve                                                                                                                  |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| **Un empleado invitado** | Su nombre, su PIN, el papel de sus datos y cómo se ficha. Nada de la empresa                                            |
| **Un segundo local**     | Solo del 7 al 16. Si es la misma empresa, el paso 8 ya está; puede copiar la carta y la configuración del otro          |
| **Quien cambia de plan** | Solo los pasos nuevos. De Gestión a Pro: facturación, carta, caja y abrir                                               |
| **Las cuentas de ahora** | No se les cierra nada de lo que ya usan. Les sale lo que falte en la Puesta en marcha, y aceptar las condiciones nuevas |

## 6 · Cada dato, una sola vez

Hoy el NIF se escribe al pagar y otra vez en la facturación, y en el cobro con tarjeta si la facturación no está hecha. La regla: **se escribe una vez, en la ficha de la empresa, y los demás lo cogen de ahí** (la fila 2 del [camino](MAPA-de-modulos.md)).

| Dato                           | Se pone en                     | Lo usan                                                                                                          |
| ------------------------------ | ------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| NIF, nombre fiscal, domicilio  | El pago (paso 5)               | La factura de Estook, los tickets, el cobro con tarjeta, «Quién vende» de la tienda online y el papel del equipo |
| Dirección, teléfono, horario   | Google (paso 2)                | El ticket, la carta, las reservas, los pedidos y dónde se ficha                                                  |
| Nombre y correo de quien manda | La cuenta (paso 3)             | El acceso, los avisos y el alta del cobro                                                                        |
| Cuenta bancaria, DNI, papeles  | El cobro con tarjeta (paso 10) | Solo la empresa que cobra. **Estook no los guarda**                                                              |
| Alérgenos                      | El plato (paso 11)             | La carta, el TPV, la cocina y la tienda online                                                                   |
| Logo y color                   | Tu local (paso 7)              | La carta, los documentos, el ticket y la web de reservas                                                         |

## 7 · Cómo lo hacen otros, y qué se copia

| Quién                                                                                          | Cómo lo hace                                                                                                               | Qué se copia                                                 |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| [Toast](https://support.toasttab.com/en/article/Self-Service-Guide)                            | Una lista de tareas según lo contratado, un modo de prueba y una comprobación antes de abrir. Avisa de no abrir sin acabar | La lista por plan, las pruebas de apertura y practicar antes |
| [Square](https://squareup.com/help/gb/en/article/6407-get-started-with-square-for-restaurants) | La cuenta y el banco, la carta y luego el aparato, con un código                                                           | El orden, y vincular con un código, que ya está              |
| [Stripe](https://docs.stripe.com/connect/custom/onboarding)                                    | Pide lo justo para empezar y lo demás más adelante, con su fecha                                                           | «En marcha» y decir qué se para si no llega                  |
| [Apple](https://developer.apple.com/design/human-interface-guidelines/onboarding.md)           | Corto, enseñando mientras se usa, y el tutorial opcional                                                                   | Los consejos en su sitio y el paseo que se salta             |

**Lo que no se copia**: las cuatro a seis semanas con una persona de Toast. Un bar pequeño quiere abrir el fin de semana.

## 8 · Cómo se sabe que está bien

Se mide con una cuenta nueva de cada plan, antes de enseñárselo a nadie:

- Ningún dato se pide dos veces.
- Desde la bienvenida hasta «Abrir el local» no hay que salir a buscar nada a otra pantalla.
- Se cierra a mitad, se abre en el móvil y se sigue por donde iba.
- Al abrir, cobrar no enseña ningún error de configuración.
- Lo prueba alguien que no conoce Estook, sin ayuda, y se apunta dónde se para.
