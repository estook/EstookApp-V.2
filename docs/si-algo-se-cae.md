# Si algo se cae

> **El plan de caídas** ([0219](decisiones/0219-legal-caidas-y-codigo.md)): qué pasa solo, qué hace el local y qué hace Estook. Lo que está **probado** tiene su prueba; lo que no, lo dice.

## Lo primero, siempre

1. **¿Es Estook o es un local?** Abre `estook.com/tpv/` en otro sitio. Si va, es el internet o el aparato de ese local.
2. **¿Qué parte es?** En el navegador, la dirección de la API seguida de `/salud/entera`: dice `api`, `base` y `reloj`, cada uno `true` o `false`. Si no contesta nada, es la API o Supabase entero.
3. **¿Es de fuera?** [Supabase](https://status.supabase.com), [GitHub](https://www.githubstatus.com), [Stripe](https://status.stripe.com).
4. **Nunca se borran los datos del navegador del TPV** ni se desvincula un aparato en plena caída: ahí está lo que falta por subir.

## Qué pasa en cada caso

| Se cae…                            | En el local                                                                                                                                                                                    | Qué hace el local                                                                  | Qué hacemos nosotros                             | Probado                          |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------ | -------------------------------- |
| **El internet del local**          | El TPV sigue: abre mesas, pide, manda y entra quien ya entró ese día. Con la caja para Windows, además, la cocina recibe por el wifi y se cobra con justificante; al volver, sube todo una vez | Nada. Cobrar, en la caja. No cambiar la nota ni la mesa de algo ya mandado: espera | Nada                                             | Sí, en cada PR                   |
| **La API o la base de Estook**     | Lo mismo que sin internet, desde la 0219. Antes cada cosa salía en rojo y no se guardaba                                                                                                       | Lo mismo. La franja dice «Estook no responde» (0220): el router no se toca         | «La API o la base», abajo                        | Sí, desde hoy                    |
| **La luz**                         | Los móviles y tabletas siguen con su batería y sus datos. La caja y las impresoras, no. Al volver, la caja abre sola y saca lo que quedó por imprimir, hasta tres horas después                | Tomar nota en un móvil; al volver la luz, encender la caja y mirar «Por subir»     | Nada                                             | En parte: sin una caja de verdad |
| **La caja para Windows**           | Los demás aparatos siguen con internet. Sin papel ni cajón                                                                                                                                     | Cobrar desde otro aparato; la cocina, por pantalla                                 | Volver a la caja anterior, abajo                 | En parte                         |
| **Una impresora**                  | Su cola espera tres horas; las demás imprimen (0218)                                                                                                                                           | Encenderla. Sale lo pendiente, en su orden                                         | Nada                                             | Sí, sin aparato de verdad        |
| **Verifacti o la AEAT**            | Se cobra igual y hay papel a los tres segundos (0214). El registro se manda después                                                                                                            | Nada                                                                               | Mirar en el admin que la cola baja               | Sí                               |
| **Tapaya, el banco o el datáfono** | No se puede cobrar con tarjeta por Estook                                                                                                                                                      | Efectivo, o el datáfono suelto, y apuntarlo como tarjeta                           | Avisar a Tapaya                                  | Sí, con Tapaya de mentira        |
| **Uber Eats o Glovo**              | No entran pedidos nuevos; los de dentro siguen                                                                                                                                                 | Su tablet, si la tienen                                                            | Nada: vuelve solo                                | Sí, con ellos de mentira         |
| **Stripe**                         | Nada. Solo afecta a contratar o cambiar de plan                                                                                                                                                | Probar más tarde                                                                   | Nada                                             | Sí                               |
| **El correo (Resend)**             | No llegan códigos, invitaciones ni contraseñas nuevas. A quien ya entró no le afecta                                                                                                           | Entrar con su PIN en el TPV                                                        | Mirar `resend.com`; el fallo sale en Sentry      | Sí                               |
| **Google**                         | No se busca el local ni se entra con Google                                                                                                                                                    | Entrar con correo y contraseña                                                     | Nada                                             | Sí                               |
| **Fogón (Anthropic)**              | Fogón dice que no puede. Lo demás, igual                                                                                                                                                       | A mano                                                                             | Nada                                             | Sí                               |
| **GitHub (la web y las apps)**     | Quien ya tiene abierta la app o el TPV sigue. Uno nuevo no abre                                                                                                                                | No cerrar la sesión ni reinstalar                                                  | Esperar. La mudanza a Cloudflare (M27) lo separa | No                               |

**A los servicios de fuera se les espera un tiempo máximo**: de 8 a 30 segundos según cuál (8 al emitir con Verifacti, 10 al correo y a Google, 20 a Stripe), y hasta 110 a Fogón cuando busca en internet. Una petición nueva sin tiempo máximo no pasa las pruebas.

## La API o la base

1. **Si empezó justo después de desplegar**: volver a la versión de antes. GitHub → Actions → «Desplegar la API» → la vuelta buena **anterior** (en verde) → **Re-run all jobs**. Vuelve a poner aquel código, en un minuto. GitHub deja repetir una vuelta durante 30 días; más atrás, un pull request que deshaga el cambio.
2. **La migración no se deshace** para volver atrás: la API de antes funciona con la base ya cambiada (comprobado el 25-dic con la 0188). `.revertir.sql` es el último recurso: quita columnas, y con ellas lo guardado.
3. **Si no se ha tocado nada**: mirar el estado de Supabase y, en su panel, si la base está en pausa o llena.
4. **Si se han perdido o estropeado datos**: [las copias de seguridad](copias-de-seguridad.md). Primero en una base aparte.

## Volver a la caja para Windows anterior

En GitHub → Releases → la versión anterior → su instalador, encima de la que hay. **Antes, que «Por subir» esté a cero.** La caja no baja de versión sola.

## Lo que se pierde en el peor caso

- **Hoy**: hasta **siete días** de datos, porque la copia es semanal. Recuperarla lleva unos segundos; ponerla en un proyecto nuevo de Supabase, con sus secretos, **no se ha cronometrado**: una o dos horas es una estimación.
- **Con Supabase de pago** (condición 8 del Anexo; se paga antes del primer cliente, 0220): copia diaria y vuelta a un punto exacto.
