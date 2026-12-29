import { loQueLeDaSuCodigo } from '@estook/dominio';
import { ESE_CODIGO_NO_VALE, type ComoEsElCodigo } from '../ganchos/usarElCodigo.ts';

/** Lo que da su código, o que no vale (0247). */
export function LoQueDiceElCodigo({ como }: { readonly como: ComoEsElCodigo | null }) {
  return (
    <div aria-live="polite" className="dice-el-codigo">
      {como?.vale === true && (
        <p className="si-vale">
          <b>{loQueLeDaSuCodigo(como.oferta)}</b>
          {como.oferta.tipo === 'sin'
            ? 'No lleva descuento: queda apuntado quién te atiende.'
            : 'Lo verás en el precio, al elegir tu plan.'}
        </p>
      )}
      {como?.vale === false && <p className="no-vale">{ESE_CODIGO_NO_VALE}</p>}
    </div>
  );
}
