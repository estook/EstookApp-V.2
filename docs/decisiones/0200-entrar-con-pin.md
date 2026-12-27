# 0200 · Entrar en Estook con PIN: la plantilla entra con su correo y su PIN, con un código la primera vez y seis intentos

**Fecha:** 19 y 20 de diciembre de 2026
**Estado:** la maqueta, **aprobada por Richi** (19-dic), y construido en la rama `entrar-con-pin`, con la migración 0173.
**La cambia:** la [0228](0228-quien-tiene-pin-entra-con-su-pin.md) (26-dic): entra con PIN todo el que tiene uno, y son diez intentos.
**Cambia:** la [0109](0109-el-pin-y-la-contrasena.md), que decía que el PIN era solo para los aparatos del local. **Lo demás de la 0109 sigue**: el enlace al correo, el PIN único por local y que no se pueda volver a ver.
**Viene de:** la [0199](0199-la-lista-del-19-dic.md), la lista del 19-dic. Va delante de su parte 3.
**Maqueta:** [entrar-con-pin.html](../maquetas/entrar-con-pin.html).

## 1 · Lo que pidió Richi

Un camarero al que su gerente une a Estook tiene que entrar fácil: **su correo, siempre, y después su PIN o su
contraseña**. Google se queda. Lo demás, igual que estaba. Y al ver la maqueta:

- **los botones de PIN y Contraseña, pequeños**: «el cuadrado es típico de IA»;
- **seis intentos como mucho**: después, un PIN nuevo por correo. «Piensa en la seguridad»;
- **textos serios**: «PIN incorrecto», nunca «Ese no es».

**En Estook TPV no cambia nada**: allí el aparato ya lo ha vinculado el dueño o el gerente, y el PIN solo dice
quién lo está usando.

## 2 · Cómo queda

1. **La primera vez**: correo → **PIN** → un código de seis cifras que llega a su correo → su PIN → dentro.
2. **Las demás, en ese aparato**: «Hola, Sara», y su PIN. Estook se acuerda de cómo entró la última vez, también
   con contraseña o con Google. «No soy Sara» empieza de cero.
3. **Se le ha olvidado**: «He olvidado mi PIN» manda un correo con un botón; al pulsarlo sale su PIN nuevo y
   **«Entrar ya»**. Con la contraseña, igual que antes y en el mismo sitio.
4. **Seis fallos seguidos**: «PIN bloqueado», y un solo botón: «Sacar un PIN nuevo».

**Entran con PIN** camareros, cocineros, jefes de sala y jefes de cocina. **Con contraseña o con Google**, dueños,
gerentes, recursos humanos y la gestoría: ven el dinero y los datos de los demás.

## 3 · La seguridad

Un PIN son seis cifras tecleadas delante de los compañeros. Solo, no basta para una página abierta a todo internet:

- **El código va antes que el PIN.** Sin abrir el correo de esa persona no se puede probar ni un PIN, ni
  bloquearle el suyo a nadie desde fuera.
- **Los seis fallos se cuentan aparte de los del local.** Si a alguien se le bloquea Estook, en el TPV y para
  fichar su PIN sigue valiendo: en servicio no se para a nadie.
- **Un PIN nuevo desbloquea**, lo saque quien lo saque: el correo, Mi acceso o Equipo. Lo hace la base.
- **El código** vale diez minutos, una vez y con cinco intentos. Cinco por hora a una persona; treinta por hora
  desde una dirección, porque en un local entran todos por la misma wifi.
- **El aparato se recuerda 90 días** desde la última vez. Se olvida al cerrar su sesión desde «Mis aparatos», al
  cambiar la contraseña y al retirar el acceso. Salir uno mismo no lo olvida.
- **Nunca se dice si un correo existe.** La pantalla es la misma; a quien no puede entrar con PIN le llega un
  correo que se lo explica. Y los fallos de contraseña de un correo sin cuenta se cuentan como los demás: antes,
  «demasiados intentos» solo salía a los que existían.
- **El segundo factor** se sigue pidiendo a quien lo tenga.

## 4 · Si el correo deja de salir, se sabe

**Del 14 al 19-dic Estook no mandó ni un correo y nadie lo supo.** Resend había dejado de dar por verificado
`estook.com`, y el fallo solo estaba en el registro. Desde aquí, el reloj avisa **al móvil de quien administra
Estook**, una vez al día mientras siga, y la pantalla dice que ahora mismo no se puede mandar el correo, en vez de
«todavía no está disponible».

**Sin correo no hay código**: hasta que Resend vuelva a verificar el dominio, esto no se despliega.

## 5 · Lo que decidió la IA

1. **Basta con ser gerente en un sitio para no entrar con PIN en ninguno**: si no, se entraría al local que lleva
   por la puerta floja.
2. **El PIN de cualquiera de sus locales vale**, y entra en el local de ese PIN.
3. **Un correo, un enlace por cada local**: cada uno tiene su PIN.
4. **Antes de enseñar el PIN nuevo hay que pulsar «Ver mi PIN nuevo»**: los antivirus de algunos correos abren los
   enlaces solos y lo gastarían (como en la 0109). No estaba en la maqueta.
5. **«Mandarme otro» espera 60 segundos**, con la cuenta atrás a la vista.
6. **«PIN incorrecto. Te quedan 3 intentos.» se queda mientras se teclea el siguiente**: si se quitara, el teclado
   se movería bajo el dedo.
7. **Con Intro en el correo se va a la contraseña**, que es lo que ya hacían los navegadores y los gestores.
8. **«en este móvil», «en esta tablet» o «en este ordenador»**, según el aparato; y menos chispas en la franja de
   arriba del móvil, donde tapaban el logo.

## 6 · Lo que se miró (el efecto rebote)

Crear cuenta, Google, el segundo factor, el enlace de la contraseña y el del PIN, «Mis aparatos», cambiar el correo,
retirar el acceso, invitar y el alta, el admin (que usa la misma entrada), la demostración y Estook TPV. La API
funciona antes de la migración: sin la 0173, la contraseña y Google entran como siempre.

## 7 · Cómo se prueba

`entrar-con-pin.prueba.ts`, en el dominio y en la base; `laUltimaVez.prueba.ts`; y
`pruebas/e2e/entrar-con-pin.spec.ts`, el camino entero en ordenador y en móvil: el código, los seis fallos, el PIN
nuevo, «Entrar ya» y volver. Los pasos de Richi, en [entrar con PIN](../pasos/pasos-de-entrar-con-pin.md).
