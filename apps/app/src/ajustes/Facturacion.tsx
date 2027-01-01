import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { IconoInfo } from '@estook/iconos';
import {
  Aviso,
  Cargando,
  DeclaracionResponsable,
  ErrorEnCristiano,
  QuienHaceQue,
} from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { FalloDeLaApi } from '../datos/FalloDeLaApi.ts';
import { BotonDelDocumento } from '../documentos/BotonDelDocumento.tsx';
import type { MiFacturacion } from '../facturacion/contrato.ts';
import { ElTicketDePrueba } from '../facturacion/ElTicketDePrueba.tsx';
import { detalleDelPaso, estaHecho, porQueNoSeAbre } from '../facturacion/losPasos.ts';
import {
  PasoDeDondeTributa,
  PasoDeLaAutorizacion,
  PasoDeLaEmpresa,
  PasoDeLasSeries,
  PasoDeVerifacti,
} from '../facturacion/PasosDelAlta.tsx';
import { QuienLaLleva } from '../facturacion/QuienLaLleva.tsx';
import { SinEnvio } from '../facturacion/SinEnvio.tsx';
import { usarLaDeclaracion } from '../ganchos/usarLaFacturacion.ts';
import type { Ajuste } from '../pantallas/lasSeccionesDeAjustes.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { comoVa, type Estado } from './comoVanLosAjustes.ts';
import { usarLaHojaAbierta } from '../ganchos/usarLaHojaAbierta.ts';
import { Filas, type DeLaSeccion } from './Filas.tsx';
import { HojaDelAjuste } from './HojaDelAjuste.tsx';
import { Banda, FilaConInterruptor } from './piezas.tsx';

/**
 * **Ajustes › Facturación** (T6 · 1, decisión 0126; con su fila y su hoja por ajuste desde la 0272): los cinco
 * pasos del alta con lo que falta y quién lo hace, para dejarlo y seguir otro día; y lo que va con ella.
 *
 * Solo la ve quien lleva la facturación: la dirección, y a quien ella se la dé en «Quién la lleva» (0128).
 * **La autorización ante Hacienda, además, solo su titular.**
 */
export function Facturacion({ ajustes, sabe }: DeLaSeccion) {
  const { cliente, yo } = usarSesion();
  const { abierto, cerrar } = usarLaHojaAbierta('facturacion', ajustes);
  const consulta = useQuery({
    queryKey: ['mi_facturacion', yo?.local?.id ?? null],
    queryFn: async () => {
      const respuesta = await cliente.consultar<MiFacturacion>('mi_facturacion');
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
      return respuesta.datos;
    },
  });
  const lo = consulta.data;
  const pasos = ajustes.filter((a) => a.paso !== undefined);

  if (lo === undefined) {
    return (
      <>
        {consulta.isError && (
          <div className="mb-e4">
            {consulta.error instanceof FalloDeLaApi ? (
              <ErrorEnCristiano error={consulta.error.error} />
            ) : (
              <Aviso tono="mal" titulo="No se ha podido leer la facturación">
                Vuelve a intentarlo en un momento.
              </Aviso>
            )}
          </div>
        )}
        <Filas ajustes={pasos} sabe={sabe} />
      </>
    );
  }

  const releer = () => {
    void consulta.refetch();
  };
  const alCerrar = () => {
    cerrar();
    releer();
  };
  // Sin Pro (S1, 0147): la facturación es de Estook TPV. Se ve como estaba y no se toca; la API
  // lo cierra igual. Sin el dato (la API sin desplegar), como si lo llevara.
  const sinPro = yo?.cuenta?.conEstookTpv === false;
  const e = lo.empresa;
  const resto = ajustes.filter((a) => a.paso === undefined && leToca(a.id, lo, sinPro));
  const pideTuFactura = resto.find((a) => a.id === 'pide-tu-factura');
  const suHoja = [...pasos, ...resto].find((a) => a.id === abierto?.id);
  const antes = resto.filter((a) => a.id !== 'pide-tu-factura' && !VAN_DESPUES.includes(a.id));
  const despues = resto.filter((a) => VAN_DESPUES.includes(a.id));

  return (
    <>
      <LosAvisos lo={lo} sinPro={sinPro} />
      <Filas
        ajustes={pasos}
        sabe={sabe}
        pone={Object.fromEntries(
          pasos.map((a) => [a.id, a.paso === undefined ? undefined : detalleDelPaso(lo, a.paso)]),
        )}
        estados={Object.fromEntries(
          pasos.map((a): [string, Estado | undefined] => [
            a.id,
            a.paso !== undefined && estaHecho(lo, a.paso) ? 'bien' : comoVa(a.id, sabe).estado,
          ]),
        )}
      />
      {/* Sin envío (T6 · 3, 0158): la caja que firma, el certificado, los eventos y Hacienda. */}
      {!sinPro && e?.modalidad === 'sin_envio' && (
        <div className="mb-e4 flex flex-col gap-e4">
          <SinEnvio />
        </div>
      )}
      <Filas
        ajustes={antes}
        sabe={sabe}
        pone={{
          'quien-la-lleva': lo.quienLaLleva === null ? undefined : quienes(lo.quienLaLleva),
          'quien-hace-que': 'Facturas, devolver, corregir y anular',
          'ticket-de-prueba': 'Un ticket de prueba por la impresora de la caja',
        }}
      >
        {pideTuFactura !== undefined && (
          <PideTuFactura
            ajuste={pideTuFactura}
            puesto={lo.pideTuFactura}
            disabled={sinPro}
            alCambiar={releer}
          />
        )}
      </Filas>
      <Filas
        ajustes={despues}
        sabe={sabe}
        pone={{
          declaracion: 'Lo que Estook declara a Hacienda',
          'pasar-a-real': 'Ahora estás en pruebas',
        }}
      />
      {suHoja !== undefined && (
        <LaHoja ajuste={suHoja} lo={lo} sinPro={sinPro} alCerrar={alCerrar} alCambiar={releer} />
      )}
    </>
  );
}

const VAN_DESPUES: readonly string[] = ['declaracion', 'pasar-a-real'];

/** Lo que va con la facturación, según cómo esté el alta y quién mire. */
function leToca(id: string, lo: MiFacturacion, sinPro: boolean): boolean {
  switch (id) {
    // Los dos son de la dirección: a los demás, la API les dice que no.
    case 'quien-la-lleva':
    case 'quien-hace-que':
      return !sinPro && lo.quienLaLleva !== null;
    // Con el alta lista y en pruebas (T6 · 2 · 1, 0136): en real no se imprime nada de mentira.
    case 'ticket-de-prueba':
      return !sinPro && lo.como.estado === 'lista' && lo.empresa?.entorno === 'pruebas';
    case 'pasar-a-real':
      return lo.empresa?.entorno !== 'real';
    default:
      return true;
  }
}

/** «Lucía y Gestoría Cantábrico», «Lucía, Iker y 2 más». */
function quienes(personas: NonNullable<MiFacturacion['quienLaLleva']>): string {
  const nombres = personas.filter((p) => p.siempre || p.laLleva).map((p) => p.nombre);
  if (nombres.length <= 2) return nombres.join(' y ');
  return `${nombres.slice(0, 2).join(', ')} y ${String(nombres.length - 2)} más`;
}

/** Arriba, cómo está el alta: lo que le pasa, si le pasa algo; y si es en pruebas, que lo es. */
function LosAvisos({ lo, sinPro }: { readonly lo: MiFacturacion; readonly sinPro: boolean }) {
  const e = lo.empresa;
  const enReal = e?.entorno === 'real';
  return (
    <>
      <Banda icono={IconoInfo}>
        {enReal
          ? 'Facturas de verdad: cada ticket queda registrado como pide la ley.'
          : e?.modalidad === 'fuera_sii'
            ? 'Estás en pruebas: nada llega a Hacienda.'
            : 'Estás en pruebas: nada llega a Hacienda. VERI*FACTU obliga a los restaurantes desde el 6 de octubre de 2028.'}
        {lo.como.estado === 'lista' &&
          ' El alta está terminada: las facturas se hacen en Negocio › Dinero › Tickets y facturas.'}
      </Banda>
      <div className="mb-e4 flex flex-col gap-e3 empty:hidden">
        {sinPro && <LaFacturacionEsDePro conEmpresa={e !== null} />}
        {e?.dePruebas === true && (
          <Aviso tono="info" titulo="La empresa de pruebas de Verifacti">
            La ha puesto Estook para probar: lo que se emita aquí nunca es de verdad.
          </Aviso>
        )}
        {!lo.conectada && (
          <Aviso tono="info" titulo="La facturación todavía no está conectada">
            Puedes dejar hechos los primeros pasos. El alta en Verifacti y la autorización se hacen
            cuando Estook la conecte.
          </Aviso>
        )}
        {lo.como.estado === 'parada' && (
          <Aviso
            tono={lo.como.parada.todaviaNo ? 'info' : 'atencion'}
            titulo={lo.como.parada.titulo}
          >
            {lo.como.parada.porque}
          </Aviso>
        )}
      </div>
    </>
  );
}

function LaFacturacionEsDePro({ conEmpresa }: { readonly conEmpresa: boolean }) {
  return (
    <Aviso tono="info" titulo="La facturación es de Estook TPV, que es de Pro">
      {conEmpresa
        ? 'Se queda como estaba: tus tickets y facturas siguen en Negocio › Dinero, y ahí puedes hacer la factura de un ticket ya cobrado o corregirlo. Para cambiar el alta, pasa a Pro.'
        : 'Con Pro, aquí se da de alta para hacer tickets y facturas.'}
    </Aviso>
  );
}

function PideTuFactura({
  ajuste,
  puesto,
  disabled,
  alCambiar,
}: {
  readonly ajuste: Ajuste;
  readonly puesto: boolean;
  readonly disabled: boolean;
  readonly alCambiar: () => void;
}) {
  const { cliente } = usarSesion();
  const [cambiando, setCambiando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  return (
    <FilaConInterruptor
      ajuste={ajuste}
      pone="Un QR al final del ticket: el cliente la pide con su móvil y le llega al correo"
      puesto={puesto}
      disabled={disabled || cambiando}
      alCambiar={(encendido) => {
        setCambiando(true);
        setError(null);
        void cliente.ejecutar('poner_pide_tu_factura', { encendido }).then((r) => {
          setCambiando(false);
          if (!r.ok) setError(r.error);
          alCambiar();
        });
      }}
    >
      {error !== null && (
        <div className="px-e4 pb-e4">
          <ErrorEnCristiano error={error} />
        </div>
      )}
    </FilaConInterruptor>
  );
}

// ── Las hojas ────────────────────────────────────────────────────────────────

function LaHoja({
  ajuste,
  lo,
  sinPro,
  alCerrar,
  alCambiar,
}: {
  readonly ajuste: Ajuste;
  readonly lo: MiFacturacion;
  readonly sinPro: boolean;
  readonly alCerrar: () => void;
  readonly alCambiar: () => void;
}) {
  const { cliente } = usarSesion();
  const { paso } = ajuste;
  if (paso !== undefined) {
    const no = porQueNoSeAbre(lo, paso);
    if (sinPro || no !== null) {
      return (
        <HojaDelAjuste ajuste={ajuste} pie="nada" alCerrar={alCerrar}>
          {sinPro || no === null ? (
            <LaFacturacionEsDePro conEmpresa={lo.empresa !== null} />
          ) : (
            <Aviso tono={no.tono} titulo={no.titulo}>
              {no.porque}
            </Aviso>
          )}
        </HojaDelAjuste>
      );
    }
    return (
      <HojaDelAjuste
        ajuste={ajuste}
        // La autorización lleva sus botones dentro; la empresa de pruebas solo se mira o se quita.
        pie={paso === 5 || (paso === 1 && lo.empresa?.dePruebas === true) ? 'nada' : 'guardar'}
        alCerrar={alCerrar}
      >
        {paso === 1 && <PasoDeLaEmpresa lo={lo} alAcabar={alCerrar} />}
        {paso === 2 && <PasoDeDondeTributa lo={lo} alAcabar={alCerrar} />}
        {paso === 3 && <PasoDeLasSeries lo={lo} alAcabar={alCerrar} />}
        {paso === 4 && <PasoDeVerifacti lo={lo} alAcabar={alCerrar} />}
        {paso === 5 && <PasoDeLaAutorizacion lo={lo} />}
      </HojaDelAjuste>
    );
  }

  switch (ajuste.id) {
    case 'quien-la-lleva':
      return (
        <HojaDelAjuste ajuste={ajuste} pie="listo" alCerrar={alCerrar}>
          <QuienLaLleva personas={lo.quienLaLleva ?? []} alCambiar={alCambiar} />
        </HojaDelAjuste>
      );
    case 'quien-hace-que':
      return (
        <HojaDelAjuste ajuste={ajuste} pie="listo" alCerrar={alCerrar}>
          <QuienHaceQue cliente={cliente} />
        </HojaDelAjuste>
      );
    case 'ticket-de-prueba':
      return (
        <HojaDelAjuste ajuste={ajuste} pie="guardar" alCerrar={alCerrar}>
          <ElTicketDePrueba />
        </HojaDelAjuste>
      );
    case 'declaracion':
      return (
        <HojaDelAjuste ajuste={ajuste} pie="nada" amplia alCerrar={alCerrar}>
          <LaDeclaracion />
        </HojaDelAjuste>
      );
    case 'pasar-a-real':
      return (
        <HojaDelAjuste ajuste={ajuste} pie="nada" alCerrar={alCerrar}>
          <Aviso tono="info" titulo="Ahora estás en pruebas">
            Cuando Estook tenga la revisión del asesor y lo demás que pide la ley, lo encendemos
            nosotros y te avisamos. Lo que hagas en pruebas no pasa a real: allí los números
            empiezan en 1.
          </Aviso>
        </HojaDelAjuste>
      );
    default:
      return null;
  }
}

/** La declaración responsable de Estook como programa de facturación, para leerla y en PDF. */
function LaDeclaracion() {
  const declaracion = usarLaDeclaracion();
  if (declaracion.isLoading) return <Cargando que="la declaración" lineas={4} />;
  if (declaracion.error instanceof FalloDeLaApi) {
    return <ErrorEnCristiano error={declaracion.error.error} />;
  }
  return declaracion.data === undefined ? null : (
    <DeclaracionResponsable
      datos={declaracion.data}
      pdf={
        <BotonDelDocumento
          consulta="la_declaracion_responsable_en_pdf"
          parametros={{}}
          texto="Descargarla en PDF"
        />
      }
    />
  );
}
