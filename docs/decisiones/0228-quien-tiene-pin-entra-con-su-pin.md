# 0228 · Quien tiene un PIN entra con su PIN, y la contraseña nueva

**Fecha:** 26 de diciembre de 2026
**Estado:** **decidido por Richi** (26-dic) y construido en la rama `el-pin-la-contrasena-y-los-textos`. Sin migración: es la API y las apps.
**Cambia:** la [0200](0200-entrar-con-pin.md), sus apartados 2 y 5 (quién entra con PIN, y seis intentos). **Construye** el apartado 3 de la [0227](0227-sin-saldo-la-contrasena-y-el-si-a-las-maquetas.md).
**Pasos de Richi:** [entrar con el PIN de quien lleva un local](../pasos/pasos-del-pin-de-quien-lleva-un-local.md).

## 1 · Lo que pasaba

Una persona que es gerente en un local y jefe de sala en otro pidió entrar en Estook con su PIN. La pantalla decía
que le había llegado un código, y lo que le llegó fue un correo que la mandaba a una contraseña que no tenía. **No
podía entrar.** Solo entraban con PIN cuatro puestos, y tenían que serlo todos los suyos; y al darle el PIN, Estook
miraba solo el puesto que se le estaba dando y prometía algo que luego negaba.

## 2 · Cómo queda

**Todo el que tiene PIN y correo entra en Estook con su PIN.** Lo que cambia es cuándo se le pide el código:

| Quién                                                                                                | El código de su correo         |
| ---------------------------------------------------------------------------------------------------- | ------------------------------ |
| Camareros, cocineros, jefes de sala y jefes de cocina                                                | La primera vez en cada aparato |
| Quien tiene algún otro puesto en cualquier sitio: dueños, gerentes, area manager, RR. HH. y gestoría | **Cada vez** que inicia sesión |

- **Lo decide el servidor, con todos sus puestos de ese momento.** A quien ascienden hoy, hoy se le pide el código,
  aunque su móvil ya estuviera confirmado.
- **Un código sirve para un solo inicio de sesión.** También si se usa dos veces a la vez: entra una. Y sin usar,
  caduca a los diez minutos. Una app sin actualizar no se lo salta: guarda la llave, pero ya no abre nada.
- **«He olvidado mi PIN» les manda a todos** el enlace para sacar uno nuevo, de los locales donde trabajan.
- **Diez fallos y ese PIN deja de abrir Estook** (Richi: «en todos, límite de 10 veces»; antes, seis). Se saca otro, o
  se va a «He olvidado mi contraseña», que está al lado. **En el TPV y para fichar sigue valiendo**, como antes.
- **La contraseña y Google están siempre a la vista** en cada pantalla del PIN. A quien no tiene ningún PIN, su correo
  le dice «Todavía no tienes un PIN en Estook» y cómo entrar.
- **Fuera el correo «Entra en Estook con tu contraseña»**, y todo lo que se dice al dar un PIN, al invitar, en el alta y
  en Mi acceso cuenta lo que pasa de verdad.

**Lo demás de la seguridad sigue igual**: el código va antes que el PIN, los topes de correos, el segundo factor de
quien lo tenga y no decir nunca si un correo existe.

## 3 · La contraseña nueva (0227)

Más de 10 caracteres (desde 11), una mayúscula, un número y un símbolo. La regla está **una sola vez**, en
`packages/dominio/src/acceso.ts`: la comprueba el servidor y la enseña la pantalla. Las tildes y la Ñ son letras; el
espacio vale, pero no es un símbolo. Al empezar a escribir sale la lista, y cada requisito se marca al cumplirse, con su
marca y no solo con el color. Es una sola pieza (`CampoDeClaveNueva`) en los cinco sitios donde se pone una.

**Quien ya tiene contraseña entra igual.** La temporal de cinco palabras no cambia.

## 4 · Los textos y la web

Los del apartado 5 de [la propuesta](../centro-de-control-y-plan-de-gestion.md), en la app, en Estook TPV y en la web. Y
en el inicio de `estook.com`, debajo de los planes, **«Ver qué lleva cada plan»**, que abre la tabla de Precios justo en
su sitio. El carrusel no se ha tocado.

## 5 · Fogón, al primer toque en el iPhone

**La causa está encontrada y era la que se sospechaba.** La ventana de Fogón crece hacia arriba. El fichaje llegaba
un instante después de abrirla y la hacía crecer: «Pregúntale a Fogón» se movía 105 píxeles, y si pasaba entre
poner el dedo y levantarlo, el toque se perdía. Quién puede fichar lo sabe la app sin preguntar, así que **su sitio
está desde que se abre** y no se mueve nada. Si el fichaje no se puede leer, ahora lo dice y deja volver a
intentarlo; antes no salía nada.

**Y otro fallo que salió al probarlo**: después de salir de la cuenta, «Entrar con Google» a veces no estaba hasta
recargar. Una respuesta que llegaba tarde borraba lo que la pantalla de entrar acababa de pedir. Ahora, lo que se
preguntó con la sesión de antes no toca nada de la de ahora. Vale para Estook, Estook TPV y el admin.

**Y lo de una cadena**, que salió en [la auditoría](../auditorias/auditoria-2026-12-26-las-cuatro-del-cobro-al-pin.md): para
poner un sueldo o cerrar Estook en los aparatos de alguien, esa persona tiene que trabajar en un local de los que llevas.

## 6 · Lo que decidió la IA

1. **Diez fallos, y no seis.** El encargo decía seis en dos sitios y acababa con «en todos, límite de 10 veces». Se ha
   tomado lo último. En Estook TPV y para fichar no se bloquea a nadie por esto, como hasta hoy.
2. **El código sin usar dura diez minutos**, lo mismo que el del correo: si no, un móvil dejado a medias serviría mañana.
3. **El enlace de «He olvidado mi PIN» hace de código** esa vez: ya ha demostrado que el correo es suyo.
4. **Quien lleva toda la empresa** saca su PIN de cada local, seis como mucho en un correo, primero donde ya tiene uno.
5. **El teclado del PIN no dice a quién se le pedirá código**: la pantalla es la misma para todos, exista o no el
   correo. Lo explica debajo, para los dos casos.
6. **Textos distintos de la propuesta**, porque quedaban peor en su sitio: en el Panel, «Lo que se escapa» es **«Cambios
   de coste»** (ahí salen platos cuyo coste ha cambiado; en Almacén sí es «Género sin explicar»); «No he podido
   escucharte» es «No se ha oído bien. Escríbelo.»; y «Preguntas», en la web, es «Dudas», para no repetir la palabra.

## 7 · Lo que se miró (el efecto rebote)

Crear cuenta, Google, el segundo factor con el PIN, el enlace de la contraseña y el del PIN, cambiar el correo, «Mis
aparatos», «Cerrar Estook en sus aparatos» (0226), retirar el acceso, invitar y el alta, el admin, la demostración, la
puerta de Estook TPV y el PIN para fichar; y, por el cambio de «la sesión de antes», entrar y salir en las tres apps. **Una app sin actualizar** con la API nueva pide otro código y sigue; **una
app nueva** con la API de antes entra como antes. No hay migración que esperar.

## 8 · Cómo se prueba

`base-de-datos/pruebas/entrar-con-pin.prueba.ts` (contra el código de antes fallaban 17), `acceso.prueba.ts`,
`pruebas/e2e/entrar-con-pin.spec.ts` y `la-contrasena-nueva.spec.ts`, en ordenador y en móvil, y en `pantalla.spec.ts`,
«se abre al primer toque, aunque el fichaje llegue con el dedo puesto»
(también en Safari de móvil). En `el-area-manager-solo-lo-suyo.prueba.ts`, lo de la cadena; en `juntar.prueba.ts`, lo de la
sesión de antes.
