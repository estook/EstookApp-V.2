# La auditoría a fondo · Parte 4 · Un servicio de verdad

> **24 de diciembre de 2026.** La parte 4 de [la auditoría a fondo](la-auditoria-a-fondo.md). Un servicio entero, con mesas, cocina, barra, pases, para llevar, plataformas, impresoras, dos personas a la vez y sin internet. Todo contra la API de pruebas; producción, sin tocar.

## En dos palabras

- **Con una persona, internet y las impresoras encendidas, el servicio va bien.**
- **Lo que fallaba era lo que pasa un viernes**: dos camareros a la vez, la impresora de cocina apagada, un corte de internet y la alergia larga de un pedido. **Diecinueve fallos, arreglados** ([0216](../decisiones/0216-un-servicio-de-verdad.md)), tres de ellos altos. Con las **migraciones 0186 y 0187**, la API y la **caja 1.13.0**.
- **Todos los botones del TPV hacen algo**, y ninguna de sus pantallas se sale de su sitio.
- **Cinco cosas que decide Richi** (apartado 5) y lo que pide aparatos de verdad o a Uber y Glovo (apartado 6).

## 1 · Cómo se ha hecho

- **Un servicio revuelto**: una prueba hace 160 cosas al azar en seis mesas (abrir, pedir, mandar, marchar, tachar, quitar, devolver, juntar, mover, cobrar, anular) y después de cada una hace las cuentas: cada plato sale una vez en papel, la cocina ve lo que hay, nada se cobra dos veces y la caja cuadra. Trece servicios distintos. Se queda en `un-servicio-revuelto.prueba.ts`, con tres.
- **Dos aparatos en el mismo instante**, contra una base de datos de verdad, en GitHub: 25 veces cada caso (`pnpm bd:envios`).
- **Cada lectura del TPV, rota a propósito**, en 27 pantallas, para ver si lo demás sigue.
- **Cada botón de esas pantallas, tocado**, y cada pantalla medida a 320, 375, 768, 1024 y 1366 de ancho.
- **Todas las pruebas de pantalla**, en el ordenador y en el móvil.
- Cada arreglo tiene su prueba, vista fallar sin él.

## 2 · Punto a punto

| N.º  | Punto                             | Estado | Cómo se ha comprobado                                                                                                                                           |
| ---- | --------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4.1  | Mover, unir, separar y dividir    | ✅     | El servicio revuelto. Arreglado el 8                                                                                                                            |
| 4.2  | Lo ya mandado, pases y barra      | ✅     | Lo mismo, y las pruebas de cocina y barra. Arreglados el 2, 3 y 5. Con la cocina solo en papel, queda lo del apartado 5, A y B                                  |
| 4.3  | Dos camareros en la misma mesa    | ✅     | 25 veces cada caso, a la vez de verdad. Arreglados el 2, 3, 4 y 11                                                                                              |
| 4.4  | La app que se cierra              | ✅     | Lo que se está pidiendo y lo que va de camino siguen al recargar (0215)                                                                                         |
| 4.5  | Sin internet, por la red local    | 🟡     | Con la caja de centro de mentira, bien. Arreglado el 6. **Falta con aparatos y un router de verdad**                                                            |
| 4.6  | Lo pendiente, tras reiniciar      | ✅     | Se guarda en el aparato, sube en su orden y una vez. Arreglados el 6, 7 y 15                                                                                    |
| 4.7  | Internet lento o que va y viene   | 🟡     | Medio segundo de retraso, respuestas que no llegan y cortes a medias. Arreglados el 14, 15 y 17. **El router y el apagón de verdad, en la 105**                 |
| 4.8  | Qué está hecho, pendiente o mal   | ✅     | «Enviando», «Guardado aquí», «Por subir» y sus motivos. Arreglados el 7, 16 y 19                                                                                |
| 4.9  | Impresoras, cajones y tablets     | 🟡     | Contra una impresora de mentira que se apaga, se queda sin papel y vuelve. Arreglados el 12, 13 y 14. **Falta con la de verdad**                                |
| 4.10 | Uber Eats, Glovo y para llevar    | 🟡     | Aceptar, rechazar, cancelar, pausar, extras y comisiones, con los de mentira. Arreglados el 9, 10, 11 y 17. **Las ofertas esperan a Uber**, y la carta, a Glovo |
| 4.11 | Fogón: datos del local            | 🟡     | Solo lee lo del local de quien pregunta, y las cifras salen de las mismas cuentas que las pantallas. **Lo que contesta el modelo de verdad no se ha probado**   |
| 4.12 | Fogón: límites, coste y confirmar | ✅     | El tope de cada plan, lo que cuesta cada pregunta, el proveedor caído (lo dice y no la cuenta), y nada se cambia sin que alguien lo confirme                    |
| 4.13 | Todos los botones hacen algo      | ✅     | Tocados uno a uno en 27 pantallas del TPV. Ninguno muerto                                                                                                       |
| 4.14 | Doble pulsación, errores y cargas | ✅     | El doble toque es uno. Arreglados el 16 y el 19                                                                                                                 |
| 4.15 | Móvil, tablet y ordenador         | ✅     | Cinco anchos, 27 pantallas: nada se sale ni se corta. La app, con sus pruebas en los dos tamaños                                                                |
| 4.16 | Pasos de más, y quién espera      | 🟡     | La cocina no espera nunca: tacha y sigue. Arreglado el 18. Lo que aún espera la sala, en el apartado 5, D                                                       |
| 4.17 | El alta de un restaurante         | ✅     | De crear la cuenta a la primera venta, con sus pruebas de pantalla                                                                                              |
| 4.18 | Un fallo no bloquea el resto      | ✅     | Cada lectura rota por separado: se dice, y lo demás sigue. Arreglados el 15 y el 16                                                                             |

## 3 · Lo que se ha encontrado y arreglado

| N.º | Gravedad | Qué pasaba                                                                                                                                                                         | Causa                                                  | Dónde                                                        |
| --- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------ |
| 1   | **P2**   | Entre las 0:00 y la hora de corte, los platos que se ponían en el menú del día iban al día nuevo: la sala, que sigue en el de antes, decía que no estaban                          | La fecha del calendario, y no la jornada               | `menus.ts` y `la-carta-online.ts` (`hoyEnElLocal`)           |
| 2   | **P2**   | Dos quitan o devuelven el mismo plato a la vez: dos papeles «ANULADO» o «VUELVE» (50 donde tenían que ser 25)                                                                      | Se leía y después se escribía, sin tomar la mesa       | `aplicacion/sala.ts` (`laCuentaAbierta`), `comandos/sala.ts` |
| 3   | **P2**   | Dos cocineros tachan a la vez los dos últimos platos de un pase: la sala no se enteraba de que había salido (25 de 25)                                                             | Lo mismo                                               | `comandos/cocina.ts`                                         |
| 4   | P3       | Dos abren la misma mesa a la vez: a uno le salía «Ha fallado algo nuestro» en vez de entrar en ella                                                                                | Lo mismo, con la mesa del plano                        | `comandos/sala.ts` (`bloquearLaMesaDelPlano`)                |
| 5   | **P2**   | Con la cocina solo en papel, «sacadlo todo» no sacaba ningún papel: la cocina no se enteraba                                                                                       | Solo avisaba a la pantalla                             | `comandos/sala.ts` (`cambiar_la_mesa`)                       |
| 6   | **P1**   | Dos comanderos sin internet abren la 4. Al volver, lo del segundo no subía: ni los platos ni **lo que hubiera cobrado**                                                            | Su cuenta no llegaba a existir, y lo de detrás fallaba | `sinInternet/enLaMesaDeOtro.ts`, `laCola.ts` y `subir.ts`    |
| 7   | P3       | «Por subir» decía «algo no ha ido bien» sin el motivo, y marchar lo ya marchado por otro salía como fallo                                                                          | No se leía el motivo que ya daba Estook                | `sinInternet/subir.ts`                                       |
| 8   | **P2**   | Al juntar dos mesas, el pase que estaba fuera dejaba de avisar, y lo que se ponía en marcha no salía en papel                                                                      | El pase juntado se quedaba con los datos de uno        | `comandos/sala.ts` (`juntar_mesas`)                          |
| 9   | **P1**   | Una hamburguesa de Uber o Glovo con muchos extras: la nota se cortaba a 200 letras, y lo que se perdía era el final, **la alergia**                                                | Se cortaba por donde cayera                            | `la-nota-del-reparto.ts`, la 0186                            |
| 10  | **P2**   | La nota general del pedido («sin cubiertos», «alergia a los frutos secos») no llegaba a la cocina                                                                                  | Se guardaba en la línea del total, que no se cocina    | `comandos/uber-eats.ts` y `glovo.ts`                         |
| 11  | **P2**   | Dos aceptan el mismo pedido de Glovo a la vez: dos comandas (50 donde tenían que ser 25). Con Uber, igual                                                                          | Como el 2                                              | `comandos/glovo.ts` y `uber-eats.ts`                         |
| 12  | **P1**   | La impresora de cocina, apagada unos minutos: a los cinco intentos la comanda se daba por perdida. **Con prisa, en segundos.** El aviso decía «lo que falta sale solo», y no salía | Cada comanda nueva volvía a probar con todas           | la 0187                                                      |
| 13  | **P2**   | Con más de 50 papeles esperando a una impresora, los de las demás tampoco salían                                                                                                   | Un solo cupo para todas                                | la 0187                                                      |
| 14  | **P2**   | Si se cortaba internet justo después de imprimir, la comanda salía otra vez al volver                                                                                              | La caja olvidaba lo que ya había salido                | `caja-windows/src/la-cola.ts`                                |
| 15  | **P2**   | Un comandero sin batería con un cobro dentro: la caja esperaba a ese cobro, y mientras tanto **las mesas que se abrían en ella no llegaban a la cocina**                           | La cola se paraba entera                               | `sinInternet/subir.ts`, `ganchos/usarLaSala.ts`              |
| 16  | P3       | Si una lectura fallaba, doce pantallas y hojas del TPV se quedaban «Cargando», y la mesa decía «La carta está vacía»                                                               | Solo se miraba si había datos                          | `inicio/CargandoOFallo.tsx`                                  |
| 17  | **P2**   | Uber acepta y su respuesta no llega: el pedido volvía a «Nuevos», Uber ya no dejaba aceptarlo, y el cliente esperaba                                                               | No se le preguntaba cómo había quedado                 | `comandos/uber-eats.ts` (`yaLoTeniaAceptado`)                |
| 18  | P3       | Pedir la cuenta esperaba a releer la sala entera: 1,34 segundos con medio de internet. Ahora, 0,84                                                                                 | Se esperaba al plano, las impresoras y las reservas    | `ganchos/usarLaSala.ts` (`LA_MESA_QUE_SE_MIRA`)              |
| 19  | P3       | La pantalla de cocina decía «Eso ya está hecho» sin decir qué                                                                                                                      | Como el 7                                              | `cocina/LaPantallaDeCocina.tsx`                              |

## 4 · El efecto rebote, mirado

- **Tomar la mesa antes de mirarla**: todo lo que la toma lo hace en el mismo orden, por su número. Un segundo cierre que se probó podía dejar a la sala y a la cocina esperándose: se quitó.
- **La comanda que se prueba tres horas**: el aviso de la sala, que cuenta las que esperan; el cajón, que sigue sin abrirse tarde; la impresora de reserva; y la cuenta y el ticket, que siguen igual.
- **Lo que ya no espera en la cola**: cobrar, dejar un cobro en la caja, abrirla, cerrarla y mover dinero siguen detrás, y lo de esa mesa, también.
- **La API antes que las migraciones**: sin la 0186, las notas se quedan en 200 letras, con la alergia siempre entera. Sin la 0187, las impresoras van como hoy.
- **La caja de antes con la API nueva**, y al revés: van como hoy.
- **Ningún ticket ni factura se toca.**

## 5 · Lo que decide Richi

**Contestadas el 25-dic**, en la [0217](../decisiones/0217-lo-que-decidio-richi-de-la-parte-4.md): C y E, hechas; A y B, sí, con su maqueta; D, no.

| N.º | Qué                                                  | Un ejemplo                                                                                                                                    | Recomendación                                                                                                          |
| --- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| A   | **Cocina en papel: lo que cambia después de mandar** | El camarero manda un entrecot y después le pone «alergia a los frutos secos», o lo pasa al primero. En pantalla sale «CAMBIO»; en papel, nada | **Sí, y lo primero**: que salga un papel «CAMBIO» con el plato y lo nuevo                                              |
| B   | **Cocina en papel: la mesa que cambia de número**    | La 4 se pasa a la 7. La comanda sigue diciendo «MESA 4», y el plato va a la que no es                                                         | **Sí**: un papel «CAMBIO DE MESA · la 4 es ahora la 7», solo si queda algo por salir                                   |
| C   | **«1 cosa sin subir» no dice de qué mesa**           | Vuelve internet y algo de la 6 no ha entrado. La franja pone «1 cosa sin subir» y hay que tocar «Ver»                                         | **Sí**: «Mesa 6: 1 cosa sin subir», como ya hace el aviso de mandar. Cambia un texto aprobado                          |
| D   | **Lo que aún hace esperar a la sala**                | Con internet lento, abrir una mesa o marcar servido hace esperar más de medio segundo. Mandar y marchar ya no                                 | **Sí, en su propia entrega**: primero «Servido», que es lo que más se toca. Cobrar, mover y juntar se quedan esperando |
| E   | **Las bebidas de Uber y Glovo salen en cocina**      | Un pedido con una hamburguesa y dos cervezas: la barra no ve las cervezas y el cocinero, sí                                                   | **Sí**: lo que esté enlazado con tu carta, a donde vaya ese plato. Lo que no, a la cocina, como hoy                    |

## 6 · Lo que no se ha podido comprobar

- **Con aparatos**: una impresora y un cajón de verdad, un router que se reinicia y un apagón. Los pasos, en [la 105](../pasos/pasos-de-un-servicio-de-verdad.md).
- **Uber y Glovo de verdad**: todo lo anterior es con los de mentira. **Pendiente de Uber**: las ofertas. **Pendiente de Glovo**: la carta, y qué contesta si se acepta dos veces. Si se pierde su respuesta al aceptar, el pedido sigue en «Nuevos».
- **Lo que contesta Fogón de verdad**: se ha mirado qué datos recibe y sus topes, no sus respuestas.
- **Un resto**: si se pierde la respuesta de un envío **y además se va internet**, ese envío pasa a la caja de centro, que no sabe si la cocina ya lo tenía. Podría salir dos veces en papel ([0215](../decisiones/0215-mandar-y-marchar-al-momento.md), apartado 8).
