# La base (`base-de-datos`) · lo de esta carpeta

> Se lee solo al trabajar aquí. Las reglas de todo Estook, en el [`CLAUDE.md`](../CLAUDE.md) de la raíz.

- **Cada migración, con su vuelta atrás**: `migraciones/NNNN_nombre.sql` y `NNNN_nombre.revertir.sql`. GitHub lo comprueba («Migraciones reversibles»). **Una migración ya aplicada no se edita**: se hace otra.
- **Todas las tablas, con seguridad por filas** y sus políticas por local. Lo que no ve un rol lo niega la base, no la pantalla. **Una regla busca por su índice** (`exists` con el id), nunca `in (select id from …)` de una tabla que crece (lección 361), y **sus funciones van en `plpgsql`** (364). Un número sacado de un texto (`->>`) se saca antes de buscar por él, o no usa su índice (366).
- **Las funciones `security definer` son la puerta de atrás**: cada una nueva se añade, con su porqué, a la lista de `pruebas/almacen.prueba.ts`.
- **Ampliar una función SQL** se hace copiando su última versión de la migración que la dejó así, nunca escribiéndola de memoria.
- **Las pruebas**, en `pruebas/`, con una base de verdad en memoria (PGlite), y la API entera con `despachador.ts`.
- **En producción la migra Richi** con `.\estook.cmd bd:migrar`. `bd:comprobar` lee producción en solo lectura.
- **Los datos de las personas no se guardan para siempre** ([`conservacion-de-datos.md`](../docs/legal/conservacion-de-datos.md)): lo que se guarda tiene su plazo y su borrado.
