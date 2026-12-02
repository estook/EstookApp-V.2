# Pasos de T6 · 3 · Sin envío (la prueba 49)

La modalidad «sin envío» ([0158](../decisiones/0158-t6-3-sin-envio.md)): la caja para Windows del local firma
cada ticket con **tu certificado**, que se queda en la caja. **Todo en pruebas**: nada de esto va a Hacienda de
verdad.

## Antes de empezar

1. **Los PR de T6 · 3 fusionados (la #228 y el del ticket sin internet), las migraciones 0147 y 0148 hechas, la
   API desplegada y la caja 1.6.0 publicada.** Sin cualquiera de las cuatro cosas, no funciona.
2. **Tu certificado de persona física de la FNMT**, en un fichero `.pfx` o `.p12` con su contraseña.
   - Se pide en la sede de la FNMT (busca «FNMT certificado persona física»). **Es gratis** si lo acreditas en una
     oficina o con el DNI electrónico; por videollamada cuesta 2,99 € + IVA.
   - Al terminar, en el navegador donde lo pediste, **expórtalo con su clave privada** a un fichero `.pfx` y ponle una
     contraseña que recuerdes.
3. **Una empresa de pruebas con tu NIF** en una cuenta de pruebas (no la de Verifacti, B75777847, que no deja elegir
   «sin envío»). Si no la tienes, dímelo y te digo cómo darla de alta en pruebas.

## La prueba

1. **En la caja para Windows** (la 1.6.0), entra con tu PIN y ve a **Ajustes › Facturación**. Abajo sale **«Tu
   certificado»**.
2. **Elige el fichero** `.pfx` y escribe su contraseña. Pulsa **«Comprobar»**.
   - **Debe salir «Comprobado»** con cuatro líneas: es de tu empresa (tu NIF), es cualificado (emitido por la FNMT),
     está en vigor (hasta su fecha) y no está revocado.
   - Prueba también con la contraseña mal: debe decir «La contraseña no es esa».
3. Pulsa **«Usar este certificado»**.
4. **En Estook**, ve a **Ajustes › Facturación › Cómo factura** y elige **«Sin envío»**.
   - Si esa empresa ya facturó este año con VERI\*FACTU de verdad, dirá que empieza el 1 de enero. En pruebas, empieza
     ya.
   - Debajo sale la tarjeta **«Sin envío»**.
5. **En la caja, cobra una mesa** pequeña.
   - **Debe salir el ticket con su QR y sin la palabra «VERI\*FACTU»** debajo del QR.
   - Lee el QR con el móvil: lleva a la página de cotejo de Hacienda «ValidarQRNoVerifactu» (en pruebas, puede decir
     que no lo encuentra: es normal, porque no se ha mandado).
6. **En Estook › Ventas › Tickets y facturas**, ese ticket sale **«Firmado»**.
7. **En Estook › Ajustes › Facturación › Sin envío**:
   - «Registros firmados» sube a 1, «Esperando a la caja» en 0, «Copia en Estook» al día.
   - En el **Registro de eventos** sale «Empieza «Sin envío»».
   - Pulsa **«Comprobar las firmas»**: debe decir que están bien.
8. **«Hacienda me pide los registros»**: escribe una referencia de prueba (por ejemplo `PRUEBA1`), el periodo de hoy y
   pulsa **«Mandar a Hacienda»**.
   - En unos segundos (la caja tiene que estar encendida), la fila dice **«Hacienda los ha recibido»** o **«Hacienda
     no los ha aceptado»** con su motivo. Las dos cosas valen como prueba: lo que importa es que la caja llega a
     Hacienda con tu certificado. **Mándame lo que diga.**
9. **«Descargar todo»** del mismo periodo: cuando diga «Listo para guardar», pulsa **«Guardar el fichero»**.
10. **Sin internet, el ticket de verdad** ([0159](../decisiones/0159-t6-3-el-ticket-sin-internet.md)):
    - **Quita el cable o el wifi del PC de la caja** (que no llegue a internet; la impresora tiene que seguir
      respondiendo, así que si va por wifi quita solo el internet del router).
    - Cobra una mesa pequeña en la caja. **Debe salir el ticket, no el justificante**: con un número como
      **«T-…-C-2026-000001»** (la «C» es de caja), su QR y sin «VERI\*FACTU».
    - Cobra otra: debe salir el **000002**.
    - **Vuelve a poner internet** y espera un minuto. En **Estook › Ventas › Tickets y facturas** salen los dos con su
      número de la caja, **«Firmado»**, y **no sale ningún ticket repetido** de esas mesas.
11. **Para terminar**, en Estook vuelve a **«Con VERI\*FACTU»**. En el registro de eventos sale «Acaba «Sin envío»».

## Si algo falla

- **«Tu certificado» no sale en la caja**: la caja no es la 1.5.0 o posterior (el ticket sin internet, desde la 1.6.0). Mira en Ajustes › Aparatos qué versión tiene.
- **«Esperando a la caja» no baja**: la caja tiene que estar encendida y con internet; espera 20 segundos.
- **Sin internet sale el justificante y no el ticket**: la caja no había tenido internet desde que elegiste «sin
  envío» (tiene que saber su serie), o el certificado no vale. Pon internet un minuto y vuelve a probar.
- **Cualquier otra cosa**: hazle una foto y mándamela.
