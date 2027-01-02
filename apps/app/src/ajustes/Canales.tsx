import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { NOMBRE_DE_COMO_SE_CIERRA, type ComoSeCierra } from '@estook/dominio';
import { puedeEditar } from '@estook/permisos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { ErrorEnCristiano } from '@estook/ui';
import { usarComoSeCierra } from '../ganchos/usarComoSeCierra.ts';
import { CLAVE_DE_COMO_VAN } from '../ganchos/usarLosAjustes.ts';
import type { Ajuste } from '../pantallas/lasSeccionesDeAjustes.ts';
import { ComoEntranTusVentas } from '../servicio/ComoEntranTusVentas.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import { comoVa } from './comoVanLosAjustes.ts';
import { LaHojaDelCartelDeEnvases } from './CartelDeEnvases.tsx';
import { BloqueDeEstookTpv, LaHojaDePro, LaHojaDeVincular } from './EstookTpv.tsx';
import { usarLaHojaAbierta } from '../ganchos/usarLaHojaAbierta.ts';
import { Filas, type DeLaSeccion } from './Filas.tsx';
import { HojaDelAjuste } from './HojaDelAjuste.tsx';
import { FilaConInterruptor } from './piezas.tsx';
import { LaHojaDeGlovo, LaHojaDeUber } from './Plataformas.tsx';

/**
 * **Ajustes › Ventas y canales** (0272): todo por donde entra una venta. Estook TPV arriba, con su color y sus
 * dos descargas; debajo, la carta, los pedidos online, Uber Eats, Glovo y las reservas, cada uno con cómo
 * está; lo que se ajusta en otra pantalla dice en cuál y lleva allí.
 */
export function Canales({ ajustes, sabe, soloMirar }: DeLaSeccion) {
  const { yo, permisos } = usarSesion();
  const { search } = useLocation();
  const navegar = useNavigate();
  const { abierto, cerrar } = usarLaHojaAbierta('canales', ajustes);
  const estookTpv = ajustes.find((a) => a.id === 'estook-tpv');
  const losMenus = ajustes.find((a) => a.id === 'tu-carta');
  const conPro = yo?.cuenta?.conEstookTpv !== false;
  const sinTpv = ajustes.some((a) => a.id === 'tus-ventas');

  // De vuelta de Uber (`?uber=elige`, 0183): a su hoja, a elegir la tienda o a ver qué ha fallado.
  const deVueltaDeUber = new URLSearchParams(search).has('uber');
  useEffect(() => {
    if (deVueltaDeUber) void navegar('/ajustes/canales#uber-eats', { replace: true });
  }, [deVueltaDeUber, navegar]);

  return (
    <>
      {estookTpv !== undefined && (
        <BloqueDeEstookTpv
          conPro={conPro}
          conCobro={(sabe.van?.cobro ?? null) !== null}
          puedeVincular={puedeEditar(permisos, 'accion.vincular_aparatos')}
          pone={comoVa('estook-tpv', sabe).pone}
          alAbrir={() => {
            void navegar('/ajustes/canales#estook-tpv');
          }}
        />
      )}
      {sinTpv ? (
        <FilasConTusVentas ajustes={ajustes} sabe={sabe} losMenus={losMenus} no={soloMirar} />
      ) : (
        <Filas ajustes={lasDemas(ajustes)} sabe={sabe}>
          {losMenus !== undefined && <LosMenus ajuste={losMenus} disabled={soloMirar} />}
        </Filas>
      )}
      {abierto !== null && (
        <LaHoja
          ajuste={abierto}
          conPro={conPro}
          seSolto={comoVa('uber-eats', sabe).estado === 'mal' ? (sabe.uberSeSolto ?? null) : null}
          cobraElEnvase={sabe.van?.pedidosOnline?.cobraElEnvase === true}
          alCerrar={cerrar}
        />
      )}
    </>
  );
}

const lasDemas = (ajustes: readonly Ajuste[]) =>
  ajustes.filter((a) => a.id !== 'estook-tpv' && a.id !== 'tu-carta');

/** Sin Estook TPV, cómo entran las ventas es una elección, y su fila dice la que hay. */
function FilasConTusVentas({
  ajustes,
  sabe,
  losMenus,
  no,
}: {
  readonly ajustes: readonly Ajuste[];
  readonly sabe: DeLaSeccion['sabe'];
  readonly losMenus: Ajuste | undefined;
  readonly no: boolean;
}) {
  const como = usarComoSeCierra().data;
  return (
    <Filas
      ajustes={lasDemas(ajustes)}
      sabe={sabe}
      pone={{
        'tus-ventas':
          como === undefined
            ? undefined
            : como.comoSeCierra === 'tpv' && como.tpv !== null
              ? `Lo trae mi TPV · ${como.tpv}`
              : NOMBRE_DE_COMO_SE_CIERRA[como.comoSeCierra as ComoSeCierra],
      }}
    >
      {losMenus !== undefined && <LosMenus ajuste={losMenus} disabled={no} />}
    </Filas>
  );
}

function LaHoja({
  ajuste,
  conPro,
  seSolto,
  cobraElEnvase,
  alCerrar,
}: {
  readonly ajuste: Ajuste;
  readonly conPro: boolean;
  readonly seSolto: string | null;
  readonly cobraElEnvase: boolean;
  readonly alCerrar: () => void;
}) {
  const { permisos } = usarSesion();
  switch (ajuste.id) {
    case 'estook-tpv':
      if (!conPro) return <LaHojaDePro ajuste={ajuste} alCerrar={alCerrar} />;
      return puedeEditar(permisos, 'accion.vincular_aparatos') ? (
        <LaHojaDeVincular ajuste={ajuste} alCerrar={alCerrar} />
      ) : null;
    case 'uber-eats':
      return <LaHojaDeUber ajuste={ajuste} seSolto={seSolto} alCerrar={alCerrar} />;
    case 'glovo':
      return <LaHojaDeGlovo ajuste={ajuste} alCerrar={alCerrar} />;
    case 'cartel-de-envases':
      return (
        <LaHojaDelCartelDeEnvases
          ajuste={ajuste}
          cobraElEnvase={cobraElEnvase}
          alCerrar={alCerrar}
        />
      );
    case 'tus-ventas':
      return (
        <HojaDelAjuste ajuste={ajuste} pie="listo" alCerrar={alCerrar}>
          <ComoEntranTusVentas modo="ajustes" />
        </HojaDelAjuste>
      );
    // La carta, los pedidos y las reservas se ajustan en su pantalla; los menús, en su fila.
    default:
      return null;
  }
}

/**
 * «¿Tu local sirve menús?» (Richi, 21-oct, 0103). Apagado, Carta › Menús no sale; encendido, el menú del día
 * nace hecho. Es lo mismo que se pregunta la primera vez que se abre Menús.
 */
function LosMenus({ ajuste, disabled }: { readonly ajuste: Ajuste; readonly disabled: boolean }) {
  const { cliente, yo, permisos, refrescar } = usarSesion();
  const cache = useQueryClient();
  // Lo pulsado, mientras se guarda y se relee la sesión: sin esto, el interruptor volvía un momento a
  // como estaba (y una prueba lo cazó con la máquina cargada).
  const [pulsado, setPulsado] = useState<boolean | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const sirve = pulsado ?? yo?.local?.sirveMenus === true;

  async function cambiar(nuevo: boolean) {
    setPulsado(nuevo);
    setError(null);
    const respuesta = await cliente.ejecutar('sirve_menus', { sirve: nuevo });
    if (respuesta.ok) {
      await Promise.all([
        refrescar(),
        cache.invalidateQueries({ queryKey: ['mis_menus'] }),
        cache.invalidateQueries({ queryKey: [CLAVE_DE_COMO_VAN] }),
      ]);
    } else {
      setError(respuesta.error);
    }
    setPulsado(null);
  }

  return (
    <FilaConInterruptor
      ajuste={ajuste}
      pone={sirve ? 'Carta › Menús sale en la app' : 'Carta › Menús no sale en la app'}
      puesto={sirve}
      disabled={disabled || pulsado !== null || !puedeEditar(permisos, 'app.carta')}
      alCambiar={(nuevo) => {
        void cambiar(nuevo);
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
