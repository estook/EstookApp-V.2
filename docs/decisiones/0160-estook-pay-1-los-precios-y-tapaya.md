# 0160 · Estook Pay · 1 · Los precios nuevos, Cadena fuera y Tapaya para cobrar con tarjeta

**Fecha:** 2 de diciembre de 2026
**Estado:** los precios, construidos en la rama `estook-pay-1-los-precios`, **con la migración
0149**. El cobro con Tapaya (Estook Pay · 2) va después, con sus maquetas antes.
**Sigue:** la [0134](0134-estook-tpv-para-android-y-cobrar-en-el-aparato.md) (cobrar en el aparato),
la [0135](0135-r4-precios-ia-y-papeles.md) (los precios de antes) y la
[0146](0146-la-reorganizacion-del-11-nov.md), sección 4, que dejaba en estudio cobrar aparte el cobro
con tarjeta: **queda resuelto con el plan Pay**.
**Cambia:** el Manifiesto (32 y 33), el coste por local, el precio de Verifacti, las condiciones de
la web, la investigación del cobro (apartado 11 nuevo), el mapa y ESTADO.

Richi trajo el 2-dic su investigación (`SKD ESTOOK.md`): precios nuevos, el plan **Estook Pay** y
**Tapaya** para cobrar con tarjeta. La IA la comprobó con la documentación oficial de Tapaya (su
servidor MCP y su OpenAPI) y le dio el visto bueno. Richi contestó las dudas el mismo día.

## 1 · Los precios

| Plan         | Al mes, por local | Al año, por local | Qué es                                                                  |
| ------------ | ----------------- | ----------------- | ----------------------------------------------------------------------- |
| **Esencial** | 39 € + IVA        | 429 € + IVA       | Conecta tu TPV y usa la app de Estook (primero Ágora). **Próximamente** |
| **Pro**      | 69 € + IVA        | 759 € + IVA       | Estook y Estook TPV, cobrando con tu propio datáfono                    |
| **Pay**      | 79 € + IVA        | 869 € + IVA       | Todo lo de Pro, y cobras con tarjeta en el móvil o el TPV Android       |
| **Pausa**    | 9 € + IVA         | —                 | Solo lectura, hasta seis meses (0135, sin cambios)                      |

- **Desde tres locales, cada uno paga un 5 % menos, en cualquier plan.** Con dos, el precio normal.
  Tres locales en Pro: 3 × 65,55 € = 196,65 € + IVA al mes.
- **El anual pasa a once meses: un mes gratis**, no dos (Richi, 2-dic: «sino es demasiado»).
- **Aparatos y empleados ilimitados, sin permanencia**, y la facturación fiscal dentro de la cuota.
- **Estook no cobra comisión por los cobros: cero.** Estook gana solo con la cuota.
- **Esencial, próximamente** (Richi: «esta versión se va a quedar aún parada hasta que metamos los
  conectores»): se ve en la web y al registrarse, pero no se contrata. Quien ya lo tenía sigue con él.

## 2 · Cadena deja de ser un plan

El descuento del 5 % lo sustituye. **Las suscripciones que eran de Cadena pasan a Pro** (migración
0149), que es lo que eran: «todo lo de Pro para grupos». Lo que hacía falta a un grupo —la vista de
cadena, el catálogo maestro, las áreas— **no era del plan, es de tener varios locales**, y M24 ·
Cadena sigue en el Plan. Cadena a partir de 11 locales («desde 59 €») desaparece con el plan: **con
más de diez locales se habla con nosotros**, como antes.

## 3 · Tapaya, para cobrar con tarjeta

**Tapaya** (Tapaya s.r.o., Praga) es la elegida. Lo que importa, comprobado en su documentación:

- **Funciona en España**, en móviles Android con NFC y en TPV Android con impresora (la lista de
  aparatos de Richi es la suya). **En iPhone, no.**
- **En el aparato tiene que estar su app, «Tapaya Terminal».** Estook la abre para cobrar y recibe el
  resultado.
- **Cloud Accept**: Estook pide el cobro desde su servidor y Tapaya lo manda a un Android vinculado.
  Sirve para **la caja de Windows** y para **Estook TPV abierto en cualquier aparato**. También puede
  imprimir en el aparato vinculado.
- **El alta del local la hace Tapaya**: Estook le pide una invitación, el dueño pone sus datos
  fiscales, su IBAN y sus documentos en la página de Tapaya, y Tapaya avisa a Estook de cada paso.
- **Tapaya ingresa el dinero al local a los dos días** (su banco es Shift4). **Estook no toca el
  dinero.**

**Las comisiones las paga el bar a Tapaya, no Estook**, y Tapaya y su procesador **se las facturan
directamente al local**. Estook ni paga ni adelanta nada. **Dependen de la tarjeta** (la oferta de
precio del panel de Tapaya, en pruebas, 2-dic):

| Tarjeta                           | Lo que paga el bar por cobro |
| --------------------------------- | ---------------------------- |
| De particular, de España o Europa | 0,90 % + 0,10 €              |
| De particular, de fuera de Europa | 1,45 % + 0,20 €              |
| De empresa, de España o Europa    | 2,40 % + 0,10 €              |
| De empresa, de fuera de Europa    | 2,90 % + 0,20 €              |

Devolver y una tarjeta rechazada no cuestan nada; un contracargo (el cliente reclama a su banco),
entre 12,80 y 42,50. En el panel de pruebas salen en libras: los de euros se confirman al crear la
oferta de verdad. Un ticket de 12 € con tarjeta de particular le cuesta al bar unos 21 céntimos;
con una de empresa, unos 39. **En la oferta, la comisión de Estook («Your commission») va a cero.**

**Richi está negociando con Tapaya una tarifa más baja** (2-dic, con su director comercial).
Una oferta de precio con bares apuntados ya no se puede cambiar: **la de verdad se crea con lo que
se acuerde**, antes de dar de alta el primer bar real.

## 4 · La verificación de Tapaya (lo que contestó Richi)

Richi: **nada de cambios automáticos entre Pro y Pay ni prorrateos por la verificación.**

1. **Pay cuesta 79 € desde el primer día**, y se usa todo menos el cobro con tarjeta mientras Tapaya
   no aprueba la cuenta. Tapaya dice que suele tardar minutos, y casi siempre menos de 48 horas.
   Mientras, el local cobra con su datáfono, si tiene, o en efectivo.
2. **Estados, avisos y encendido automático**: Estook enseña en qué paso está la verificación, avisa
   en cada cambio y enciende el cobro con tarjeta solo cuando Tapaya lo aprueba (con sus avisos
   firmados, comprobados siempre contra su API).
3. **Si Tapaya lo rechaza del todo**, o el local no puede activar el cobro, elige: **pasar a Pro (69
   €), que le devuelvan parte de lo pagado, o cancelar.** La devolución (Richi, 2-dic):
   - **Si pasa a Pro**, se le devuelven **los 10 € + IVA por local** de diferencia del tiempo que pagó
     Pay sin poder cobrar con tarjeta.
   - **Si cancela**, se le devuelve **solo lo que no ha usado** del periodo pagado.

## 5 · La app de Android, más tarde

Richi propuso dejar la app nativa para cuando haya cosas nuevas. **De acuerdo**: con Cloud Accept,
Estook Pay sale sin ella. El cobro se pide desde el servidor y salta en la app de Tapaya del aparato.
**Uber Eats tampoco la necesita** (va de servidor a servidor). La app nativa (T8 · 1, M20D) se hará
cuando haga falta de verdad, y entonces solo cambia por dentro la forma de cobrar
(`ProveedorDatafono`, Anexo 10.7). **Si Cloud Accept no sirviera en el mismo aparato donde está
abierto Estook TPV, el plan B es esa app**, sin perder lo hecho.

## 6 · Lo que decidió la IA al construirlo

1. **Dos precios por plan en Stripe**, el normal y el de grupo (`estook-pro-mes-v4` y
   `estook-pro-mes-grupo-v4`), en vez de un precio por tramos: al cruzar los tres locales la API
   cambia de precio, como antes cambiaba de Pro a Cadena, y el importe de Stripe sigue saliendo del
   precio de cada local. Todos estrenan versión: Esencial la 3, Pro la 4, Pay la 1 y Pausa la 3.
2. **Pay también sale como «próximamente»** hasta que el cobro con Tapaya esté hecho (Estook Pay ·
   2): no se cobra por lo que todavía no existe. Hoy solo se contrata Pro.
3. **La Pausa también lleva el 5 %** desde tres locales: «en cualquier plan».
4. **Quien pagaba con un precio de antes** (Pro a 99 €) pasa al de hoy la próxima vez que cambie su
   plan o sus locales. Hoy solo hay pagos de prueba. Un precio de Cadena que quede en Stripe se lee
   como Pro.
5. **Pay tiene los mismos 500 créditos de Fogón que Pro**, y Estook TPV como Pro.
6. **Volver de la Pausa sin plan guardado vuelve a Pro**, el único que se contrata.
7. **El margen**: con Pro a 69 €, el peor caso (bar muy ocupado, todos sus créditos) deja un 51 %; un
   local normal, entre el 89 y el 94 %. **Pay deja 10 € más que Pro con el mismo coste**
   ([coste por local](../coste-por-local.md)).
8. **Las decisiones viejas no se reescriben**: la 0135 y las de antes siguen diciendo los precios de
   su día. Lo vigente —los maestros, el coste, la web y la app— ya solo dice estos.

## 7 · Lo que hay que confirmar con Tapaya antes de construir el cobro

- **Si Cloud Accept funciona en el mismo aparato** donde está abierto Estook TPV, y si Tapaya
  Terminal tiene que estar abierta o le basta con estar en segundo plano.
- **En el panel de Tapaya, los avisos de Cloud Accept (ECR) salen como «Coming soon»** (captura de
  Richi, 2-dic): no se da por hecho que ya funcionen.
- El importe del enlace directo a Tapaya Terminal, si va en céntimos.
- La certificación MPoC, que no tienen publicada.
- Encender los Sunmi sin Google (se pide a `developers@tapaya.com`).
- El alta de autónomos y sociedades españoles, y las condiciones para integradores.
- **La tarifa**, que Richi está negociando, y que la oferta de precio se pueda poner en euros.

**Ya preparado en el panel de Tapaya (2-dic)**: la clave de la API (`TAPAYA_CLAVE_SECRETA`) y los
avisos, con la dirección `https://efgtzujwjztihyiwgpwg.supabase.co/functions/v1/api/tapaya/aviso`,
todos los eventos de «In-store card payments» y «Merchants», y **«Send webhooks» apagado**; su
secreto, en `TAPAYA_SECRETO_DE_LOS_AVISOS`. **Estook Pay · 2 tiene que escuchar justo en
`/tapaya/aviso`**, y al desplegarlo se enciende «Send webhooks».

## 8 · Lo siguiente

1. **Estook Pay · 2**: maquetas de «Activar pagos con tarjeta» (con los estados de la verificación y
   el rechazo), «Configuración del dispositivo», la primera caja de Windows con Tapaya y la
   información de comisiones. Con el visto bueno de Richi, se construye detrás de
   `ProveedorDatafono`.
2. **Uber Eats** (M29).
3. **La app de Android**, más adelante.
