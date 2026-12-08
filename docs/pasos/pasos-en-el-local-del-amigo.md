# Probar Estook TPV en el local de tu amigo, sin tocar nada suyo

> **Para qué es esto:** probar la caja para Windows (imprimir, la cuenta en papel y el cajón) en el
> restaurante de tu amigo **sin estropear lo que ya tiene**: su TPV por wifi, la impresora de la
> caja por cable y las de cocina por wifi. Al día con la **caja 1.7.0** (decisión 0170).

---

## Lo que Estook toca en su local, y lo que no

- **No cambia nada de sus aparatos.** No toca la configuración de las impresoras, del router ni de
  su TPV. Su TPV sigue imprimiendo como siempre.
- **«Buscar impresoras» no imprime nada.** Solo mira qué aparatos de la red escuchan donde escucha
  una impresora, y cuelga. A los que no has elegido **no se les manda ni un byte**: así una
  impresora de oficina no saca hojas raras. El nombre lo lee de su página web, que solo se mira.
- **Solo imprime en las impresoras que tú das de alta**, y solo lo que se pide desde Estook TPV.
- **Para dejarlo todo como estaba**: quita las impresoras en ⚙ › Impresoras y cajón, cierra el
  programa y desinstálalo. En sus aparatos no queda nada.

## Lo nuevo de la 1.7.0, que es lo que se prueba

- **Busca en redes más grandes.** Si su router da una red grande (la máscara 255.255.252.0), la
  impresora puede estar en «192.168.2.40» con tu portátil en «192.168.1.20»: ahora se busca en toda
  la red, hasta 1.024 direcciones. Y si no contesta nadie, **busca otra vez, más despacio** (una
  impresora por wifi tarda en contestar).
- **El cajón se abre aunque la impresora no tenga papel** (el cajón no gasta papel), **nunca por la
  impresora de reserva** (abriría otro cajón, o ninguno) y **nunca tarde**: si la caja estaba
  apagada, la orden de abrirlo caduca a los 20 segundos.
- **El cajón, de otras marcas.** Casi todos se abren por el pin 2 del conector; algunos, por el 5.
  Ahora se mandan los dos: con un solo cajón enchufado, el otro no hace nada.
- **La cuenta sale en papel**, por la impresora del aparato o, si no tiene, por la de la caja. Sin
  ninguna, el botón lo dice y dónde se añade.

## Antes de ir

1. **Publica la caja 1.7.0**, cuando la PR de la 0170 esté fusionada:
   - **Dónde:** en GitHub, **Actions** → **La caja para Windows** → **Run workflow**, rama `main`, y
     en la casilla escribe **publicar**.
   - **Qué debe salir:** en **Releases**, «v1.7.0» marcada como **Latest**, con tres ficheros: el
     `.exe`, su `.blockmap` y `latest.yml`. Si en tu portátil ya tenías la caja instalada, se pone al
     día sola: ábrela, ciérrala y vuelve a abrirla.
2. **Crea su cuenta de prueba** (la de tu amigo) con su carta, como siempre.
3. **Lleva tu portátil con Windows.** La prueba se hace en **tu** portátil, no en el PC de su TPV:
   así su caja no se toca.

## En el local, con el restaurante cerrado

**Nunca en mitad del servicio**: si Estook y su TPV imprimen a la vez en la cocina, salen comandas
de los dos y se lían.

1. **Conecta tu portátil al wifi del local** (el mismo que usan su TPV y las impresoras).
2. **Abre la caja para Windows** (si no la tienes: estook.com/tpv, vincula la caja con tu correo y
   descárgala desde la franja de arriba; al abrirla, «Windows protegió su PC» → **Más información**
   → **Ejecutar de todas formas**).
   - **Qué debe salir:** en ⚙ › Aparatos, tu portátil con la versión **1.7.0**.
3. **⚙ › Impresoras y cajón › Buscar impresoras.** Puede tardar hasta medio minuto si su red es
   grande o si la primera vez no contesta nadie.
   - **Qué debe salir:** sus impresoras de tickets, con su nombre si su web lo dice («Epson TM-…»,
     «Star…»); y quizá otras (una de oficina, un router). **No elijas las que no son de tickets.**
4. **Elige la de la caja** (la del cable) → **Imprimir prueba**.
   - **Qué debe salir:** un papel que dice «Si lees esto, sale bien», con tildes y eñes. **«Sí, ha
     salido»** → nómbrala **Caja**, que imprime **la cuenta y el ticket**, y marca si tiene **el
     cajón** enchufado. Si el rollo es estrecho (58 mm), marca **«Papel estrecho (58 mm)»**: si la
     prueba sale cortada por la derecha, es que falta marcarlo.
5. **Haz lo mismo con la de cocina** (la del wifi) → nómbrala **Cocina**, que imprime **las
   comandas**.
6. **El cajón**: en la de la caja, **«Abrir el cajón»**, con su motivo.
   - **Qué debe salir:** se abre **en un segundo o dos**.
   - **Y sin papel:** abre la tapa de la impresora (o quítale el rollo) y vuelve a abrir el cajón.
     **Debe abrirse igual.** Vuelve a poner el rollo.
7. **Abajo, «Lo de la cocina sale en…»**: **Papel** (si no llevas pantalla de cocina) o **Las dos**.
8. **Abajo del todo, «La cuenta y el ticket de cada aparato»**: déjalo en **La de la caja**.
9. **Con tu móvil conectado al wifi del local** (vinculado como comandero), abre una mesa, pide algo
   de primero y de segundo, y **Mandar**.
   - **Qué debe salir:** en **menos de 6 segundos**, la comanda en la impresora de cocina: la mesa
     enorme, «1.º · YA» y «2.º · EN ESPERA».
10. **Marcha el 2.º** desde el móvil. **Debe salir** otro papel: «¡MARCHA EL 2.º!».
11. **En la mesa, «Cuenta».** **Debe salir** en la de la caja, con «Documento no válido como
    factura», y el móvil dice «La cuenta sale por la impresora «Caja»».
12. **Sin internet** (en el móvil): **modo avión**, abre otra mesa, pide y **Mandar**. Sale
    «Guardado en este aparato». Quita el modo avión: en unos segundos, «Conexión recuperada», y la
    comanda sale en cocina **una vez**.
13. **Al acabar**: si tu amigo no va a seguir probándolo, quita las dos impresoras en ⚙ ›
    Impresoras y cajón y cierra el programa.

**Si algo no sale así**, haz una foto o una captura con el número del paso y pásamela. No toques nada
de sus aparatos para arreglarlo.

## Si algo no sale

- **«Buscar impresoras» no encuentra la del cable**: mira que tu portátil esté en el mismo wifi que
  su TPV. Si la impresora va por cable directo al PC de su TPV (sin pasar por el router), Estook no
  la ve desde tu portátil: es de ese PC. Apúntalo y pásamelo.
- **Sale la prueba pero no abre el cajón**: mira que el cable del cajón vaya a la impresora (al
  conector que pone «DK» o «Drawer»), no al PC. Si es una **Star**, puede estar en su modo propio:
  apúntame el modelo exacto (la pegatina de debajo) y lo miro.
- **Al día siguiente no responde**: su router le ha dado **otra dirección**. **Buscar impresoras**
  otra vez y volver a darla de alta. Su TPV suele tenerlas con dirección fija; si es así, no pasará.

## Lo que aún no está

- **Impresoras por USB**: cuando un local la tenga (en Windows va por el controlador de cada marca, y
  se prueba con una de verdad).
- **La impresora de dentro del datáfono Android** (con Estook Pay): con T8, la app de Android.
