# 0250 · El cliente que se va del todo y vuelve

**29 de diciembre de 2026.** Lo pidió Richi ([0248](0248-la-comision-y-los-pagos.md), apartado 7, punto 3), con lo que dice la ley en [lo investigado, I3](../legal/lo-investigado.md). **Migración 0209 y la API.**

## 1 · Las reglas

| Qué pasa                                           | Su código                       | Su vendedor                                                                  |
| -------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------- |
| **Se va y vuelve, y su vendedor sigue**            | Caduca: vuelve al precio normal | Sigue siendo suyo, y gana por el mes que le toca                             |
| **Se va y vuelve, y su vendedor está de baja**     | Caduca                          | Vuelve sin vendedor, aunque a ese le quedaran meses por cobrar               |
| **Pasa a la Pausa y vuelve**                       | No caduca                       | Sigue siendo suyo: en la Pausa gana su parte de los 9 €. La Pausa no es irse |
| **Deja de pagar y se pone al día, sin cancelarse** | No caduca                       | Sigue siendo suyo                                                            |

**Un ejemplo.** Un bar llegó con Ana en enero, se fue en mayo y vuelve en septiembre. Si Ana sigue, en septiembre es su mes 9 y gana lo que le toque en el mes 9. Si Ana se dio de baja en junio, con 24 meses por cobrar, ese bar ya no es suyo: sigue ganando con los demás, pero no con él.

**El código ya caducaba**: el descuento es solo del primer pago (0247). Ahora lo vigila una prueba.

## 2 · Cómo se sabe que ha vuelto

Al irse del todo, su suscripción de Stripe se acaba; al volver, Stripe hace otra. En ese momento la base mira si su vendedor está de baja. El vendedor deja de contar **desde que empieza la suscripción nueva**, así que su primer cobro ya no es suyo. **Lo que ganó con la de antes y los meses cerrados no se tocan.**

## 3 · Lo que decidió la IA

1. **La ficha del cliente lo dice** en «Cómo llegó»: qué día volvió y quién lo trajo. Sin eso, un cliente que fue de Ana saldría sin vendedor y sin explicación.
2. **Si vuelve y Richi quiere dárselo a otro**, se hace como siempre, con «Poner el vendedor» y su motivo.
3. **En Clientes pasa a «De la web»**, que son los que no tienen vendedor.
4. **No sale en la Auditoría**, porque no lo hace ningún administrador: lo hace Estook solo.

## 4 · El efecto rebote, mirado

- **La cuenta de las comisiones** no cambia: ya miraba quién lo había traído el día de cada cobro.
- **Un código de una sola vez** que usó quien vuelve no vuelve a valer: es de un vendedor de baja, y los suyos no valen.
- **Un aviso de Stripe repetido o que llega tarde** no hace nada la segunda vez.
- **La API antes que la migración**: se vuelve y se paga como hoy, y el cliente conserva su vendedor.
- **Pasar de la tarjeta de prueba a pagar de verdad** no es volver.

## 5 · Lo que queda dudoso

La ley obliga a pagar comisión por lo que se cierre con quien el vendedor trajo **mientras dure su contrato**; por eso, si sigue, el cliente es suyo. Con el contrato acabado, solo por lo cerrado en los tres meses siguientes que se deba a su trabajo (art. 13). **Lo confirma un asesor al ver el contrato**, antes del primer pago a un vendedor.
