import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Aviso, Cargando, ErrorEnCristiano, Hoja, sinAcentos } from '@estook/ui';
import { usarLectura } from '../ganchos/usarLectura.ts';
import type { MisProveedores, ProveedorEnLista } from './contrato.ts';
import { BotonRedondo, CajaDeBuscar, MosaicoDe, Opcion, Pastilla } from './piezas.tsx';

/** Con más, se buscan: la lista ya no se ve de un vistazo. */
const SIN_BUSCAR = 8;

/** «Antes de las 12:00 · llega mañana», «Llega el miércoles». */
function comoReparte(p: ProveedorEnLista): string {
  if (p.llegaCuando === null) return 'Sin días de reparto en su ficha';
  return p.tocaPedirHoy && p.pedirAntesDe !== null
    ? `Antes de las ${p.pedirAntesDe} · llega ${p.llegaCuando}`
    : `Llega ${p.llegaCuando}`;
}

/** «¿A quién le pides?» (0199, 24): los de hoy primero, y un toque abre su pedido ya relleno. */
export function AQuienLePides({
  alElegir,
  alCerrar,
}: {
  /** Abre su pedido. Devuelve el error, si no ha podido. */
  readonly alElegir: (proveedorId: string) => Promise<ErrorDeLaApi | null>;
  readonly alCerrar: () => void;
}) {
  const navegar = useNavigate();
  const consulta = usarLectura<MisProveedores>('mis_proveedores');
  const [texto, setTexto] = useState('');
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  const suyos = (consulta.data?.proveedores ?? [])
    .filter((p) => p.activo)
    .sort((a, b) => Number(b.tocaPedirHoy) - Number(a.tocaPedirHoy));
  const buscado = sinAcentos(texto.trim());
  const salen = suyos.filter((p) => sinAcentos(p.nombre).includes(buscado));

  return (
    <Hoja abierta ajustada estrecha alCerrar={alCerrar} titulo="¿A quién le pides?">
      <div className="flex flex-col gap-[10px] pb-e2 pt-e3">
        {error !== null && <ErrorEnCristiano error={error} />}
        {consulta.isError ? (
          <Aviso tono="mal" titulo="No se ha podido leer tus proveedores">
            Vuelve a intentarlo dentro de un momento.
          </Aviso>
        ) : consulta.data === undefined ? (
          <Cargando que="tus proveedores" lineas={3} />
        ) : suyos.length === 0 ? (
          <>
            <p className="text-cuerpo text-texto-suave">Todavía no tienes proveedores.</p>
            <BotonRedondo
              tono="principal"
              ancho
              onClick={() => {
                void navegar('/almacen/compras/proveedores?hacer=nuevo');
              }}
            >
              Añadir un proveedor
            </BotonRedondo>
          </>
        ) : (
          <>
            {suyos.length > SIN_BUSCAR && (
              <CajaDeBuscar etiqueta="Busca un proveedor" valor={texto} alCambiar={setTexto} />
            )}
            {salen.map((p) => (
              <Opcion
                key={p.id}
                mosaico={<MosaicoDe nombre={p.nombre} />}
                titulo={p.nombre}
                debajo={comoReparte(p)}
                {...(p.tocaPedirHoy
                  ? { aLaDerecha: <Pastilla tono="atencion">Toca hoy</Pastilla> }
                  : {})}
                ocupada={abriendo === p.id}
                disabled={abriendo !== null}
                alPulsar={() => {
                  setAbriendo(p.id);
                  setError(null);
                  void alElegir(p.id).then((fallo) => {
                    setAbriendo(null);
                    setError(fallo);
                  });
                }}
              />
            ))}
            {salen.length === 0 && (
              <p className="py-e2 text-cuerpo text-texto-suave">
                No tienes ninguno que se llame «{texto.trim()}».
              </p>
            )}
          </>
        )}
      </div>
    </Hoja>
  );
}
