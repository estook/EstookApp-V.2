# Estook TPV (`apps/tpv`) · lo de esta carpeta

> Se lee solo al trabajar aquí. Las reglas de todo Estook, en el [`CLAUDE.md`](../../CLAUDE.md) de la raíz.

- **Manda el [Anexo](../../docs/maestros/Estook-Anexo-TPV-y-Facturacion.md)** en todo lo del TPV y la facturación. El aspecto, el de cristal ([0162](../../docs/decisiones/0162-el-rediseno-del-tpv-de-cristal.md)) y su maqueta aprobada.
- **Cada aparato a lo suyo**: caja, comandero, cocina, barra, reparto y fichar (`aparato.funcion`). El de reparto solo abre `reparto/ElReparto.tsx` ([0256](../../docs/decisiones/0256-el-movil-que-solo-reparte.md)). Se usa en las apps nativas (la caja para Windows en `apps/caja-windows`; Android, con T8).
- **Los datos de la sala**, con TanStack Query y claves `['sala', …]`: el toque al segundo de la API las vuelve a leer en todos los aparatos. Las acciones pasan por `usarAcciones()`. La carta tiene su toque aparte (`logica/losToques.ts`).
- **Sin internet sigue funcionando**: lo último leído se guarda en el aparato (`sinInternet/laCopia.ts`, se borra al desvincularlo) y lo que se hace va a la cola, en su orden. Una pantalla nueva decide qué hace sin internet. **Lo que ya pasó sube como pasó**, con su precio.
- **Mandar y marchar van por detrás** (`envios/`, [0215](../../docs/decisiones/0215-mandar-y-marchar-al-momento.md)): lo que se haga en una mesa espera a lo que lleva de camino. Con `usarAcciones()` ya lo hace; con un cliente propio, `conLosEnviosDelante`.
- **Sin datos, primero se mira si ha fallado**: `CargandoOFallo` (`inicio/`), nunca solo «Cargando» (0216).
- **Las rutas van con `#`**: `irA`, `irALaMesa` y `laDireccion`, en `navegar.ts`.
- **Por debajo de 1024 px cambia la pantalla** (la tablet de pie y el móvil): lo de la cabecera puede no verse. Se prueba en el escritorio y en el móvil.
- **Dibujar no puede costar** ([0206](../../docs/decisiones/0206-el-tpv-se-dibuja-sin-tirones.md)): un panel no desenfoca lo de detrás, y lo que se mueve sin parar solo cambia `transform` y `opacity`.
- **Las hojas**, con `Hoja` de `packages/ui`. **Los iconos**, de Lucide con `herramientas/traer-iconos.mjs`; los que Lucide no tiene, en `packages/iconos/src/propios.tsx`.
- **La cocina no se para en servicio**: nada de PIN ni pasos de más donde se trabaja con prisa.
- **Sus e2e**, en `pruebas/e2e/`: se navega con `abrirSinQueSeCaiga` y se recarga con `recargarSinQueSeCaiga` (`abrir.ts`); una prueba lo vigila.
