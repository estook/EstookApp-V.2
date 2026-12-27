import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { puedeEditar } from '@estook/permisos';
import { Aviso, Cargando, ErrorEnCristiano, Hoja, PanelLateral } from '@estook/ui';
import { IconoAnadir, IconoChat, IconoDocumento, IconoEditar } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarAbiertoEnLaDireccion } from '../ganchos/usarAbiertoEnLaDireccion.ts';
import { usarElegirPapel } from '../ganchos/usarElegirPapel.ts';
import { usarLasHojasGuardadas } from '../ganchos/usarLasHojasGuardadas.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { FACTURAS, rutaDeLaQueFalta, usarPorPasos } from '../ganchos/usarPorPasos.ts';
import { usarRefrescarCompras } from '../ganchos/usarRefrescarCompras.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { comoSeLlamaElPapel, type UnaFactura } from './contrato.ts';
import { cuandoSeDejo, diaYMes } from './cuandoFue.ts';
import { loQueSumaLaCompra, signoDe } from './cuentaDeLaFactura.ts';
import { LosSelectores } from './ElPapelDeLaFactura.tsx';
import { subirElPapel } from './papelDeFactura.ts';
import { Bloque, BotonRedondo, Datos, Fila, Filas, UnDato } from './piezas.tsx';
import { ComoVa } from './RevisarLaFactura.tsx';
import { enEur } from './utilidades.ts';
import { VerLaFactura } from './VerLaFactura.tsx';

/** Una factura guardada (0199, 25; la maqueta aprobada, 10): cómo está y qué toca hacer. */
export function FichaDeFactura({
  facturaId,
  alCerrar,
}: {
  readonly facturaId: string;
  readonly alCerrar: () => void;
}) {
  const lectura = usarLectura<UnaFactura>('una_factura', { factura_id: facturaId });
  if (lectura.data === undefined) {
    return (
      <PanelLateral abierta alCerrar={alCerrar} titulo="Factura">
        {lectura.isError ? (
          <Aviso tono="mal" titulo="No se ha podido abrir esta factura">
            Puede que se haya quitado, o que sea de otro local.
          </Aviso>
        ) : (
          <Cargando que="la factura" lineas={4} />
        )}
      </PanelLateral>
    );
  }
  return <LaFicha datos={lectura.data} alCerrar={alCerrar} />;
}

function LaFicha({
  datos,
  alCerrar,
}: {
  readonly datos: UnaFactura;
  readonly alCerrar: () => void;
}) {
  const { cliente, permisos } = usarSesion();
  const navegar = useNavigate();
  const { ir } = usarPorPasos(FACTURAS);
  const refrescar = usarRefrescarCompras();
  const albaran = usarAbiertoEnLaDireccion('albaran');
  const otraFactura = usarAbiertoEnLaDireccion('factura');
  const f = datos.factura;
  const esAbono = f.tipo === 'abono';
  const nombre = `${esAbono ? 'Abono' : 'Factura'} ${f.numero}`;
  const puedeTocar = puedeEditar(permisos, 'dato.precio_de_compra');
  const [viendo, setViendo] = useState(false);
  const [quitando, setQuitando] = useState(false);
  const [haciendo, setHaciendo] = useState<'resolver' | 'quitar' | 'papel' | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const papel = usarLasHojasGuardadas(datos.papel, viendo);
  const elegir = usarElegirPapel([], (nuevos) => {
    setHaciendo('papel');
    setError(null);
    void subirElPapel(cliente, crypto.randomUUID(), nuevos, f.id).then(async (fallo) => {
      setHaciendo(null);
      if (fallo === null) await refrescar();
      else setError(fallo);
    });
  });

  const estado = f.comoVa;
  const como = estado?.como;
  const falta = datos.delPapel.find((a) => a.como === 'falta');
  const pendiente = como !== 'cuadra' && como !== 'resuelta';
  const hoy = f.fecha;

  async function resolver(resuelta: boolean) {
    setHaciendo('resolver');
    setError(null);
    const respuesta = await cliente.ejecutar('resolver_factura', { factura_id: f.id, resuelta });
    setHaciendo(null);
    if (respuesta.ok) await refrescar();
    else setError(respuesta.error);
  }
  async function quitar() {
    setHaciendo('quitar');
    setError(null);
    const respuesta = await cliente.ejecutar('quitar_factura', { factura_id: f.id });
    if (!respuesta.ok) {
      setHaciendo(null);
      setError(respuesta.error);
      return;
    }
    alCerrar();
    await refrescar();
  }
  const cambiar = () => {
    ir({ cambiar: f.id });
  };

  const loPrimero = !puedeTocar ? null : falta !== undefined && como === 'falta_albaran' ? (
    <BotonRedondo
      tono="principal"
      ancho
      icono={<IconoAnadir size={20} />}
      onClick={() => {
        void navegar(rutaDeLaQueFalta(f.id, falta.numero, f.proveedorId));
      }}
    >
      Registrar el albarán {falta.numero}
    </BotonRedondo>
  ) : datos.reclamar !== null && estado !== undefined && estado.reclamaCentimos > 0 ? (
    <BotonRedondo
      tono="principal"
      ancho
      icono={<IconoChat size={20} />}
      onClick={() => {
        ir({ reclamar: f.id });
      }}
    >
      {f.reclamadaEn === null
        ? `Reclamar los ${enEur(estado.reclamaCentimos)}`
        : 'Volver a reclamarlo'}
    </BotonRedondo>
  ) : como === 'sin_compras' || como === 'sin_precio' ? (
    <BotonRedondo tono="principal" ancho icono={<IconoEditar size={20} />} onClick={cambiar}>
      {como === 'sin_compras' ? 'Elegir qué compras cubre' : 'Poner lo que falta'}
    </BotonRedondo>
  ) : null;

  return (
    <PanelLateral abierta alCerrar={alCerrar} titulo={nombre}>
      <div className="flex flex-col gap-[14px] pt-e4">
        {error !== null && <ErrorEnCristiano error={error} />}
        {estado !== undefined && <ComoVa estado={estado} />}
        <div className="flex flex-col gap-[10px]">
          {loPrimero}
          {puedeTocar && pendiente && (
            <BotonRedondo
              ancho
              cargando={haciendo === 'resolver'}
              onClick={() => {
                void resolver(true);
              }}
            >
              Marcar como resuelta
            </BotonRedondo>
          )}
          {datos.papel.length > 0 ? (
            <BotonRedondo
              ancho
              icono={<IconoDocumento size={20} />}
              onClick={() => {
                setViendo(true);
              }}
            >
              {esAbono ? 'Ver el abono' : 'Ver la factura'}
            </BotonRedondo>
          ) : (
            puedeTocar && (
              <BotonRedondo
                ancho
                icono={<IconoDocumento size={20} />}
                cargando={elegir.preparando || haciendo === 'papel'}
                onClick={() => {
                  elegir.elegir('ficheros');
                }}
              >
                Añadir el PDF o una foto
              </BotonRedondo>
            )
          )}
          {elegir.noSeAbre !== null && (
            <p role="alert" className="text-secundario text-mal">
              {elegir.noSeAbre}
            </p>
          )}
          <LosSelectores papel={elegir} />
        </div>

        <Bloque>
          <Datos>
            <UnDato que="Proveedor">{f.proveedor}</UnDato>
            <UnDato que="Fecha">{diaYMes(f.fecha, hoy)}</UnDato>
            {f.venceEl !== null && <UnDato que="Vence">{diaYMes(f.venceEl, hoy)}</UnDato>}
            <UnDato que="Base, sin IVA">{enEur(f.baseCentimos)}</UnDato>
            {f.cargosCentimos !== undefined && f.cargosCentimos !== 0 && (
              <UnDato que={f.cargosCentimos > 0 ? 'De portes o envases' : 'De descuento'}>
                {enEur(Math.abs(f.cargosCentimos))}
              </UnDato>
            )}
            {f.totalCentimos !== null && (
              <UnDato que="Total, con IVA">{enEur(f.totalCentimos)}</UnDato>
            )}
            <UnDato
              que="La adjuntó"
              {...(datos.papel.length > 0 ? { debajo: 'Se guarda 6 años' } : {})}
            >
              {f.quienLaApunto ?? 'Alguien que ya no está'} ·{' '}
              {cuandoSeDejo(datos.registradaEn).replace(/^H/, 'h').replace(/^A/, 'a')}
            </UnDato>
            {typeof f.reclamadaEn === 'string' && (
              <UnDato que="Reclamada">{diaYMes(f.reclamadaEn.slice(0, 10), hoy)}</UnDato>
            )}
            {datos.arregla !== null && (
              <UnDato que="Es por">
                <Enlazado
                  alPulsar={() => {
                    otraFactura.abrir(datos.arregla?.id ?? '');
                  }}
                >
                  La factura {datos.arregla.numero}
                </Enlazado>
              </UnDato>
            )}
            {datos.suAbono !== null && (
              <UnDato que="Su abono">
                <Enlazado
                  alPulsar={() => {
                    otraFactura.abrir(datos.suAbono?.id ?? '');
                  }}
                >
                  {datos.suAbono.numero}
                </Enlazado>
              </UnDato>
            )}
            {f.notas !== null && f.notas !== '' && <UnDato que="Nota">{f.notas}</UnDato>}
          </Datos>
        </Bloque>

        {datos.albaranes.length > 0 && (
          <Bloque
            titulo={`Cubre ${String(datos.albaranes.length)} ${datos.albaranes.length === 1 ? 'compra' : 'compras'}`}
            junto="sin IVA"
          >
            <Filas>
              {datos.albaranes.map((a) => (
                <li key={a.id}>
                  <Fila
                    titulo={
                      a.tipo === 'devolucion'
                        ? `Devolución${a.numero === null ? '' : ` ${a.numero}`}`
                        : comoSeLlamaElPapel(a.papel, a.numero)
                    }
                    debajo={diaYMes(a.fecha, hoy)}
                    alPulsar={() => {
                      albaran.abrir(a.id);
                    }}
                  >
                    <b className="shrink-0 text-cuerpo font-semibold tabular-nums">
                      {enEur(signoDe(a, esAbono) * loQueSumaLaCompra(a, loFacturado(a)))}
                    </b>
                  </Fila>
                </li>
              ))}
            </Filas>
          </Bloque>
        )}

        {puedeTocar && (
          <div className="flex flex-col">
            {como === 'resuelta' && f.resueltaComo === 'a_mano' && (
              <BotonRedondo
                tono="texto"
                ancho
                cargando={haciendo === 'resolver'}
                onClick={() => {
                  void resolver(false);
                }}
              >
                Dejarla pendiente otra vez
              </BotonRedondo>
            )}
            <BotonRedondo tono="texto" ancho onClick={cambiar}>
              Cambiar qué compras cubre
            </BotonRedondo>
            <button
              type="button"
              onClick={() => {
                setQuitando(true);
              }}
              className="ms-0! min-h-[46px] w-full rounded-redondo text-[0.90625rem] font-semibold text-mal hover:bg-mal-suave"
            >
              {esAbono ? 'Quitar este abono' : 'Quitar esta factura'}
            </button>
          </div>
        )}
      </div>

      {viendo && (
        <VerLaFactura
          titulo={nombre}
          hojas={papel.hojas}
          noSePueden={papel.noSePueden}
          originales={datos.papel}
          alCerrar={() => {
            setViendo(false);
          }}
        />
      )}
      {quitando && (
        <Hoja
          abierta
          ajustada
          estrecha
          alCerrar={() => {
            setQuitando(false);
          }}
          titulo={`¿Quitar ${esAbono ? 'el abono' : 'la factura'} ${f.numero}?`}
        >
          <div className="flex flex-col gap-e4 pb-e2 pt-e3">
            {error !== null && <ErrorEnCristiano error={error} />}
            <p className="text-cuerpo text-texto-suave">
              {datos.albaranes.length === 0
                ? 'Deja de salir en Facturas.'
                : 'Sus compras vuelven a estar sin factura.'}
              {corrigio(datos) && ' Los precios que cambió vuelven a ser los de antes.'}
              {datos.papel.length > 0 && ' Su papel se borra a los 30 días.'}
            </p>
            <div className="grid grid-cols-2 gap-[10px] [&>*]:ms-0!">
              <BotonRedondo
                onClick={() => {
                  setQuitando(false);
                }}
              >
                Dejarla
              </BotonRedondo>
              <BotonRedondo
                tono="peligro"
                cargando={haciendo === 'quitar'}
                onClick={() => {
                  void quitar();
                }}
              >
                Quitarla
              </BotonRedondo>
            </div>
          </div>
        </Hoja>
      )}
    </PanelLateral>
  );
}

const loFacturado = (a: UnaFactura['albaranes'][number]): ReadonlyMap<string, number> =>
  new Map(
    a.lineas.flatMap((l) =>
      l.importeFacturadoCentimos === null || l.importeFacturadoCentimos === undefined
        ? []
        : [[l.id, l.importeFacturadoCentimos] as const],
    ),
  );

const corrigio = (datos: UnaFactura): boolean =>
  datos.albaranes.some((a) => loFacturado(a).size > 0);

function Enlazado({
  alPulsar,
  children,
}: {
  readonly alPulsar: () => void;
  readonly children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      className="font-semibold underline decoration-borde-fuerte underline-offset-2 hover:decoration-texto"
    >
      {children}
    </button>
  );
}
