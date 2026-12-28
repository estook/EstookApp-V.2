import { useState } from 'react';
import {
  BotonDelAppcc,
  FilaDelControl,
  MosaicoDelControl,
  Nota,
  PantallaDeUnTiron,
  TarjetaDeFilas,
  type ParaConfigurar,
} from '@estook/appcc';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { IconoTableta } from '@estook/iconos';
import { ErrorEnCristiano } from '@estook/ui';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { loPendienteDe, mandarLoPendiente } from '../sinConexion/cola.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { guardarLaLlaveDeLaTablet, RUTA_DE_LA_TABLET } from './laTabletDeCocina.ts';

/**
 * Poner el APPCC en la tablet de cocina (0236, láminas 2, 7 y 18; 0238). Se hace **en la propia tablet**, y al
 * ponerlo se cierra la sesión de quien lo pone: en la pared no se queda la cuenta de nadie.
 */
export function TabletDeCocina({ alCerrar }: { readonly alCerrar: () => void }) {
  const { cliente, yo, salir } = usarSesion();
  const lectura = usarLectura<ParaConfigurar>('appcc_para_configurar');
  const [haciendo, setHaciendo] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [sinSitio, setSinSitio] = useState(false);
  const [porSubir, setPorSubir] = useState(false);
  const tablets = lectura.data?.tablets ?? [];

  async function poner() {
    setError(null);
    // Se mira antes de pedir la llave: si aquí no se puede guardar, se quedaría una tablet puesta sin tablet.
    if (!guardarLaLlaveDeLaTablet('')) {
      setSinSitio(true);
      return;
    }
    guardarLaLlaveDeLaTablet(null);
    setHaciendo('poner');
    // Lo hecho sin internet es de quien está dentro: sube antes de salir, o no se sale.
    const suyo = yo?.personaId ?? '';
    await mandarLoPendiente(cliente, suyo);
    if (loPendienteDe(suyo).length > 0) {
      setHaciendo(null);
      setPorSubir(true);
      return;
    }
    setPorSubir(false);
    const puesta = await cliente.ejecutar<{ readonly llave: string }>(
      'poner_el_appcc_en_esta_tablet',
      {},
    );
    if (!puesta.ok) {
      setHaciendo(null);
      setError(puesta.error);
      return;
    }
    guardarLaLlaveDeLaTablet(puesta.datos.llave);
    // Sale del todo: ni su sesión ni lo que la app guardaba suyo se quedan en la pared.
    await salir();
    window.location.hash = RUTA_DE_LA_TABLET;
    window.location.reload();
  }

  async function quitar(id: string) {
    setError(null);
    setHaciendo(id);
    const quitada = await cliente.ejecutar('quitar_la_tablet_del_appcc', { terminal_id: id });
    setHaciendo(null);
    if (!quitada.ok) {
      setError(quitada.error);
      return;
    }
    await lectura.refetch();
  }

  return (
    <PantallaDeUnTiron
      nombre="Tablet de cocina"
      paso={[1, 1]}
      titulo="Tablet de cocina"
      guia="El APPCC del día, siempre a la vista. Cada uno toca su nombre y apunta."
      alCerrar={alCerrar}
      pie={
        <BotonDelAppcc
          alto
          icono={<IconoTableta size={26} />}
          cargando={haciendo === 'poner'}
          disabled={haciendo !== null}
          onClick={() => {
            void poner();
          }}
        >
          Usar esta tablet
        </BotonDelAppcc>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      {sinSitio && (
        <Nota tono="ambar">
          Este navegador no guarda nada al cerrarlo. Ábrelo en una ventana normal, no en una
          privada.
        </Nota>
      )}
      {porSubir && (
        <Nota tono="ambar">
          Hay cosas tuyas sin subir. En cuanto vuelva internet y suban, se puede poner.
        </Nota>
      )}
      <span className="flex justify-center py-[8px]">
        <MosaicoDelControl tipo="tablet" tamano={92} />
      </span>
      <Nota>
        Hazlo en la tablet que se va a quedar en la cocina. Tu sesión se cierra en ella: solo enseña
        el APPCC.
      </Nota>
      <Nota>
        Si la cocina ya tiene la pantalla de Estook TPV, no hace falta otra: allí sale el botón
        «APPCC».
      </Nota>
      {tablets.length > 0 && (
        <TarjetaDeFilas>
          {tablets.map((t) => (
            <FilaDelControl
              key={t.id}
              tipo="tablet"
              titulo={t.nombre}
              debajo="Enseña el APPCC"
              aLaDerecha={
                <BotonDelAppcc
                  tono="blanco"
                  cargando={haciendo === t.id}
                  disabled={haciendo !== null}
                  aria-label={`Quitar ${t.nombre}`}
                  onClick={() => {
                    void quitar(t.id);
                  }}
                >
                  Quitar
                </BotonDelAppcc>
              }
            />
          ))}
        </TarjetaDeFilas>
      )}
    </PantallaDeUnTiron>
  );
}
