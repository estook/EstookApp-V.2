# 0227 · Sin saldo, la contraseña y el sí a las maquetas

**26 de diciembre de 2026.** Lo que contestó Richi a las maquetas del Centro de control y del plan de gestión, y dos cosas que añade. **Decidido por Richi. Nada de esto está construido todavía**: se hace en este orden y va antes del APPCC. No se vuelve a preguntar.

## 1 · Las maquetas, aprobadas

Las del [Centro de control y del plan de gestión](../centro-de-control-y-plan-de-gestion.md), enteras, con esto:

- **Gestión, sin límite de personas.** La web ya promete «empleados sin límite» en todos los planes.
- **El carrusel de los planes se queda**, con sus colores y su movimiento, y Gestión entra como un plan más. Las láminas 3 y 4 lo quitaban: se rehacen con él.
- **En el inicio, debajo del carrusel, «Ver qué lleva cada plan»**, que abre la tabla «Qué lleva cada uno» de Precios. Hoy no hay ningún enlace que lleve a ella.
- **Gestión también se paga al año**: 164,89 € + IVA, once meses, como los demás.
- **Se llama «Gestión».**
- **Los textos del apartado 5 de la propuesta se cambian**, claros, directos y profesionales.

## 2 · Subir y bajar de plan: sin saldo a favor

Richi: «si pagas un año, te quedas un año, no hay reembolso». Hoy, a quien baja, lo que le sobra le queda como saldo en Stripe ([0223](0223-stripe-cobra-al-momento.md), apartado 2). **Eso se quita.** Una sola regla, igual al mes que al año:

| Qué hace el cliente                                    | Cuándo entra                     | Qué paga                                                                               |
| ------------------------------------------------------ | -------------------------------- | -------------------------------------------------------------------------------------- |
| **Sube**: un plan mayor o un local más                 | Al momento                       | Hoy, la diferencia de lo que queda de su mes o de su año. Se renueva el día de siempre |
| **Pasa de pagar al mes a pagar al año**                | Al momento                       | Hoy, el año menos lo que le quedaba del mes. Su año empieza hoy                        |
| **Baja**: un plan menor, un local menos o de año a mes | Al acabar lo que ya tiene pagado | Hoy, nada. Sigue con todo lo suyo hasta ese día, y después paga lo nuevo               |
| **Se da de baja**                                      | Al acabar lo que ya tiene pagado | Nada más. **Lo pagado no se devuelve**                                                 |
| **Pasa a la Pausa**                                    | Al acabar lo que ya tiene pagado | Hoy, nada. Los seis meses cuentan desde que empieza                                    |
| **Vuelve de la Pausa**                                 | Al momento                       | Hoy, la diferencia                                                                     |

**Un ejemplo.** Marta paga Pro al año en enero, 759 € + IVA. En marzo pide pagar al mes. Sigue con Pro hasta enero y ese día empieza a pagar 69 € + IVA al mes. No sobra dinero.

**Lo que hay que respetar al construirlo:**

- **Lo que está pedido se ve y se puede deshacer** hasta ese día: «El 12 de enero pasas a pagar al mes».
- **Quien paga al año sube dentro de su año.** De Gestión al año a Pro al mes, a mitad de año, dejaría dinero sobrando: puede pasar a Pro al año hoy, o a Pro al mes cuando acabe.
- **Subir con una bajada o una baja pedida** la anula, y la pantalla lo dice antes de confirmar.
- **El reloj de la noche** nunca baja la cuota, y sumar un local se cobra ese día.
- **Los días gratis** siguen igual: se cambia de plan sin pagar hasta que acaben.
- **Un cobro repetido o equivocado sí se devuelve**: «no hay reembolso» es de quien cambia de idea, no de un error de Estook.
- Se dice **antes de pagar**, en las condiciones y en las preguntas de la web.

**Es lo habitual**: [Metricool](https://help.metricool.com/es/how-to-manage-my-plan-in-metricool-uhija) y [MailerLite](https://www.mailerlite.com/es/help/plan-and-billing) también esperan al final del año pagado para bajar (mirado el 26-dic).

**Cambia**: la [0223](0223-stripe-cobra-al-momento.md), en el saldo a favor y en que la subida de quien paga al mes esperase a la siguiente factura; y la [0135](0135-r4-precios-ia-y-papeles.md), en que la Pausa empezara al momento.

## 3 · La contraseña

**Al crear la cuenta y siempre que se pone una nueva** (cambiarla, recuperarla y la del admin):

- **Más de 10 caracteres** (desde 11), **una mayúscula, un número y un símbolo**. Lo decide el servidor, y la pantalla lo enseña.
- **Fuera «Una frase que recuerdes vale más que un símbolo raro»**, en los cinco sitios donde sale y en el mensaje del servidor.
- **La lista de lo que falta sale al empezar a escribir**, y cada punto se marca al cumplirlo.
- **Quien ya tiene contraseña entra igual**: solo se le pide al poner otra. **La temporal** que da un encargado, cinco palabras que se dictan, no cambia: solo sirve para entrar la primera vez y poner la propia.
- Siguen sin valer las de siempre y un carácter repetido.

## 4 · Lo que decidió la IA

- Aplicar a la Pausa la misma regla: si empezara al momento, volvería a sobrar dinero.
- Cobrar la diferencia al momento también a quien paga al mes, para que haya una sola regla.
- Que la contraseña temporal no cambie.
