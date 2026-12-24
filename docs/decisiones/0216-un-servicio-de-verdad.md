# 0216 · Un servicio de verdad

**Fecha**: 24-dic-2026 · **Estado**: construido · **Con las migraciones 0186 y 0187, la API y la caja para Windows 1.13.0**

Sale de la parte 4 de la auditoría a fondo, Un servicio de verdad ([su informe](../auditorias/auditoria-2026-12-24-parte-4-un-servicio-de-verdad.md)). No cambia ninguna pantalla ni ninguna regla aprobada: hace que se cumplan también con dos personas a la vez, sin internet, con la impresora apagada y con la cocina en papel.

## 1 · Las reglas

- **Lo que se hace a la vez en una mesa va de uno en uno.** Quitar, cambiar, devolver, servir, tachar y destachar toman la cuenta antes de mirarla, como ya hacían mandar y marchar ([0215](0215-mandar-y-marchar-al-momento.md)). Abrir y cambiar de mesa toman la mesa del plano; aceptar un pedido de Uber o Glovo, el pedido.
- **La misma mesa abierta en dos aparatos sin internet es una mesa.** Lo del segundo que sube pasa a la que ya está abierta. Lo que cobró sube como el cobro de sus platos, por el mismo importe, y no libera la mesa.
- **La comanda no se da por perdida.** Con la impresora apagada se prueba durante tres horas, y la sala lo ve; al encenderla, sale. Pasadas, no: la de anoche no sale por la mañana.
- **La que ya salió no sale otra vez** si se corta internet al apuntarla (la caja 1.13.0).
- **Lo que espera una impresora no deja sin sitio a las demás.**
- **Con la cocina en papel, lo que se pone en marcha saca su «¡MARCHA!»**, también con «sacadlo todo» y al juntar mesas.
- **La alergia de un pedido de Uber o Glovo llega siempre entera**, y la nota general del pedido, también.
- **Un cobro que espera a otro aparato no para a la cocina.** Detrás de él van el dinero de la caja y lo de su mesa; lo demás sigue ([0157](0157-m20c-2-cobrar-sin-internet.md): su orden no cambia).
- **Si una lectura falla, su pantalla lo dice.** Ninguna se queda «Cargando», ni dice que la carta está vacía cuando no se ha podido leer.
- **El menú del día va con la jornada**, no con las doce de la noche, también en la carta online.

## 2 · Dónde vive

- **En la base**: la **0186** (las notas de un pedido, hasta 1.000 letras) y la **0187** (la cola de las impresoras).
- **En la API**: `sala.ts` (`laCuentaAbierta`, `bloquearLaMesaDelPlano`), `la-nota-del-reparto.ts`, `comandos/uber-eats.ts` (`yaLoTeniaAceptado`) y `menus.ts` (`hoyEnElLocal`).
- **En el TPV**: `sinInternet/enLaMesaDeOtro.ts`, `sinInternet/laCola.ts` (`tieneQueIrDetras`) e `inicio/CargandoOFallo.tsx`.
- **En la caja**: `la-cola.ts` (lo impreso sin apuntar).
- **Las pruebas**: `un-servicio-revuelto.prueba.ts` (un servicio al azar, con sus cuentas), `si-falla-una-parte.spec.ts`, la de la misma mesa en `sin-internet.spec.ts`, y `pnpm bd:envios`, en GitHub, con dos aparatos a la vez.

## 3 · El efecto rebote, mirado

En [el informe](../auditorias/auditoria-2026-12-24-parte-4-un-servicio-de-verdad.md), apartado 4.

## 4 · Lo que decidió la IA

- **Tres horas** para la comanda que no sale: lo que dura un servicio. La cuenta, el ticket y la prueba siguen con sus cinco intentos: quien los pide está delante y los pide otra vez.
- **Al juntar dos cuentas hechas sin internet, lo cobrado no libera la mesa**: puede quedar gente sentada con lo del otro. La libera la sala.
- **Un cobro sin internet con descuento no se pasa a la otra cuenta**: se queda en «Por subir» con su motivo.
- **Si se pierde la respuesta de Uber al aceptar, se le pregunta** cómo quedó, con sus estados oficiales ([0183](0183-m29-1-2-uber-eats-los-pedidos.md)). Con Glovo no: sus respuestas a eso no están comprobadas.
- **Marcar servido, quitar o cambiar un plato y pedir la cuenta** ya no esperan a releer la sala entera. Siguen esperando el sí de Estook.

## 5 · Lo que queda

- **Lo que decide Richi**, en [el informe](../auditorias/auditoria-2026-12-24-parte-4-un-servicio-de-verdad.md), apartado 5.
- **La prueba con aparatos**: [la 105](../pasos/pasos-de-un-servicio-de-verdad.md).
