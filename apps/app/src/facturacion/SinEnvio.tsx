import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { comprobarLaCadena } from '@estook/dominio';
import { Aviso, Boton, Campo, Cargando, ErrorEnCristiano, Etiqueta, Tarjeta } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * **Ajustes › Facturación › Sin envío** (T6 · 3, decisión 0158; maqueta aprobada el 30-nov,
 * apartados 5 a 7): de un vistazo, cuántos registros ha firmado la caja, lo que espera y la copia en
 * Estook; el certificado y hasta cuándo vale; el registro de eventos; **comprobar las firmas** aquí
 * mismo (el navegador comprueba cada firma con el mismo motor que firma la caja); y lo que se le
 * pide a la caja: contestar a Hacienda o descargar un periodo.
 */

interface ComoVaSinEnvio {
  readonly modalidad: 'verifactu' | 'sin_envio' | 'fuera_sii';
  readonly desde: string | null;
  readonly caja: {
    readonly nombre: string;
    readonly numeroInstalacion: string;
    readonly desde: string;
  } | null;
  readonly certificado: {
    readonly nombre: string;
    readonly emisor: string;
    readonly hasta: string;
    readonly revocacion: { readonly estado: string; readonly en: string } | null;
  } | null;
  readonly registros: {
    readonly altas: number;
    readonly anulaciones: number;
    readonly ultimaCopia: string | null;
  };
  readonly esperando: number;
  readonly eventos: readonly {
    readonly orden: number;
    readonly nombre: string;
    readonly resumen: string;
    readonly en: string;
  }[];
  readonly peticiones: readonly {
    readonly id: string;
    readonly clase: 'requerimiento' | 'descarga';
    readonly referencia: string | null;
    readonly desde: string;
    readonly hasta: string;
    readonly pedidaEn: string;
    readonly resultado: string | null;
    readonly registros: number | null;
    readonly mensaje: string | null;
  }[];
}

const DIA = 86_400_000;

function cuando(iso: string): string {
  return new Date(iso).toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function elDia(iso: string): string {
  return new Date(iso).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

const LO_QUE_PASO: Readonly<Record<string, string>> = {
  mandado: 'Hacienda los ha recibido',
  rechazado: 'Hacienda no los ha aceptado',
  descargado: 'Listo para guardar',
  fallo: 'No se ha podido',
};

export function SinEnvio() {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const consulta = useQuery({
    queryKey: ['como_va_sin_envio'],
    queryFn: async () => {
      const r = await cliente.consultar<ComoVaSinEnvio>('como_va_sin_envio');
      if (!r.ok) throw new Error(r.error.quePasa);
      return r.datos;
    },
    refetchInterval: 30_000,
  });
  const [comprobacion, setComprobacion] = useState<string | null>(null);
  const [comprobando, setComprobando] = useState(false);
  const [referencia, setReferencia] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [pidiendo, setPidiendo] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  if (consulta.data === undefined) return <Cargando que="sin envío" lineas={3} />;
  const lo = consulta.data;
  const ahora = Date.now();
  const c = lo.certificado;
  const quedan = c === null ? null : Math.ceil((Date.parse(c.hasta) - ahora) / DIA);

  async function comprobar() {
    setComprobando(true);
    setComprobacion(null);
    const r = await cliente.consultar<{ firmas: readonly string[] }>('las_firmas_para_comprobar');
    if (!r.ok) {
      setComprobando(false);
      setError(r.error);
      return;
    }
    const como = await comprobarLaCadena(r.datos.firmas, { conFirmas: true });
    setComprobando(false);
    setComprobacion(
      como.anomalias.length === 0
        ? `Las ${String(como.registros)} últimas, bien: encadenadas y con su firma buena.`
        : `Algo no cuadra en ${String(como.anomalias.length)}: ${como.anomalias[0]?.registro.numSerie ?? ''} · ${como.anomalias[0]?.detalle ?? ''}`,
    );
  }

  async function pedir(clase: 'requerimiento' | 'descarga') {
    setPidiendo(true);
    setError(null);
    const r = await cliente.ejecutar('pedir_a_la_caja', {
      clase,
      desde,
      hasta,
      ...(clase === 'requerimiento' ? { referencia: referencia.trim() } : {}),
    });
    setPidiendo(false);
    if (!r.ok) setError(r.error);
    await cache.invalidateQueries({ queryKey: ['como_va_sin_envio'] });
  }

  async function guardarElFichero(id: string, desdeDe: string, hastaDe: string) {
    const r = await cliente.consultar<{ contenido: string | null }>('la_respuesta_de_la_caja', {
      peticionId: id,
    });
    if (!r.ok || r.datos.contenido === null) return;
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(new Blob([r.datos.contenido], { type: 'application/xml' }));
    enlace.download = `registros-${desdeDe}-a-${hastaDe}.xml`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  }

  return (
    <div className="flex flex-col gap-e4">
      <Tarjeta titulo="Sin envío">
        <div className="flex flex-col gap-e3">
          <p className="text-secundario text-texto-suave">
            {lo.desde !== null && Date.parse(lo.desde) > ahora
              ? `Empieza el ${elDia(lo.desde)}: hasta entonces, con VERI*FACTU (lo pide la ley).`
              : lo.desde !== null
                ? `Desde el ${elDia(lo.desde)}. Los tickets los firma la caja del local.`
                : 'Los tickets los firma la caja del local.'}
          </p>
          <div className="grid grid-cols-1 gap-e3 sm:grid-cols-3">
            <div className="rounded-grande border border-borde bg-gradient-to-br from-bien-suave to-superficie p-e3">
              <span className="block text-etiqueta text-texto-suave">Registros firmados</span>
              <span className="block text-titulo font-bold tabular-nums">
                {String(lo.registros.altas + lo.registros.anulaciones)}
              </span>
              <span className="block text-etiqueta text-texto-suave">
                {String(lo.registros.altas)} altas · {String(lo.registros.anulaciones)} anulaciones
              </span>
            </div>
            <div className="rounded-grande border border-borde bg-gradient-to-br from-info-suave to-superficie p-e3">
              <span className="block text-etiqueta text-texto-suave">Esperando a la caja</span>
              <span className="block text-titulo font-bold tabular-nums">
                {String(lo.esperando)}
              </span>
              <span className="block text-etiqueta text-texto-suave">
                {lo.esperando === 0
                  ? 'Nada pendiente'
                  : 'Se firman en cuanto la caja esté encendida'}
              </span>
            </div>
            <div className="rounded-grande border border-borde bg-gradient-to-br from-naranja-suave to-superficie p-e3">
              <span className="block text-etiqueta text-texto-suave">Copia en Estook</span>
              <span className="block text-titulo font-bold">
                {lo.registros.ultimaCopia === null ? '—' : 'Al día'}
              </span>
              <span className="block text-etiqueta text-texto-suave">
                {lo.registros.ultimaCopia === null
                  ? 'Aún nada firmado'
                  : `Última, ${cuando(lo.registros.ultimaCopia)}`}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-e2">
            <Boton
              tono="secundario"
              tamano="s"
              cargando={comprobando}
              onClick={() => void comprobar()}
            >
              Comprobar las firmas
            </Boton>
            {lo.caja !== null && (
              <span className="text-etiqueta text-texto-suave">
                {lo.caja.nombre} · instalación del {cuando(lo.caja.desde)}
              </span>
            )}
          </div>
          {comprobacion !== null && <p className="text-secundario">{comprobacion}</p>}
        </div>
      </Tarjeta>

      {c === null ? (
        <Aviso tono="atencion" titulo="Falta el certificado en la caja">
          Ponlo en la caja para Windows del local: Ajustes › Facturación › Tu certificado.
        </Aviso>
      ) : quedan !== null && quedan <= 0 ? (
        <Aviso tono="mal" titulo="El certificado ha caducado">
          Los cobros salen con justificante. Pon el nuevo en la caja o vuelve a VERI*FACTU desde
          ella.
        </Aviso>
      ) : quedan !== null && quedan <= 30 ? (
        <Aviso tono="atencion" titulo={`Tu certificado caduca el ${elDia(c.hasta)}`}>
          {`Quedan ${String(quedan)} días. Renuévalo en la FNMT y ponlo en la caja.`}
        </Aviso>
      ) : (
        <Tarjeta titulo="El certificado">
          <div className="flex flex-wrap items-center gap-e2">
            <span className="text-cuerpo font-medium">{c.nombre}</span>
            <Etiqueta tono="bien">Hasta el {elDia(c.hasta)}</Etiqueta>
            {c.revocacion !== null && (
              <Etiqueta tono={c.revocacion.estado === 'bueno' ? 'bien' : 'atencion'}>
                {c.revocacion.estado === 'bueno' ? 'No revocado' : 'Revocación sin confirmar'}
              </Etiqueta>
            )}
          </div>
        </Tarjeta>
      )}

      <Tarjeta titulo="Registro de eventos">
        {lo.eventos.length === 0 ? (
          <p className="text-secundario text-texto-suave">Todavía no hay eventos.</p>
        ) : (
          <ul className="flex flex-col">
            {lo.eventos.map((e) => (
              <li
                key={e.orden}
                className="flex items-center gap-e3 border-b border-borde py-e2 last:border-b-0"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-cuerpo font-medium">{e.nombre}</span>
                  <span className="block text-secundario text-texto-suave">{e.resumen}</span>
                </span>
                <span className="text-etiqueta tabular-nums text-texto-suave">{cuando(e.en)}</span>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <Tarjeta titulo="Hacienda me pide los registros">
        <div className="flex flex-col gap-e3">
          <p className="text-secundario text-texto-suave">
            La caja los manda tal cual se firmaron, con tu certificado. También puedes descargarlos.
          </p>
          <Campo
            etiqueta="Referencia del requerimiento"
            ayuda="La que viene en la carta de Hacienda"
            value={referencia}
            maxLength={18}
            onChange={(ev) => {
              setReferencia(ev.target.value);
            }}
          />
          <div className="grid grid-cols-1 gap-e3 sm:grid-cols-2">
            <Campo
              tipo="fecha"
              etiqueta="Desde"
              value={desde}
              onChange={(ev) => {
                setDesde(ev.target.value);
              }}
            />
            <Campo
              tipo="fecha"
              etiqueta="Hasta"
              value={hasta}
              onChange={(ev) => {
                setHasta(ev.target.value);
              }}
            />
          </div>
          <div className="flex flex-wrap gap-e2">
            <Boton
              tono="principal"
              cargando={pidiendo}
              disabled={referencia.trim() === '' || desde === '' || hasta === ''}
              onClick={() => void pedir('requerimiento')}
            >
              Mandar a Hacienda
            </Boton>
            <Boton
              tono="secundario"
              disabled={desde === '' || hasta === '' || pidiendo}
              onClick={() => void pedir('descarga')}
            >
              Descargar todo
            </Boton>
          </div>
          {error !== null && <ErrorEnCristiano error={error} />}
          {lo.peticiones.length > 0 && (
            <ul className="flex flex-col">
              {lo.peticiones.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center gap-e2 border-b border-borde py-e2 last:border-b-0"
                >
                  <span className="min-w-0 flex-1 text-secundario">
                    {p.clase === 'requerimiento'
                      ? `Requerimiento ${p.referencia ?? ''}`
                      : 'Descarga'}{' '}
                    · del {elDia(p.desde)} al {elDia(p.hasta)}
                    {p.registros !== null && ` · ${String(p.registros)} registros`}
                  </span>
                  <Etiqueta
                    tono={
                      p.resultado === null
                        ? 'info'
                        : p.resultado === 'mandado' || p.resultado === 'descargado'
                          ? 'bien'
                          : 'mal'
                    }
                  >
                    {p.resultado === null
                      ? 'Esperando a la caja'
                      : (LO_QUE_PASO[p.resultado] ?? p.resultado)}
                  </Etiqueta>
                  {p.resultado === 'descargado' && (
                    <Boton
                      tono="texto"
                      tamano="s"
                      onClick={() => void guardarElFichero(p.id, p.desde, p.hasta)}
                    >
                      Guardar el fichero
                    </Boton>
                  )}
                  {p.mensaje !== null && p.resultado !== 'mandado' && (
                    <span className="w-full text-etiqueta text-texto-suave">{p.mensaje}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Tarjeta>
    </div>
  );
}
