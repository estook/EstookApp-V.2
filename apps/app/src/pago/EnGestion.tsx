import type { ReactNode } from 'react';
import { centimos, conSimbolo, plural } from '@estook/dominio';
import { Boton, ErrorEnCristiano } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { ComoFunciona } from './ComoFunciona.tsx';
import { losQueSeContratan, type MiSuscripcion } from './contrato.ts';
import { elDiaSinAno } from './elDia.ts';
import { FogonEsteMes } from './FogonEsteMes.tsx';
import type { DatosDeLaFactura } from './LosDatosDeLaFactura.tsx';
import { PasarAPro } from './PasarAPro.tsx';
import '../centro/centro.css';
import { conSuOferta, loQueLeQuedaDeSuOferta } from './susOfertas.ts';
import './planes.css';

/** Cuándo se cobra otra vez, o cuándo se acaba. */
function loQueViene(s: MiSuscripcion): string {
  const dia = s.como === 'prueba' ? s.pruebaHasta : s.periodoHasta;
  if (dia === null) return '';
  if (s.cancelaAlAcabar) return ` · se cancela el ${elDiaSinAno(dia)}`;
  // Con un restaurante que se cierra, el próximo cobro ya es por uno menos (0234).
  if (s.pide?.soloPorCerrar === true && s.pide.cuota !== null) {
    return ` · desde el ${elDiaSinAno(s.pide.el)}, ${conSimbolo(centimos(conSuOferta(s, s.pide, s.pide.cuota)))} por ${plural(s.pide.locales, 'local', 'locales')}`;
  }
  return ` · el próximo cobro, el ${elDiaSinAno(dia)}`;
}

/**
 * **Tu suscripción de Gestión** (0232, lámina 11): lo que pagas, lo de Fogón este mes y la única puerta a
 * Pro. En el resto de la app no sale ningún botón que no se pueda usar.
 */
export function EnGestion({
  s,
  avisos,
  restaurantes,
  pasando,
  cancelando,
  cambiandoCada,
  ocupado,
  abriendo,
  error,
  alAbrirRecibos,
  alCancelar,
  alCambiarCada,
  alVerPro,
  alPasar,
}: {
  readonly s: MiSuscripcion;
  /** Lo pedido, el cobro que falla, la pregunta de cancelar: lo de todos los planes. */
  readonly avisos: ReactNode;
  /** Sus restaurantes, si tiene más de uno: cerrar uno y volver a abrirlo (0234). */
  readonly restaurantes: ReactNode;
  readonly pasando: boolean;
  readonly cancelando: boolean;
  readonly cambiandoCada: boolean;
  readonly ocupado: boolean;
  readonly abriendo: boolean;
  readonly error: ErrorDeLaApi | null;
  readonly alAbrirRecibos: () => void;
  readonly alCancelar: () => void;
  readonly alCambiarCada: () => void;
  readonly alVerPro: (ver: boolean) => void;
  readonly alPasar: (momento: number, factura: DatosDeLaFactura | null) => void;
}) {
  if (pasando) {
    return (
      <PasarAPro
        s={s}
        ocupado={ocupado}
        error={error}
        alPasar={alPasar}
        alVolver={() => {
          alVerPro(false);
        }}
      />
    );
  }
  const debe = s.como === 'impago' || s.como === 'solo_lectura';
  const alAno = s.intervalo === 'ano';
  const suOferta = loQueLeQuedaDeSuOferta(s);
  return (
    <div className="cc">
      <section className="cc-tarjeta pl-suscripcion" aria-label="Tu plan">
        <div className="arriba">
          <div>
            <h2>Gestión</h2>
            <p>
              {s.cuota === null
                ? ''
                : `${conSimbolo(centimos(s.suOferta?.cuota ?? s.cuota))} + IVA ${alAno ? 'al año' : 'al mes'} · `}
              {plural(s.locales, 'local', 'locales')}
              {loQueViene(s)}
            </p>
            {suOferta !== null && <p>{suOferta}</p>}
          </div>
          <div className="botones">
            <Boton
              tono={debe ? 'principal' : 'secundario'}
              cargando={abriendo}
              textoCargando="Abriendo"
              onClick={alAbrirRecibos}
            >
              {debe ? 'Pagar ahora' : 'Mis recibos'}
            </Boton>
            {!s.cancelaAlAcabar && !cancelando && (
              <Boton tono="texto" onClick={alCancelar}>
                Cancelar
              </Boton>
            )}
          </div>
        </div>
        <div className="debajo">
          {avisos}
          {error !== null && <ErrorEnCristiano error={error} />}
          {!debe &&
            !s.cancelaAlAcabar &&
            !cancelando &&
            !cambiandoCada &&
            (s.pide ?? null) === null && (
              <button
                type="button"
                className="text-secundario font-medium underline underline-offset-4"
                onClick={alCambiarCada}
              >
                {alAno ? 'Prefiero pagar cada mes' : 'Pagar cada año, con 1 mes gratis'}
              </button>
            )}
        </div>
      </section>

      {restaurantes}

      <FogonEsteMes />

      {losQueSeContratan(s).includes('pro') && !debe && (
        <section className="cc-tarjeta pl-invita" aria-label="Pasar a Pro">
          <div>
            <h2>Pasa a Pro: la gestión y el TPV, juntos</h2>
            <p>
              Cada venta queda en Estook al momento, sus ingredientes se descuentan del almacén y
              ves qué platos te dejan más. Todo lo que ya tienes sigue igual.
            </p>
          </div>
          <button
            type="button"
            className="cc-boton principal"
            onClick={() => {
              alVerPro(true);
            }}
          >
            Ver qué cambia con Pro
          </button>
        </section>
      )}

      <ComoFunciona diasDePrueba={null} enGestion />
    </div>
  );
}
