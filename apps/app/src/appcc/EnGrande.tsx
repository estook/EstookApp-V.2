import { BotonDelAppcc, MosaicoDelControl } from '@estook/appcc';
import { IconoAdelante, IconoReintentar } from '@estook/iconos';

/** Un aviso a pantalla completa, con su icono grande: el primer día y cuando no carga. */
export function EnGrande({
  tipo,
  titulo,
  frase,
  boton,
  debajo,
}: {
  readonly tipo: 'sanidad' | 'nube';
  readonly titulo: string;
  readonly frase: string;
  readonly boton?: { readonly nombre: string; readonly alPulsar: () => void };
  readonly debajo?: string;
}) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-[14px] px-[20px] text-center">
      <MosaicoDelControl tipo={tipo} tamano={92} />
      <h2 className="max-w-[24rem] text-balance text-[1.5rem] font-extrabold leading-[1.15] tracking-[-0.02em]">
        {titulo}
      </h2>
      <p className="max-w-[20rem] text-[0.96875rem] text-texto-suave">{frase}</p>
      {boton !== undefined && (
        <span className="w-full max-w-[17rem]">
          <BotonDelAppcc
            alto
            icono={tipo === 'nube' ? <IconoReintentar size={24} /> : <IconoAdelante size={24} />}
            onClick={boton.alPulsar}
          >
            {boton.nombre}
          </BotonDelAppcc>
        </span>
      )}
      {debajo !== undefined && <p className="text-[0.84375rem] text-texto-suave">{debajo}</p>}
    </div>
  );
}
