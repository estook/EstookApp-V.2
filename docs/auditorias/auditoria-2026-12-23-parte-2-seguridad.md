# La auditoría a fondo · Parte 2 · Seguridad

> **23 de diciembre de 2026.** La parte 2 de [la auditoría a fondo](la-auditoria-a-fondo.md). **El repositorio es público**: lo que esté sin arreglar no se cuenta aquí, solo se dice que existe. El detalle, en la carpeta
> privada de Richi. Todo contra la copia de pruebas; producción, solo mirada.

## En dos palabras

- **Entre empresas y entre locales, ningún dato cruzado**, lanzando las 649 operaciones de la API con los datos de otro.
- **Un arreglo urgente, en producción** desde el 23-dic: [la cuenta es de la persona](../decisiones/0207-la-cuenta-es-de-la-persona.md). Una empresa podía cambiar la contraseña de alguien que también trabajaba en otra, y valía para las dos.
- **Quien se va o cambia de puesto lo nota en la petición siguiente**, en la app y en la caja.
- **Una segunda tanda**, el mismo día y también en producción: [los topes de intentos](../decisiones/0208-los-topes-de-intentos.md) y lo que salió al seguir la guía de OWASP. Queda poco, para la mudanza, y varias cosas sin comprobar (apartado 4).

## 1 · Cómo se ha hecho

- **Regla a regla**: se lee la protección, se mira que se cumpla llamando a la API sin pasar por la pantalla, y se deja una prueba.
- **La batería entera**: 379 ficheros y 4.876 pruebas, con las cinco que lanzan toda la API contra lo de otro.
- **Como una persona**: seis puestos (gerente, camarera, cocinero, jefe de cocina, gerente de un local de una cadena y gestoría) por 17 pantallas cada uno, a 2560 × 1440.
- **Lo que no se ha hecho**: un ataque de principio a fin como el de una empresa especializada. La IA tiene límites para eso, y esto no lo sustituye (apartado 5).

## 2 · Lo que se ha comprobado

| Qué                                                         | Resultado                                                                                                         |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Otra empresa, con su sesión                                 | 323 operaciones contestan; **ninguna** da ni toca nada ajeno. 78 entradas no se supieron formar                   |
| Otro local de la misma cadena                               | 162 con su sesión y 55 desde su caja: **ninguna**                                                                 |
| Un aparato de otra empresa, y sin sesión                    | 55 y 3: **ninguna**                                                                                               |
| Lo que ve cada puesto                                       | Sueldos, DNI, nóminas, ventas, precios de compra y clientes, solo quien debe                                      |
| Un despido con la sesión abierta                            | Deja de valer en la petición siguiente, en la app y en la caja; su PIN se borra                                   |
| Bajar de puesto con la sesión abierta                       | Deja de poder lo de antes al momento                                                                              |
| Subirse de puesto                                           | Nadie da un puesto igual o mayor que el suyo, ni de toda la empresa sin serlo; tampoco al devolver un acceso      |
| El admin                                                    | Lo valida el servidor en cada petición, con segundo factor; una sesión de la app no lo abre                       |
| Avisos de Stripe, Verifacti, Tapaya, Uber, Glovo y el reloj | Sin su firma o su clave no tocan nada; uno repetido se aplica una vez                                             |
| El precio                                                   | Lo pone el servidor. Lo vendido sin internet a otro precio queda apuntado                                         |
| Ficheros                                                    | Se mira por dentro que sean lo que dicen, con su tamaño máximo; la ruta la pone el servidor                       |
| Textos con trampa e inyección                               | La app no pinta código de nadie, y ninguna consulta a la base se monta pegando texto                              |
| Claves                                                      | Ninguna de verdad en las webs publicadas ni en el historial de Git, buscando por la forma de las claves conocidas |
| La red del local                                            | Lo que se dicen los aparatos y la caja va cifrado con la clave de cada aparato; no contesta a uno de otro local   |
| Las copias                                                  | Las tres últimas, bien: cifradas y restauradas para comprobarlas                                                  |
| Las pantallas                                               | Una pantalla cerrada devuelve a su Panel. Nada se sale ni se corta a 2560 × 1440                                  |

## 3 · Lo que se ha encontrado

| N.º | Gravedad       | Qué                                                                                                                                                                            | Estado                                 |
| --- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| 1   | Urgente        | [La cuenta es de la persona](../decisiones/0207-la-cuenta-es-de-la-persona.md)                                                                                                 | Arreglado con su prueba, en producción |
| 2   | Medias y leves | [Los topes de intentos, y lo que quedaba](../decisiones/0208-los-topes-de-intentos.md)                                                                                         | Arreglado con su prueba, en producción |
| 2b  | P3             | Lo que espera a la mudanza o a una maqueta                                                                                                                                     | En la carpeta privada                  |
| 3   | P3             | **No es de seguridad**: la gestoría, o quien lleva varios locales, abre Chat o Mi ficha sin elegir local y lee «inténtalo en un momento». Tendría que decir que elija un local | Decide Richi                           |

## 4 · Lo que no se ha podido comprobar

- **Muchas peticiones a la vez**: los topes de intentos, comprobados con treinta a la vez en un PostgreSQL de verdad. Sin comprobar así, los descuentos y las pruebas gratis.
- **Cada puesto contra cada orden que cambia algo**: se ha hecho con quien ataca desde fuera y con las delicadas, no con los once puestos y las 470.
- **Engañar a Fogón con el modelo de verdad**: lo que se le manda ya va sin lo que esa persona no puede ver, y eso sí está probado.
- **Si alguien se cuela, que salte un aviso**: hay registro de lo hecho y avisos de fallos, pero no se ha probado un aviso de entrada rara.
- **La caja de Windows y un Android de verdad**: leído el código y pasadas sus pruebas, no atacadas en un aparato.
- **Las cuentas de Richi** (punto 2.32): la lista, en el apartado 7.

## 5 · Lo que se recomienda

**Lo ideal, que una empresa de seguridad la ataque de verdad** (un «test de intrusión»). Richi, 23-dic: ahora no hay dinero para eso. Mientras tanto, lo que no cuesta: pasar otra revisión con una herramienta distinta, repetirla antes de vender, y encender los avisos de GitHub. Con los primeros ingresos, se pide presupuesto. Hasta entonces, esto es una revisión seria, no un certificado.

## 6 · La segunda revisión, con el plugin Claude Security

El 23 de diciembre, solo leyendo el código, en este ordenador. **El servidor (342 ficheros), en su modo rápido**: un revisor lo lee y otros comprueban cada posible fallo. Se paró en el último paso, el resumen, para no gastar de más: lo encontrado estaba ya comprobado.

- **Nada crítico.** Cuatro fallos medios, arreglados con su prueba: [la misma regla en todas las puertas](../decisiones/0209-la-misma-regla-en-todas-las-puertas.md). **En producción** desde el 23-dic.
- **Lo que decidió Richi**, arreglado con su prueba: [quién fue, y topes que no dependen de la dirección](../decisiones/0210-quien-fue-y-topes-que-no-dependen-de-la-direccion.md), **en producción** desde el 23-dic; y [la caja de centro, con permiso](../decisiones/0211-la-caja-de-centro-con-permiso.md), **en producción** desde el 23-dic en la base y en la API. Falta publicar la caja para Windows 1.12.0, que es la que borra los PIN de su disco al quitarle el permiso.
- **Lo que queda**, en la carpeta privada.
- **La base de datos (396 ficheros, sin las pruebas), en modo rápido**, el mismo día y hasta el final: **nada crítico ni grave**. Cuatro cosas medias y una leve, sin arreglar todavía: el detalle, en la carpeta privada.
- **Sin pasar todavía**: las apps. Y la revisión a fondo, antes de vender.
- **Los avisos de Dependabot**, encendidos. Ninguno crítico en lo que usan los clientes.

## 7 · Las cuentas de Richi, para mirarlas él

En cada una: **la verificación en dos pasos encendida**, los códigos de respaldo guardados fuera del ordenador, y que no haya nadie más con acceso.

- [ ] Google (`estookapp@gmail.com`): es la llave de casi todas
- [ ] GitHub (los avisos de Dependabot, ya encendidos)
- [ ] Supabase
- [ ] Stripe
- [ ] Resend
- [ ] Donde está comprado el dominio
- [ ] Verifacti, Tapaya, Uber, Sentry, Cloudflare y la cuenta de la IA
- [ ] Renovar las claves de Google que pasaron por un chat

**Nunca se manda una clave por el chat.**
