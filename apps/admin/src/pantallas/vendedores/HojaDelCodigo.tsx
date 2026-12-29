import { useEffect, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { laOfertaEnPalabras } from '@estook/dominio';
import { FalloDeLaApi, type ErrorDeLaApi } from '@estook/cliente-api';
import { Boton, Botones, Campo, ErrorEnCristiano, PanelLateral } from '@estook/ui';
import {
  MARGEN,
  bajar,
  elCaminoDelQr,
  elPngDelQr,
  elSvgDelQr,
  laMatriz,
  type MatrizDelQr,
} from '@estook/ui/qr';
import { fechaCorta } from '../../datos/clientes.ts';
import {
  loQueDa,
  type CodigoDeUnVendedor,
  type FichaDeVendedor,
  type VendedorEnLista,
} from '../../datos/vendedores.ts';
import { usarSesion } from '../../sesion/Sesion.tsx';
import { TablaDePrecios } from './piezas-de-la-oferta.tsx';

/**
 * Un código, abierto (0247): lo que da, su QR y sus dos enlaces, y a quién ha traído. El QR abre «Crea tu
 * cuenta» con el código puesto; el de la web es para quien quiera leer antes qué es Estook.
 */
export function HojaDelCodigo({
  codigo: c,
  vendedor,
  alCerrar,
  alHecho,
}: {
  readonly codigo: CodigoDeUnVendedor;
  readonly vendedor: VendedorEnLista;
  readonly alCerrar: () => void;
  readonly alHecho: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [cerrando, setCerrando] = useState(false);
  const oferta = loQueDa(c);
  const ficha = useQuery({
    queryKey: ['admin_un_vendedor', vendedor.id],
    staleTime: 0,
    queryFn: async () => {
      const respuesta = await cliente.consultar<FichaDeVendedor>('admin_un_vendedor', {
        vendedor_id: vendedor.id,
      });
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
      return respuesta.datos;
    },
  });
  const traidos = (ficha.data?.clientes ?? [])
    .filter((x) => x.vendedor?.codigo === c.codigo)
    .map((x) => x.nombre);

  const cuando =
    c.cerradoEn !== null
      ? `Cerrado el ${fechaCorta(c.cerradoEn)}.`
      : [
          c.unaVez === true ? 'Vale una sola vez.' : 'Vale las veces que quiera.',
          c.valeHasta == null ? '' : `Se puede usar hasta el ${fechaCorta(c.valeHasta)}.`,
        ]
          .filter((x) => x !== '')
          .join(' ');

  return (
    <PanelLateral abierta amplio titulo={c.codigo} alCerrar={alCerrar}>
      <div className="flex flex-col gap-[20px] pt-e4">
        <p>
          <b className="font-semibold">{laOfertaEnPalabras(oferta)}</b>
          <br />
          De {vendedor.nombre}. {cuando}
          {oferta.tipo === 'sin' ? ' El restaurante paga el precio normal.' : ''}
        </p>
        {oferta.tipo !== 'sin' && <TablaDePrecios oferta={oferta} />}
        <ElQr codigo={c} />
        <dl>
          {(
            [
              ['Veces que se ha abierto', c.visitas],
              ['Clientes que ha traído', c.traidos],
            ] as const
          ).map(([que, cuantos]) => (
            <div
              key={que}
              className="flex justify-between gap-e4 border-t border-borde py-[10px] last:text-[18px] last:font-bold"
            >
              <dt>{que}</dt>
              <dd className="font-semibold tabular-nums">{cuantos}</dd>
            </div>
          ))}
        </dl>
        {traidos.length > 0 && (
          <p className="text-secundario text-texto-suave">{traidos.join(', ')}.</p>
        )}
        {c.cerradoEn === null &&
          (cerrando ? (
            <CerrarElCodigo
              codigo={c}
              alDejarlo={() => {
                setCerrando(false);
              }}
              alHecho={async () => {
                await alHecho();
                setCerrando(false);
              }}
            />
          ) : (
            <div>
              <Boton
                tono="peligro"
                onClick={() => {
                  setCerrando(true);
                }}
              >
                Cerrar el código
              </Boton>
            </div>
          ))}
      </div>
    </PanelLateral>
  );
}

function CerrarElCodigo({
  codigo,
  alDejarlo,
  alHecho,
}: {
  readonly codigo: CodigoDeUnVendedor;
  readonly alDejarlo: () => void;
  readonly alHecho: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setError(null);
    const respuesta = await cliente.ejecutar('admin_cerrar_un_codigo', {
      codigo_id: codigo.id,
      motivo,
    });
    setEnviando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await alHecho();
  }

  return (
    <form
      onSubmit={(evento) => {
        void alEnviar(evento);
      }}
      className="flex flex-col gap-e4 rounded-grande bg-fondo p-e4"
    >
      <p className="text-secundario text-texto-suave">
        Ya no vale para nadie nuevo. Quien se registró con él conserva su oferta.
      </p>
      <Campo
        etiqueta="Por qué"
        name="motivo"
        value={motivo}
        autoFocus
        ayuda="Se queda escrito en la auditoría."
        onChange={(evento) => {
          setMotivo(evento.target.value);
        }}
        obligatorio
      />
      {error !== null && <ErrorEnCristiano error={error} />}
      <Botones>
        <Boton type="submit" tono="peligro" cargando={enviando} textoCargando="Un momento">
          Cerrar {codigo.codigo}
        </Boton>
        <Boton tono="texto" onClick={alDejarlo}>
          Dejarlo
        </Boton>
      </Botones>
    </form>
  );
}

function ElQr({ codigo: c }: { readonly codigo: CodigoDeUnVendedor }) {
  const [matriz, setMatriz] = useState<MatrizDelQr | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);

  // El codificador (`uqr`) se carga solo al abrir el código: `laMatriz` lo trae aparte.
  useEffect(() => {
    let vivo = true;
    void laMatriz(c.enlace).then((hecha) => {
      if (vivo) setMatriz(hecha);
    });
    return () => {
      vivo = false;
    };
  }, [c.enlace]);

  useEffect(() => {
    if (copiado === null) return;
    const reloj = setTimeout(() => {
      setCopiado(null);
    }, 2_000);
    return () => {
      clearTimeout(reloj);
    };
  }, [copiado]);

  const copiar = (enlace: string) => {
    void navigator.clipboard.writeText(enlace).then(() => {
      setCopiado(enlace);
    });
  };
  const nombre = `estook-${c.codigo.toLowerCase()}`;
  const lado = matriz === null ? 0 : matriz.length + MARGEN * 2;

  return (
    <div className="flex flex-col gap-e3">
      <div className="grid grid-cols-[104px_minmax(0,1fr)] items-center gap-[14px] sm:grid-cols-[132px_minmax(0,1fr)] sm:gap-[20px]">
        {matriz === null ? (
          <span aria-hidden className="aspect-square rounded-[14px] border border-borde" />
        ) : (
          <svg
            role="img"
            aria-label={`QR de ${c.codigo}`}
            viewBox={`0 0 ${String(lado)} ${String(lado)}`}
            shapeRendering="crispEdges"
            className="w-full rounded-[14px] border border-borde"
          >
            <rect width="100%" height="100%" fill="#fff" />
            <path fill="#111c1f" d={elCaminoDelQr(matriz, MARGEN)} />
          </svg>
        )}
        <div className="min-w-0">
          <p className="font-semibold">Crear la cuenta con este código</p>
          <p className="text-secundario text-texto-suave">
            El QR y el enlace abren el registro con el código ya puesto.
          </p>
          <div className="mt-[10px] flex flex-wrap gap-x-e2 gap-y-e1">
            <Boton
              tono="secundario"
              onClick={() => {
                copiar(c.enlace);
              }}
            >
              {copiado === c.enlace ? 'Copiado' : 'Copiar el enlace'}
            </Boton>
            {c.enlaceALaWeb !== undefined && (
              <Boton
                tono="texto"
                onClick={() => {
                  copiar(c.enlaceALaWeb ?? '');
                }}
              >
                {copiado === c.enlaceALaWeb ? 'Copiado' : 'Enlace a la web'}
              </Boton>
            )}
          </div>
        </div>
      </div>
      {/* Para un folleto o una tarjeta. */}
      <div className="flex flex-wrap items-center gap-x-e2">
        <span className="text-secundario text-texto-suave">Bajar el QR:</span>
        <Boton
          tono="texto"
          disabled={matriz === null}
          onClick={() => {
            if (matriz === null) return;
            void elPngDelQr(matriz).then((png) => {
              bajar(png, `${nombre}.png`);
            });
          }}
        >
          Imagen (PNG)
        </Boton>
        <Boton
          tono="texto"
          disabled={matriz === null}
          onClick={() => {
            if (matriz === null) return;
            bajar(new Blob([elSvgDelQr(matriz)], { type: 'image/svg+xml' }), `${nombre}.svg`);
          }}
        >
          Imprenta (SVG)
        </Boton>
      </div>
    </div>
  );
}
