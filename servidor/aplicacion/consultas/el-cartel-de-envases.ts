import { z } from 'zod';
import { cartelDeEnvases } from '@estook/documentos';
import { TAMANOS_DEL_CARTEL, type TamanoDelCartel } from '@estook/dominio';
import { elLocalDeLaSesion } from '../alta.ts';
import { consulta } from '../contrato.ts';
import { hacerElPdf, hechoEl, laMarcaDelLocal, type UnPdf } from '../documentos.ts';
import { cobraElEnvase, laTiendaGuardada } from '../la-tienda-online.ts';

/** El cartel de los envases (0278; Reglamento (UE) 2025/40, artículo 32), para imprimir. */
export const elCartelDeEnvasesEnPdf = consulta<{ papel: TamanoDelCartel }, UnPdf>({
  nombre: 'el_cartel_de_envases_en_pdf',
  entrada: z.object({ papel: z.enum(TAMANOS_DEL_CARTEL) }).strict(),
  exige: 'app.ajustes',

  async ejecutar(contexto, { papel }) {
    const localId = elLocalDeLaSesion(contexto);
    const [marca, tienda] = await Promise.all([
      laMarcaDelLocal(contexto, localId),
      laTiendaGuardada(contexto, localId),
    ]);
    return hacerElPdf(
      contexto,
      cartelDeEnvases({
        marca,
        hechoEl: hechoEl(contexto.ahora, marca.zonaHoraria),
        cobraElEnvase: cobraElEnvase(tienda),
        papel,
      }),
      { nombre: `cartel-de-los-envases-${papel.toLowerCase()}.pdf`, pie: '', sinPie: true },
    );
  },
});
