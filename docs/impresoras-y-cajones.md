# Impresoras y cajones: cómo se habla con cada una

**Investigado el 10 de diciembre de 2026**, para la caja para Windows 1.10.0 ([0179](decisiones/0179-la-caja-1-10-0-impresoras-de-todas-las-marcas.md)) y para Estook TPV en Android (T8).
Las fuentes, al final. Lo que no se ha podido comprobar con una impresora de verdad va marcado
**[con la de verdad]**.

## 1 · Lo esencial, en cinco líneas

1. **Hay cuatro idiomas**, no uno por marca: **ESC/POS** (Epson y casi todas las demás), **Star
   Line** (las Star de siempre), **Star Graphic** (las Star TSP100, que solo entienden imágenes) y
   **el controlador de Windows** (cualquier impresora con su controlador, también una de oficina).
2. **Hay cuatro caminos en Windows**: **la red** (cable o wifi, puerto 9100), **USB** (por la cola de
   impresión de Windows, en crudo), **el puerto serie** (COM: las de cable serie, las **Bluetooth**
   emparejadas y los **cajones USB** que se presentan como COM) y **OPOS** (el estándar de los TPV
   todo en uno con el cajón en el propio aparato, como Elo).
3. **Las diferencias que rompen un ticket** son tres: las letras (€, ñ, tildes), las Star y las de
   impacto de cocina. Las tres se resuelven en la caja, sin que el local sepa de idiomas (apartado 3).
4. **Una impresora se reconoce por su huella, no por su dirección**: la MAC en la red, el fabricante,
   el modelo y el número de serie en USB, la dirección Bluetooth. Si el router le cambia la IP, se la
   busca por la MAC y se sigue.
5. **Las incorporadas en un TPV Android** (Sunmi, iMin, PAX y demás) solo se pueden usar desde una
   app Android de verdad, con el SDK de cada fabricante: llegan con T8. El navegador no puede.

## 2 · Los caminos

### En Windows (la caja 1.10.0)

| Camino                  | Qué impresoras                                                                                                         | Cómo se habla                                                                                                                                                                                | Cómo se la reconoce siempre                                                                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Red** (cable o wifi)  | Casi todas las de cocina y barra, y muchas de caja                                                                     | Se abre el puerto 9100 y se mandan los bytes. Una Epson sin router está en 192.168.192.168                                                                                                   | **Su MAC**, que Windows sabe en cuanto se habla con ella (la tabla ARP). Si deja de contestar, se busca en la red la que tenga esa MAC                                           |
| **USB**                 | Las de caja, junto al PC                                                                                               | **Por la cola de Windows, en crudo** (`OpenPrinter` → `WritePrinter` con el tipo `RAW`, la forma que documenta Microsoft). Vale con el controlador de la marca y con «Genérica / solo texto» | **Fabricante, modelo y número de serie** del USB (el registro de Windows los liga al puerto `USB001`). Si se enchufa en otro agujero y Windows crea «Copia 1», se reconoce igual |
| **USB sin controlador** | Muchas chinas                                                                                                          | Windows ve el aparato pero no crea la cola. La caja la crea con el controlador «Genérica / solo texto», que trae Windows, **con un botón** (Windows pide permiso de administrador una vez)   | Igual que la anterior                                                                                                                                                            |
| **Puerto serie (COM)**  | Las de cable serie (cocinas viejas), **las Bluetooth** emparejadas en Windows y los **cajones USB** que salen como COM | Se abre el COM y se mandan los bytes                                                                                                                                                         | El aparato que hay detrás del COM (su identificador de Windows o su dirección Bluetooth), no el número de COM                                                                    |
| **OPOS**                | **El cajón de un TPV todo en uno** (Elo, y otros con el conector del cajón en el aparato)                              | El control `OPOS.CashDrawer` del fabricante: abrir, reclamar, encender, `OpenDrawer`; y `DrawerOpened` dice si está abierto                                                                  | Por su nombre lógico, que pone el instalador del fabricante                                                                                                                      |

### En Android (T8, la app que todavía no existe)

| Camino          | Qué impresoras                                                                                      | Cómo se habla                                                                                                                                                                                                                                                                                     |
| --------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Incorporada** | Sunmi (V2, V3, T2, T3, D2, D3…), iMin (Swan, D4, Falcon…), PAX (A920…), Landi, Telpo, Urovo y demás | **Con el SDK de cada fabricante**: Sunmi, por su servicio de impresión (AIDL); iMin, con su SDK 2.0 (Android 13 o más) o el 1.0; PAX, con el SDK que da a los desarrolladores aprobados. **El cajón** de los de mostrador (Sunmi T2/D3, iMin Swan/D4) va por el mismo SDK (`openDrawer` en Sunmi) |
| **USB**         | Cualquiera enchufada al Android                                                                     | La API USB de Android: pide permiso una vez y se le mandan los bytes                                                                                                                                                                                                                              |
| **Bluetooth**   | Las portátiles y muchas chinas                                                                      | Bluetooth clásico (el perfil de puerto serie)                                                                                                                                                                                                                                                     |
| **Red**         | Todas las de red                                                                                    | Igual que en Windows: el puerto 9100                                                                                                                                                                                                                                                              |

**El navegador no puede ninguna de estas** (ni el iPad): por eso Estook avisa de que hay que
descargar la app.

## 3 · Las diferencias que rompen un ticket, y cómo se resuelven

### Las letras: el €, la ñ y las tildes

ESC/POS elige la tabla de letras con un número (`ESC t n`). En **Epson, la 19 es la PC858** (la
del €), y la 16 la WPC1252. **Bixolon y Citizen siguen a Epson**. Las **clónicas chinas no siempre**:
hay modelos sin la 858, que imprimen huecos en las tildes, y otros que la tienen con otro número.
Star, en su idioma, la tiene en `ESC GS t 4`.

**Cómo se resuelve:** al añadir una impresora sale una prueba con **dos líneas** («Línea 1» en letra
de la impresora y «Línea 2» dibujada como imagen) y se pregunta **«¿Cuál se lee bien?»**. Con la 1,
va en letra (rápido, como siempre); con la 2, todo el papel va como imagen (más lento, pero se ve
igual en cualquier impresora). Si las dos se leen, la 1. Para las marcas conocidas (Epson, Star,
Bixolon, Citizen) no se pregunta: van en letra con su tabla.

### Star: dos idiomas que no son ESC/POS

- **Star Line** (TSP650II, TSP700II, TSP800II, SP700 de cocina, mC-Print3 en su modo de fábrica):
  otras órdenes para lo mismo. Negrita `ESC E`/`ESC F`, tamaño `ESC i`, alinear `ESC GS a`, cortar
  `ESC d`, tabla `ESC GS t 4` (la 858), QR `ESC GS y`, **cajón 1 con `BEL` y cajón 2 con `SUB`**
  (el pulso se fija con `ESC BEL`). Algunas se pueden pasar a ESC/POS con su utilidad, pero no hace
  falta: **la caja habla Star Line**.
- **Star Graphic** (la familia **TSP100**: TSP143II, TSP143III, TSP143IV): **no tienen letra**, solo
  imprimen imágenes (`ESC * r A`, líneas de puntos, `ESC * r B`). Mandarles ESC/POS no imprime nada,
  ni abre el cajón. **La caja dibuja el papel entero como imagen**. El cajón, con `ESC * r D 1`
  **después** de imprimir (si hay imagen pendiente, se ignora) **[con la de verdad]**. La TSP143IV
  también acepta ESC/POS si se cambia en su utilidad; no hace falta.

**Cómo se sabe que es una Star:** por el nombre que da (su página web, su respuesta por SNMP o lo que
dice Windows de la USB). Si no lo dice y la prueba no sale, la caja **prueba sola el idioma
siguiente** y vuelve a preguntar «¿Ha salido?».

### Las de impacto de cocina (TM-U220, SP700, SRP-275…)

Papel de 76 mm con **40 o 42 columnas** (33 o 35 en el rollo de 58 y 70 mm), cinta negra y roja,
más lentas, **sin QR** y algunas sin cuchilla. La caja las trata con sus columnas, sin QR (el ticket
con QR nunca va a cocina) y, si no cortan, con un hueco para arrancar.

### El ancho

58 mm (32 columnas), **76 mm (40)** y 80 mm (48). Se propone por el modelo. La prueba lleva una
raya de lado a lado: si sale cortada o se queda corta, se cambia el ancho con un toque.

## 4 · El cajón

**Casi todos los cajones van enchufados a la impresora** (el conector RJ11/RJ12, a 24 V): la
impresora le da un pulso y se abre. Los otros, enchufados al PC (USB o serie) o al propio TPV.

| Cómo va                             | Cómo se abre                                                                                                                                                                                                                                     | Si sabe si está abierto                                                                                                                                                                                                      |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A una impresora ESC/POS             | `ESC p 0` (patilla 2, la de casi todos) y `ESC p 1` (patilla 5, la de algunos). **Y antes `DLE DC4 1`**, la orden en tiempo real, que abre aunque la impresora esté parada sin papel (se ignora solo en error de máquina) **[con la de verdad]** | `DLE EOT 1`, el bit `0x04`: el estado de la patilla 3 del conector, **si el cajón tiene sensor**. Abierto puede ser alto o bajo según el cajón: **la caja lo aprende al probarlo** (cerrado, lo lee; abre; lo vuelve a leer) |
| A una Star Line                     | `BEL` (cajón 1) o `SUB` (cajón 2)                                                                                                                                                                                                                | Su estado automático, igual: si tiene sensor                                                                                                                                                                                 |
| A una Star TSP100                   | `ESC * r D 1` después de imprimir                                                                                                                                                                                                                | Su estado, igual                                                                                                                                                                                                             |
| USB o serie al PC                   | Un byte al COM que crea (lo que pide su fabricante; casi siempre cualquiera)                                                                                                                                                                     | Casi nunca                                                                                                                                                                                                                   |
| En un TPV todo en uno (Windows)     | OPOS, `OpenDrawer`                                                                                                                                                                                                                               | `DrawerOpened`, si el fabricante lo da                                                                                                                                                                                       |
| En un TPV Android de mostrador (T8) | El SDK del fabricante (`openDrawer` en Sunmi)                                                                                                                                                                                                    | Según el fabricante                                                                                                                                                                                                          |

**Que el pulso salga no quiere decir que el cajón se haya abierto** (puede estar atascado o con la
llave echada). Solo con sensor se sabe de verdad; sin sensor, la caja dice «Se ha mandado abrir».

**Se abre solo al cobrar en efectivo o en cheque** (ya era así: `abreElCajon`, en el dominio) **o con
«Abrir el cajón»**, que pregunta para qué (cambio, meter o sacar), cuánto, y el PIN de quien lo abre.

## 5 · Marca por marca

| Marca                                           | Modelos que se ven en hostelería                                                                     | Idioma                         | Caminos                                              | Lo que hay que saber                                                                                                                         |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------ | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Epson**                                       | TM-T20III/IV, TM-m30II/III, TM-T88VI/VII, TM-U220 (cocina, impacto)                                  | ESC/POS (la referencia)        | Red, USB, serie, Bluetooth (m30)                     | Dice su modelo por `GS I` y en su web. Sin router, 192.168.192.168. Sus controladores (APD) dejan pasar lo crudo                             |
| **Star**                                        | TSP143 (TSP100), TSP650II, TSP700II, TSP800II, SP742 (cocina), mC-Print3, mPOP (impresora con cajón) | Star Line o Star Graphic       | Red, USB, Bluetooth                                  | Ver apartado 3. La mPOP es impresora y cajón en uno: el cajón va como el de una Star                                                         |
| **Bixolon**                                     | SRP-330III, SRP-350III, SRP-275 (cocina, impacto)                                                    | ESC/POS                        | Red, USB, serie, Bluetooth                           | Tablas de letras como Epson                                                                                                                  |
| **Citizen**                                     | CT-S310II, CT-S4000, CT-E351                                                                         | ESC/POS                        | Red, USB, serie, Bluetooth                           | Tablas como Epson. Cajón también con `DLE DC4`                                                                                               |
| **Custom** (italiana)                           | KUBE II, Q3X                                                                                         | ESC/POS (su modo «CUSTOM/POS») | Red, USB                                             | Viene en ESC/POS                                                                                                                             |
| **Sewoo, Sam4s, Posiflex, Aures, Partner Tech** | LK-T, Ellix, PP-8800, ODP                                                                            | ESC/POS                        | Red, USB, serie                                      | Como Epson                                                                                                                                   |
| **Las chinas y marcas blancas**                 | Xprinter XP-80/XP-Q200, Rongta, HPRT, Munbyn, Approx, iggual, PcCom Essential, 10POS, Premier        | ESC/POS (con su versión)       | Red, USB (a veces sin controlador), serie, Bluetooth | **Las letras** (apartado 3) y a veces **sin el estado del papel**. Algunas con USB que Windows no reconoce: el botón «Genérica / solo texto» |
| **De oficina** (láser, tinta)                   | Cualquiera                                                                                           | El controlador de Windows      | Red o USB                                            | Sirve para el informe o una copia en A4, no para la comanda. Sin cajón                                                                       |
| **Incorporadas en un TPV Windows**              | Las de los todo en uno (Posiflex, Aures, Elo…)                                                       | ESC/POS                        | USB o COM por dentro                                 | Salen como una USB o un COM más                                                                                                              |
| **Incorporadas en un TPV Android**              | Sunmi, iMin, PAX, Landi, Telpo, Urovo, Newland                                                       | El SDK de cada uno             | Por dentro                                           | **T8**                                                                                                                                       |

### Las de pegatinas (28-dic, [0238](decisiones/0238-el-appcc-la-cocina.md))

Para las etiquetas de la cocina, con la caja 1.18.0 o más. No sacan comandas ni tickets. **[con la de verdad]**: ninguna probada.

| Marca          | Modelos           | Idioma                  | Lo que hay que saber                                                                                                                                                    |
| -------------- | ----------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Brother QL** | QL-800, 810W, 820 | Raster de Brother       | La pegatina va entera como imagen, a 300 puntos por pulgada. El rollo tiene un ancho fijo: Estook usa los de 62, 54 y 50 mm. Por USB o por la red                       |
| **TSC**        | TE200, DA210      | TSPL, y sus compatibles | Se le dice el tamaño y el hueco entre pegatinas, y la imagen, a 203 puntos por pulgada; las de 300, por su controlador. Muchas marcas blancas de etiquetas lo entienden |

Fuentes: [Brother, raster de la serie QL-800](https://download.brother.com/welcome/docp100278/cv_ql800_eng_raster_101.pdf) y [TSC, TSPL/TSPL2](https://fs.tscprinters.com/system/files/31-0000001-00_tspl_tspl2_programming_3_0.pdf).

## 6 · Lo que no se puede, dicho claro

- **Desde el navegador o un iPad no se imprime directo**: ni Estook ni nadie (es una protección del
  navegador). Por eso existen la caja para Windows y, con T8, la app de Android.
- **Sin sensor, nadie sabe si un cajón está abierto**: la mayoría de los cajones de hostelería lo
  traen (un cable más en el mismo conector); los más baratos, no.
- **Una impresora que solo habla un idioma propio de su marca y no tiene controlador de Windows** no
  la puede usar ningún TPV. No se ha encontrado ninguna así en hostelería.
- **El primer ticket en una marca que no se ha probado con la de verdad** puede necesitar un ajuste:
  por eso la prueba al añadirla y «¿Ha salido? / ¿Se lee bien?», que corrigen lo que no salga solo.

## 7 · Fuentes

- Star: [Star Line Mode, especificación](https://www.starmicronics.com/support/Mannualfolder/starline_cm_en.pdf), [STAR Graphic Mode](https://starmicronics.com/support/Mannualfolder/star_graphic_cm_en.pdf), [StarPRNT](https://starmicronics.com/support/Mannualfolder/StarPRNT_cm_en.pdf), [cambiar la emulación de las TSP100](https://starmicronics.com/help-center/knowledge-base/how-to-change-the-emulation-on-star-tsp100-series-printers/), [ESC/POS en la TSP143IV](https://starmicronics.com/blog/how-to-modernize-a-legacy-pos-system-with-esc-pos-printer-support), [abrir el cajón desde Windows](https://starmicronics.com/help-center/knowledge-base/how-to-open-a-cash-drawer-from-the-windows-command-prompt/).
- Epson: [ESC t, las tablas de letras](https://download4.epson.biz/sec_pubs/pos/reference_en/escpos/esc_lt.html), [DLE DC4 fn=1, el pulso en tiempo real](https://download4.epson.biz/sec_pubs/pos/reference_en/escpos/dle_dc4_fn1.html), [ESC p](https://download4.epson.biz/sec_pubs/pos/reference_en/escpos/esc_lp.html), [órdenes de la TM-U220](https://download4.epson.biz/sec_pubs/pos/reference_en/escpos/tmu220.html), [la TM-U220 (columnas y cinta)](https://www.epson.com.au/products/receipt-printers/kitchen-printers/TM-U220B).
- El estado y el cajón: [DLE EOT](https://www.proxynodes.com/guides/escpos-printer-status-dle-eot), [el sensor del cajón en una TM-T82](https://www.matthewswong.com/en/blog/epson-tm-t82-cash-drawer-cutter-status/).
- Las letras de las clónicas: [la 858 que no existe en algunas chinas](https://github.com/XNinety9/Printr/issues/31), [probar 858, 850 y 1252](https://gladysassistant.com/docs/integrations/external/esc-pos-ticket-printers/).
- Windows: [mandar datos en crudo a una impresora](https://learn.microsoft.com/en-us/windows/win32/printdocs/sending-data-directly-to-a-printer), [el ejemplo de Microsoft](https://support.microsoft.com/kb/138594), [la clase de impresoras USB y su puerto](https://learn.microsoft.com/en-us/answers/questions/552590/facing-an-issue-regarding-usbprint-port-creation-a).
- OPOS: [el cajón en POS for .NET](https://learn.microsoft.com/en-us/dotnet/api/microsoft.pointofservice.cashdrawer), [probar el cajón de un Elo](https://elosupport.elotouch.com/hc/en-us/articles/31648744614935-How-can-I-test-the-cash-drawer-port-on-the-Windows-Expansion-Module-for-X-Series-and-E-Series), [cajones USB de APG](https://apgsolutions.com/model-554a-usb-cash-drawer/).
- Android: [Sunmi, la impresora incorporada](https://cdn.sunmi.com/public/generalfile/mgt-document/841c6680d673447ba9c5d9b1e1131d01.pdf), [iMin, SDK 2.0](https://imin-sg-resources.oss-ap-southeast-1.aliyuncs.com/docs/demo/iMinPrinterSDK2.0%20Developer%20Documentation.pdf), [iMin en Flutter, con el cajón](https://github.com/iminsoftware/imin_printer).

## El logo del local (0280)

Desde la caja 1.20.0. En ESC/POS va como imagen (`GS v 0`) en tandas de 128 filas; en una Star de las de letra, por su modo de imagen (`ESC * r`); y en las que van dibujadas, dentro del dibujo. **Sin logo**: las de impacto, las del puerto serie y las que no pasaron la prueba de las letras, porque no se sabe si imprimen imágenes. Estas se quitan y se vuelven a añadir en la caja.

## Lo tachado de un cambio (0218)

Las impresoras no tachan en modo letra. Desde la caja 1.14.0, el papel de un cambio **se dibuja y va como imagen** si la impresora pasó su prueba (en «Añadir» se contestó a «¿Qué ves?»), no es de impacto (76 mm) y no va por el puerto serie. En las demás, y con una caja sin actualizar, sale en letra: «ANTES: poco hecho», «AHORA: muy hecho». Si el dibujo falla, sale en letra en el momento. Las comandas de siempre siguen yendo en letra.

**Una impresora que se dio de alta antes de la caja 1.10.0 no tiene esa prueba**: sale en letra. Para que tache, se quita y se vuelve a añadir en Ajustes del TPV › Impresoras.
