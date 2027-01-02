# 0277 · Ningún modo para no declarar, el SII en el País Vasco, el logo del ticket y «¿Ves algo raro?»

**2 de enero de 2027.** Cuatro cosas que habló Richi después de la [0276](0276-lo-que-contesto-richi-el-2-ene.md). **Sin migración; con la API.**

## 1 · Un interruptor «no recomendado», para hacer tickets sin declarar nada: no se hace

**Lo que propuso.** Hay locales que pasan de VERI\*FACTU. Un interruptor, con su aviso de «no recomendado, bajo tu responsabilidad», que guarde los tickets sin VERI\*FACTU ni nada.

**Por qué no.** La ley castiga a **quien hace y vende el programa**, y el aviso no lo cambia (Ley 58/2003, [art. 201 bis](https://www.boe.es/buscar/act.php?id=BOE-A-2003-23186)):

- **150.000 € por cada año con ventas** y por cada tipo de programa, si permite no apuntar ventas, o si no asegura que lo apuntado queda entero y no se cambia. Está en vigor desde el 11 de octubre de 2021: no espera a la fecha de VERI\*FACTU.
- **50.000 € por año para el restaurante** que use un programa certificado que se haya alterado, o sin certificar cuando haga falta.
- El aviso sería, además, la prueba de que se sabía.

**Lo que ya hay para cada uno:**

| Quién                                   | Qué usa                                                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| No quiere mandar cada ticket a Hacienda | **«Sin envío»** ([0158](0158-t6-3-sin-envio.md)): legal. Se guardan firmados y se mandan solo si Hacienda los pide                    |
| No quiere hacer tickets con Estook      | **Gestión**: almacén, equipo, costes y el total del día. Sus tickets los hace con lo que ya tenga                                     |
| Quiere probar antes de abrir            | **Practicar sin que cuente**, que se estudia en la fila 5 del [camino](../MAPA-de-modulos.md). Nunca para cobrar a clientes de verdad |

## 2 · El SII no libra de TicketBAI

El **SII** es mandar a Hacienda los libros de IVA en pocos días, por internet. Lo llevan las empresas que facturan más de seis millones al año y las que se apuntan. En la Hacienda del Estado, quien lo lleva queda fuera de VERI\*FACTU (0127), y Estook lo daba por bueno en toda España. **En el País Vasco no vale**: TicketBAI obliga también a quien lleva el SII. Lo dicen [Álava](https://web.araba.eus/documents/1247685/1249204/FAQs+2024.pdf/c20fd473-a8f4-0c9d-ec82-8c7485bfb000) (2.2) y [Gipuzkoa](https://www.gipuzkoa.eus/es/web/ogasuna/ticketbai/faq); de Bizkaia lo dice [Verifacti](https://www.verifacti.com/ticketbai), y no se ha podido abrir su página oficial.

**Arreglado**: con el domicilio fiscal en el País Vasco, el alta de la facturación se para siempre, y lo dice. Igual en Ceuta y Melilla, donde lo que falta es el IPSI y el SII no lo cambia. En Navarra sigue como estaba.

**Así que en el País Vasco, por ahora, no se vende Estook TPV.** Gestión sí.

## 3 · El logo en el ticket

**Lo pidió Richi**: que cada local ponga su logo en el ticket y elija el tamaño y el sitio. Hoy no sale. **Lleva maqueta**, y se hace con la de la fila 1, parte 3.

- El logo es el que ya se subió: no se pide otra vez. Con un ejemplo del ticket que cambia al tocarlo, en papel de 80 y de 58 mm.
- **Las térmicas imprimen en negro**: se convierte solo y se ve cómo queda antes de guardarlo.
- **Lo que pide la ley no se mueve ni se tapa**: los datos del local, el número, el IVA y el QR.
- **Nunca retrasa un ticket**: si el logo falla, el ticket sale sin él.
- Las impresoras ya saben imprimir una imagen (`packages/impresion`). Lleva versión nueva de la caja.

## 4 · «¿Ves algo raro en esta página? Avísanos»

El enlace que la 0276 llamaba «Avisar de algo ilegal» **se escribe así, y en pequeño** (Richi). Al pie de las cartas, las tiendas y las reservas; lleva al punto 22 de las condiciones, que es donde se explica.

## 5 · Lo que se corrige de la 0276

- Decía que quien lleva el SII puede facturar con Estook **esté donde esté**. No es así (apartado 2).
- Decía que en Ceuta y Melilla faltan los tipos del IPSI. Los de servir en el local **están** desde la migración 0014, sin confirmar; faltan los de lo que se lleva el cliente, y probarlo con Verifacti.

## 6 · El efecto rebote, mirado

- **Lo que lee `laParada`**: solo `comoVaLaFacturacion`, que usan el alta, Ajustes y Estook TPV. Con el alta parada no se ponen las series, y sin series no hay ticket.
- **Lo que queda**: si una empresa ya dada de alta se muda al País Vasco y cambia su respuesta, la pantalla la para, pero la base sigue dejando hacer tickets. Pasa con SII y sin él, y venía de antes. Va en la fila 2, «Si cambian los datos».
