# 0272 · Los Ajustes nuevos, construidos

**1 de enero de 2027. Aprobada por Richi, con cambios** («me gusta la maqueta», «ponte con ello»). Es el bloque 3 de [la pausa](0270-la-pausa-del-1-ene.md): construye la propuesta de la [0271](0271-los-ajustes-nuevos-la-propuesta.md) con [su maqueta](../maquetas/los-ajustes-nuevos.html), ya retocada. Lleva **migración (la 0217)** y **la API**.

## 1 · Lo que contestó Richi

| La pregunta                     | Lo que dijo                                                                                                                                                                           | Cómo queda                                                                                            |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| ¿Se quita «Idioma»?             | **No.** «Da igual que no funcione, porque no tenemos clientes reales hasta que todo funcione»                                                                                         | Se queda en Tu cuenta                                                                                 |
| ¿Logo y color, a los empleados? | **Se les quita.** «Los empleados no pueden editar nada de la marca»                                                                                                                   | Lo ve solo quien lleva el local                                                                       |
| ¿Estook TPV, una sola vez?      | **Sí, en Ventas y canales**, y con **las dos descargas**: Windows y Android                                                                                                           | Windows se descarga. Android dice «Próximamente»: esa app es el paso 3 del camino y todavía no existe |
| ¿Glovo, también desde Estook?   | **Sí, en los dos sitios**                                                                                                                                                             | Se conecta desde Estook y desde la caja, con las mismas órdenes                                       |
| «De un vistazo»                 | Que se llame **Puesta en marcha**, que se vea más, **con un pulso** si falta algo, **un punto con su número** en Ajustes del color de la marca, y que **la primera vez se entre ahí** | Hecho, apartado 3                                                                                     |

## 2 · Cómo está hecho

- **Once secciones en tres grupos**: tú, el local (con su nombre) y tu empresa. Cada ajuste es una fila que dice cómo está, y se abre en su hoja por encima. Su dirección es `/ajustes/<sección>#<ajuste>`: se puede enlazar y recargar.
- **Qué hay y quién ve cada cosa** vive en un solo sitio, `lasSeccionesDeAjustes.ts`: lo leen la pantalla, el buscador universal y las pruebas.
- **Cómo va cada cosa** se pide de una vez (`como_van_los_ajustes`), y cada apartado se lee solo si esa persona lo puede ver. Las reglas de qué es «listo», «falta», «en marcha» y «revisar», en `comoVanLosAjustes.ts`, con su prueba.
- **Las direcciones de antes siguen llevando a su sitio**, con su ancla y lo que llevaran detrás: las recorre una prueba. Las frases que nombraban una sección cambian con ella, en la app, el TPV, la web y el servidor.
- **Nada se pierde**: los [52 ajustes de antes](../los-ajustes-de-hoy.md) están marcados uno a uno, con dónde queda cada uno.

## 3 · La Puesta en marcha

- **Qué te toca, qué está en marcha sin que hagas nada y qué está listo**, con un anillo que dice cuánto llevas. El botón lleva a lo primero que falta; al acabarlo se vuelve aquí.
- **El número** sale en Ajustes, en el menú del ordenador y en la barra del móvil, del color de la marca del local. Cuenta solo lo que te toca a ti.
- **La primera vez** que alguien entra en Ajustes en un aparato, se abre ella. En el ordenador es siempre lo primero.
- **«Ahora no»** deja para otro día lo opcional (la ficha de Google, el logo y la carta online) y lo quita del número. Lo que hace falta para trabajar no se puede dejar.
- **A un empleado no le sale**, ni el número.
- **Solo se pide lo que ese plan deja hacer.** Sin Estook TPV no se pide la caja ni la facturación, tampoco la noche en que se deja Pro y la caja sigue hasta el cierre ([0232](0232-gestion-por-fuera-y-encendido.md)), y no se habla de tickets. En solo lectura por no pagar, lo único que se pide es pagar. **En Pausa no sale**: vuelve al volver.
- **En Gestión, los pasos son los del Panel** («Pon en marcha tu local»): el primer albarán, los platos, el equipo y el total de ayer. La maqueta enseñaba otros parecidos; contar dos listas distintas habría liado.

Esa tarjeta del Panel se queda como está hasta el bloque 5, que funde las dos.

## 4 · Uber Eats, si se desconecta solo

Si otro programa se queda la tienda, o se quita en Uber, Estook borraba la conexión y nadie se enteraba ([los ajustes de antes](../los-ajustes-de-hoy.md), apartado 6, punto 12). Ahora **se guarda cuándo fue, llega un aviso a quien lleva el servicio** y Ajustes lo enseña en rojo, con «Conectar otra vez» o «Ya no lo uso». Si lo desconecta el local a propósito, no avisa de nada.

## 5 · Lo que cambia respecto a la maqueta

1. **La cuenta cuadra.** La maqueta decía «2 de 11» y «te quedan 5»: contaba pasos de la facturación que todavía no se podían hacer. Ahora lo listo y lo que queda suman el total.
2. **Lo que hoy se guarda al tocarlo se sigue guardando al tocarlo**, y la hoja acaba en «Listo». Los formularios llevan su «Guardar».
3. **Pausar tiene su propia fila**, y dice por qué no se puede si ya se usó este año.
4. **Un paso de la facturación que no toca todavía** se abre y explica a qué espera.

## 6 · Lo que decidió la IA

- La primera vez se recuerda **por aparato y por local**, no por persona: no hay que guardar nada en la cuenta, y en un móvil nuevo no molesta verla otra vez.
- **En un local de ejemplo no sale el número**, y se dice: es para enseñar Estook, no para acabarlo.
- **En Pausa o en solo lectura** se ve todo y no se cambia nada del local. La contraseña, el doble factor, el idioma, la pantalla y el plan, sí: lo mismo que ya dejaba la API. El PIN no, y por eso no se pide.
- **El aviso de Uber Eats desconectado** va a quien puede volver a conectarla, también al móvil, y cada uno lo apaga si quiere.

**Y un fallo de antes, que salió al pasar las pruebas** (1-ene): al volver de un restaurante al Centro de control, a veces se acababa en el Resumen y no en la pantalla desde la que se entró. Se navegaba un turno antes de que la pantalla supiera el cambio de sitio. Arreglado en `cambiarDeSitio`, que usan todos los que cambian de restaurante (lección 453).

## 7 · Lo que se propone y no se ha hecho

Richi preguntó si faltaba algún ajuste. Lo que contestó de cada uno, en la [0273](0273-lo-que-la-ley-pide-al-empezar.md), apartado 1:

1. **Un solo horario del local.** Hoy el horario se pone en Google, en Uber Eats, en los pedidos online, en las reservas y en los días de trabajo del APPCC. Con uno solo, cerrar el 1 de enero se diría una vez. Es el que más se nota.
2. **Quién cambió qué**, y cuándo, en los ajustes del local.
3. **Cambiar el correo** con el que se entra.
4. **Descargar los datos** de la cuenta, en un fichero.

Copiar los ajustes de un local a otro ya está en el bloque 4.
