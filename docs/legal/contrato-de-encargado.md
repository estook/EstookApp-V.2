# El contrato de datos · de dónde sale cada cláusula

> **El texto que vale está en la web**: [estook.com/contrato-de-datos](https://estook.com/contrato-de-datos/), escrito en `apps/web/src/ContratoDeDatos.tsx`. Es el **contrato de encargado del tratamiento** que pide el artículo 28.3 del RGPD. Hasta el 1-ene-2027 aquí había un borrador con huecos; desde la [0274](../decisiones/0274-las-condiciones-y-el-camino-nuevo.md) está entero, se acepta con la casilla del alta y aquí queda **el porqué**.
>
> **Lo ha escrito la IA y no es asesoramiento**: lo revisa Richi y, antes del primer cliente que pague, un profesional (pregunta C1 de [las preguntas](preguntas-al-asesor.md)).

## 1 · Qué pide la ley, y dónde está

| Lo que pide                                                                      | Dónde                                |
| -------------------------------------------------------------------------------- | ------------------------------------ |
| Objeto, duración, naturaleza, fin, tipo de datos y de personas (RGPD, art. 28.3) | Cláusula 2                           |
| Seguir instrucciones escritas, y avisar si una va contra la ley (28.3.a)         | 3                                    |
| Confidencialidad (28.3.b)                                                        | 3                                    |
| Seguridad (28.3.c y 32)                                                          | 7                                    |
| Otros encargados: permiso general, aviso y poder oponerse (28.2 y 28.4)          | 6                                    |
| Ayudar con los derechos de las personas (28.3.e)                                 | 3                                    |
| Ayudar con la seguridad, las brechas y las evaluaciones (28.3.f)                 | 3 y 9                                |
| Devolver o borrar al acabar (28.3.g; Ley Orgánica 3/2018, art. 33)               | 10                                   |
| Dejar que se compruebe (28.3.h)                                                  | 11                                   |
| Datos fuera de Europa (44 a 49)                                                  | 6 y 8                                |
| Poder irse con los datos (Reglamento 2023/2854, arts. 23 a 31)                   | 10, y el punto 13 de las condiciones |

## 2 · Las decisiones que lleva dentro

- **48 horas para avisar de un fallo de seguridad.** La ley dice «sin dilación indebida» (art. 33.2) y el local tiene 72 horas para avisar a la Agencia: le quedan 24. Supabase se da el mismo plazo con nosotros.
- **30 días de aviso al cambiar de proveedor**, y quien se oponga con razón se va sin coste.
- **Las facturas se guardan seis años aunque se vaya**, pero **porque el cliente nos lo encarga**. Cuando hay una ley que obliga a conservar, los datos se devuelven al responsable, que es quien los tiene que guardar (Ley Orgánica 3/2018, art. 33.3). Por eso el contrato lo pone como un encargo suyo y le dice que guarde también su copia.
- **Las cifras sumadas, sin nombres.** Quien usa los datos para lo suyo pasa a ser responsable (art. 33.2 de la misma ley): solo se autoriza lo que no permite reconocer a nadie, tampoco al local.
- **La ubicación, los metros y no el sitio**, y nadie está obligado a darla. Comprobado en el código: quien dice que no, ficha igual (`apps/app/src/ganchos/usarFichar.ts`).
- **Google, Tapaya, Uber y Glovo no son subencargados**: los conecta el restaurante y responden por su cuenta. Google Maps Platform publica sus condiciones de datos como responsable, y Tapaya dice que trata los datos del cobro por cuenta de la entidad que paga.

## 3 · Lo que se corrigió al escribirlo

**La política de privacidad decía que Fogón no recibe nombres de personas. No era verdad del todo**: al leer un contrato o unas nóminas, el papel entero va a Anthropic, con el nombre, el DNI y el sueldo (`la-ficha.ts` y `las-nominas.ts`). Ya lo dicen los dos textos. Siempre lo elige alguien del local, y se puede rellenar a mano.

**La lista de empresas vive en un solo sitio** (`apps/web/src/losProveedores.ts`) y de ahí salen el contrato y la privacidad. Una prueba avisa si el servidor empieza a hablar con una empresa que no está.

## 4 · Lo que hoy promete y todavía no hace la aplicación

**Tiene que existir antes del primer cliente que pague.** Hasta entonces se haría a mano.

| Lo que dice                      | Cómo está                                                                                                                                                          | Dónde va                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Llevárselo todo                  | Se descarga por partes. No hay un botón que lo saque entero                                                                                                        | [El camino](../MAPA-de-modulos.md), fila 4 (M39)                       |
| Borrar a los 60 días             | Nada se borra solo, salvo lo que dice [la tabla de plazos](conservacion-de-datos.md)                                                                               | Lo mismo                                                               |
| Un contrato con cada proveedor   | El de Verifacti, el de Anthropic y el de Resend van dentro de sus condiciones. **Falta mirar en la cuenta de Estook** los de Supabase, Cloudflare, Sentry y GitHub | [La lista de pendientes](../lo-que-queda-para-el-final.md), apartado 4 |
| El papel para informar al equipo | [Está escrito](informacion-para-el-equipo.md) y no sale en la aplicación                                                                                           | Fila 1 del camino (M35)                                                |

## 5 · Lo que tiene que mirar el profesional

1. Si los metros al local y las nóminas piden una evaluación de impacto, y quién la hace (C5).
2. Si mandar contratos y nóminas a una IA necesita algo más que decirlo: una nómina puede llevar una cuota sindical o una baja (RGPD, art. 9).
3. La garantía de cada proveedor de fuera (C2), con lo leído en [lo investigado](lo-investigado.md), L3.
4. Si los avisos al móvil, que pasan cifrados por Google, Apple, Mozilla o Microsoft, cuentan como subencargo. No están en la lista.
5. Si Estook necesita delegado de protección de datos (C4).
