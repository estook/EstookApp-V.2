# 0210 · Quién fue, y topes que no dependen de la dirección

**Fecha**: 23-dic-2026 · **Estado**: construido · **Con la API y sin migración**

Sale de la segunda revisión de seguridad del servidor. Richi: «sí, adelante».

## 1 · Las reglas

- **La caja sin internet sigue igual para quien la usa.** Lo que se abre, se cierra o se saca a nombre de otra persona sube con lo que demuestra que fue ella: el PIN que tecleó, cifrado, o el turno que abrió con su PIN.
- **Si falta esa prueba, no se pierde nada**: espera en «Por subir» a que entre un encargado con su PIN, y entonces sube a nombre de quien lo hizo.
- **Cobrar no cambia**: lo cobrado sin internet sube siempre (0157).
- **A un buzón no le llegan más de cinco correos en una hora** sin que nadie haya demostrado que es suyo: «no hay cuenta», «ya tienes cuenta» y el código del alta. Se cuenta por destino.
- **Buscar una reserva por teléfono** tiene un tope de cien fallos por hora en cada restaurante. Quien abre el enlace de su correo ni lo gasta ni se para.

## 2 · Dónde vive

`estuvoDeVerdad`, en `servidor/aplicacion/comandos/caja.ts`; `laPruebaDe`, en `apps/tpv/src/sinInternet/subir.ts`; `leCabeOtroCorreo`, en `sin-haber-entrado.ts`; y `queElLocalAdmitaTelefonos`, en `reservas-web.ts`. Los números, en `packages/dominio`.

## 3 · El efecto rebote, mirado

- **Una caja abierta con la versión de antes** no manda la prueba: si dentro hay alguien que puede llevar la caja, sube como siempre; si no, espera a un encargado.
- **Si esa persona cambió su PIN** antes de volver internet, sube sin él y espera a un encargado.
- **Donde la caja la abren todos**, no se pide nada.
- **Un PIN cifrado vale una vez**, y uno que no es de nadie cuenta como fallo del aparato (0208).
- **La pantalla de «He olvidado mi contraseña»** dice lo mismo, llegue o no el correo.

## 4 · Lo que decidió la IA

- Los números: cinco correos por buzón y cien fallos por restaurante.
- Un tope por teléfono, que fue lo primero que propuso, no servía: quien prueba teléfonos usa cada uno una vez. Por eso cuenta los fallos del restaurante.
