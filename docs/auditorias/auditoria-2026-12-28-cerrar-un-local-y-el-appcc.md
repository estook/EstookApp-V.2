# La auditoría del 28-dic · Cerrar un local y el APPCC

> Lo que pide el Plan (E5) cada cuatro entregas; iban cinco: cerrar un local ([0234](../decisiones/0234-cerrar-un-local.md)),
> elegir plan ([0235](../decisiones/0235-elegir-plan-rehecha.md)) y las tres del APPCC ([0237](../decisiones/0237-el-appcc-el-dia-a-dia.md),
> [0238](../decisiones/0238-el-appcc-la-cocina.md) y [0239](../decisiones/0239-el-appcc-para-sanidad.md)). Va antes de empezar Servicio y Negocio.

## Qué se miró

**Leído entero**: las migraciones 0199 a 0202 (sus políticas y sus funciones con privilegio), los comandos de cerrar un local, de la tablet
de cocina y de Sanidad, y lo que cambió en la puerta de la API. **Leído por partes**: los comandos del día a día y de la cocina, y las
consultas del APPCC, buscando que cada identificador que llega se compruebe contra el local.

| Punto                             | Qué se comprobó                                                                                                                                       | Resultado                               |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| **Los negocios, separados**       | Todas las operaciones de la API lanzadas desde otra empresa, desde un aparato suyo y desde otro local de la misma cadena, con un APPCC lleno de datos | Sin fugas                               |
| **Los roles**                     | Lo que ve cada puesto; que quien no lleva el APPCC no vea los papeles ni las retiradas; y que solo lo configure quien puede                           | Bien                                    |
| **Cada operación, con su puerta** | Las nuevas declaran su permiso. Las de la tablet van sin sesión: piden su llave, y lo que se hace pasa por los permisos de quien se elige             | Bien                                    |
| **Lo apuntado no se toca**        | La base no deja cambiar ni borrar un registro, tampoco escribiendo a pelo. De un papel solo se cambia que está quitado, y queda quién                 | Bien                                    |
| **La tablet**                     | Su llave solo abre el APPCC. El PIN que pide para resolver un problema tiene el tope de intentos de los demás aparatos                                | Bien                                    |
| **Cerrar un local**               | Solo quien lleva la cuenta, y lo mira también la base. Cerrado, se mira y no se toca; lo cobrado antes sin internet entra                             | Bien                                    |
| **Las fechas**                    | Las pruebas de las cinco entregas en veintiséis momentos de la semana, con el cambio de hora y el de año                                              | **Bien**: 101 de 101 en los 26 momentos |

## Qué salió

**Ningún fallo nuevo de seguridad.** Las pruebas que atacan la API ya llenan de datos las tablas del APPCC, así que no pasan en verde por estar
vacías.

Dos cosas que se saben y se aceptaron al decidirlo, para que no se olviden:

- **En la tablet, cada uno pulsa su nombre sin PIN** (0236, 7.3): alguien puede apuntar a nombre de otro. Lo que da por resuelto un problema sí lo pide.
- **A quien apunta le salen los nombres de quien ya no trabaja allí**, para saber quién apuntó cada cosa. Solo el nombre.

## Las piezas de otros (los avisos de GitHub)

GitHub avisa de 62. En lo que llega a los clientes quedan **dos** (`pnpm audit --prod`), ya conocidas y sin nada crítico: `zod`, que lo tapa el tope
de 16 MB por petición, y `semver`, dentro del actualizador de la caja para Windows. Los demás son de herramientas del ordenador y de GitHub.
**Queda** subir esas herramientas (`vite`, `vitest`, `electron` y `tar`) en una entrega aparte.

## Las regresiones

- **La integración de GitHub sobre `main`** con las cinco dentro (`4a07ef05`), en verde: las unitarias, la base, las de pantalla en ordenador y en
  móvil, y las migraciones con su vuelta atrás.
- **Hoy, en el ordenador**: los cuatro ataques a la API y las pruebas de las cinco entregas, 93 de 93.

## Qué no se ha mirado

- **Nada con aparatos de verdad**: la tablet, la impresora de pegatinas y el cobro. Está en [las pruebas pendientes](../pruebas-pendientes.md).
- **Stripe de prueba** no se ha vuelto a pasar: la última, al construir cerrar un local.
