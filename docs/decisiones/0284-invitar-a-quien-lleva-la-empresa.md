# 0284 · Cada puesto, lo suyo, e invitar por correo a quien lleva la empresa

**2 de enero de 2027.** Richi pidió un último repaso por roles, de principio a fin, y poder invitar a otros dueños y a managers: «poniendo un correo, se le envía la invitación, y al hacer clic pone la contraseña dos veces; después le da a generar código, con un botón, y se le explica». **Migración 0222, con API.** Las pantallas, en [la maqueta de Locales y planes](../maquetas/locales-y-planes.html), 11 y 12.

## 1 · Lo que salió en el repaso por roles

Se entró con los once puestos, en ordenador y en móvil: 953 visitas.

| Qué                                                      | Antes                                                                                                           | Ahora                                                         |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| **Una empresa podía quedarse sin nadie que la lleve**    | Si a la persona que queda se le había quitado el acceso ese mismo día, seguía contando como que quedaba alguien | No cuenta: mira si su puesto está quitado, y no solo la fecha |
| **«Empresa y seguridad», desde el Centro de control**    | A quien lleva varios restaurantes no le salía: se miraban los permisos del local, y ahí no hay local            | Sale a quien lleva la empresa                                 |
| **Quitarle a alguien un puesto de empresa**              | Se borraba también su PIN del restaurante donde seguía trabajando                                               | Solo se borra donde ya no trabaja                             |
| **Una pantalla que no es de uno, abierta por su enlace** | «Cargando» sin acabar, o «vuelve a intentarlo»                                                                  | Dice que no es suya y, en las nóminas, dónde están las suyas  |
| **El Panel del propietario**                             | Decía «Gerente»                                                                                                 | Dice su puesto de verdad                                      |
| **La gestoría**                                          | La podía invitar cualquiera que invita gente, y ve las facturas                                                 | Solo quien lleva el plan y la facturación                     |

## 2 · Invitar por correo

**Ajustes › Empresa y seguridad › Propietarios y managers**: quién lleva la empresa, quién está por aceptar, e «Invitar por correo». También desde «Invitar a alguien» y desde el equipo del alta.

1. Se escribe su correo, su nombre y su puesto: Dirección o propietario, Área manager o Gerente; los de oficina, plegados. A un manager se le eligen sus restaurantes.
2. **Hasta que acepta no tiene acceso a nada**, ni sale en la lista del equipo.
3. Abre el correo y pone su contraseña dos veces. Quien ya tenía cuenta entra con la suya: la invitación no se la cambia.
4. «Crear mi PIN»: seis cifras, **el mismo en todos sus restaurantes**, que se enseñan una vez. «Ahora no» también vale: está en Ajustes › Tu PIN.

**Ve lo que ve el propietario**: con varios restaurantes, el Centro de control; con uno, el suyo.

## 3 · Lo que decidió la IA, y por qué así

1. **Correo para quien lleva la empresa; PIN directo para la plantilla**, como lo planteó Richi: uno ve las cuentas y el otro entra a trabajar.
2. **El enlace vale siete días y una sola vez**, se guarda como huella y solo viaja en el correo: a quien invita no se le enseña, porque con él se pondría la contraseña de otro.
3. **Si a quien invitó se le quita el acceso, sus invitaciones caen con él.** Treinta pendientes como mucho, y una caducada se borra al mes.
4. **Nadie da más de lo que tiene**, y a los demás propietarios les llega un correo cuando hay uno nuevo.
5. **Los restaurantes de un manager empiezan sin marcar**: elegir de más es dar acceso sin querer.
6. **Dos personas pueden llevar los mismos restaurantes**, y un manager, restaurantes sueltos sin crear una zona.

## 4 · Lo que se miró alrededor

Los permisos y las reglas de la base de `membresia`, quién ve cada local, el Centro de control, los avisos, el PIN de las cajas, quitar y devolver el acceso, los cuatro correos, la línea de las condiciones, la conservación de los datos ([la tabla](../legal/conservacion-de-datos.md)) y el plan de Gestión, que también invita.
