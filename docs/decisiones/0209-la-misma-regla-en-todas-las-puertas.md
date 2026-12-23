# 0209 · La misma regla en todas las puertas

**Fecha**: 23-dic-2026 · **Estado**: construido · **Con la API y sin migración**

Sale de la segunda revisión de seguridad, con el plugin Claude Security, sobre el servidor. La regla es la de la [0034](0034-nadie-gestiona-a-su-igual.md): a una persona solo la gestiona quien está por encima.

## 1 · Las reglas

- **Invitar a quien ya tiene cuenta** mira quién manda más, como darle un PIN o una contraseña. A quien está por debajo se le da otro puesto y su PIN, igual que antes.
- **Traer el equipo de un fichero**, igual que invitar a mano: ni a quien manda igual o más, ni un puesto como el tuyo o mayor. Esa fila se salta y dice por qué; las demás entran.
- **Ponerle el correo a quien no lo tenía**, solo a quien está por debajo: con el correo se pide el enlace de la contraseña.
- **El alta se confirma con el código y con la contraseña que puso esa persona.** La app la manda sola: nadie teclea nada más.

## 2 · Dónde vive

La regla, en `servidor/aplicacion/jerarquia.ts`, que ya usaban las otras puertas. Las pruebas: `nadie-saca-el-pin-de-quien-manda-mas.prueba.ts` y `crear-cuenta.prueba.ts`.

## 3 · El efecto rebote, mirado

- **Quién más da un PIN**: el enlace del correo, vincular un aparato, Mi acceso y volver a dar de alta. Los dos primeros solo se lo dan a su dueño; los otros dos ya miraban la regla.
- **Dirección sigue pudiendo con dirección**, como dice la 0034.
- **Ponerse el correo uno mismo** y **volver a subir un fichero con gente que ya estaba** siguen igual.
- **Una app abierta de antes** confirma el alta sin la contraseña, como hasta ahora. Al recargar, ya la manda.

## 4 · Lo que decidió la IA

- Un gerente ya no le pone el correo a otro gerente: es la misma regla que con la contraseña. Lo hace la dirección.
