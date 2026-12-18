# La API (`servidor`) · lo de esta carpeta

> Se lee solo al trabajar aquí. Las reglas de todo Estook, en el [`CLAUDE.md`](../CLAUDE.md) de la raíz.

- **Capas**: `api` → `aplicacion` → `dominio`. La API corre en Supabase Edge Functions, en Irlanda junto a su base.
- **Cada operación es un `comando()` o una `consulta()`** (`aplicacion/contrato.ts`) y se registra en `aplicacion/catalogo.ts`. Lleva su permiso (`exige`), si es del TPV (`enElTpv`) y, si hace falta, en qué aparatos (`enLosAparatos`).
- **Siempre el local**: `elLocalDelServicio(contexto)`, y cada consulta filtra por él. Las entradas, con zod y `.strict()`. Los fallos, con `FalloDeAplicacion` y su `porque` en castellano, que lee la persona.
- **`enNombreDelSistema`** salta la seguridad por filas: solo con su porqué escrito y siempre acotado al local.
- **La API va antes que la migración** (lección 225): lo de siempre no falla sin la tabla nueva (se mira con `to_regclass`, o se lee la fila entera con `to_jsonb`).
- **`tocarElServicio`** hace que los aparatos del local vuelvan a leer la sala al momento. **La carta avisa sola**: el despachador mira las tablas que escribe cada comando (`la-carta-avisa.ts`, [0197](../docs/decisiones/0197-la-carta-avisa-al-tpv.md)); una tabla nueva en la carta del TPV va en su lista.
- **`aplicacion/se-usan.prueba.ts`**: cada comando y cada consulta tiene que llamarse desde alguna pantalla. Las del TPV van también en la lista de `despachador.prueba.ts`.
- **`packages/dominio`** exporta por una lista explícita en su `index.ts`: lo nuevo se añade ahí.
