import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  LaEmpresaEnElPapel,
  PapelConLogo,
  SitioDelLogo,
  TamanoDelLogo,
} from '@estook/dominio';
import { FalloDeLaApi, type ErrorDeLaApi } from '@estook/cliente-api';
import { IconoHecho, IconoImprimir, IconoSubir } from '@estook/iconos';
import { Aviso, Boton, ErrorEnCristiano, Esqueleto } from '@estook/ui';
import { CLAVE_DE_COMO_VAN } from '../ganchos/usarLosAjustes.ts';
import { abrirElLogo, losPuntosDelLogo } from '../marca/elLogoDelTicket.ts';
import type { Ajuste } from '../pantallas/lasSeccionesDeAjustes.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { NOMBRE_DEL_TAMANO } from './comoVanLosAjustes.ts';
import type { ComoVaElLogoDelTicket } from './contrato.ts';
import { HojaDelAjuste } from './HojaDelAjuste.tsx';
import { AlPie } from './piezas.tsx';
import { TicketDeEjemplo } from './TicketDeEjemplo.tsx';

const TAMANOS = (['pequeno', 'mediano', 'grande'] as const).map((valor) => ({
  valor,
  nombre: NOMBRE_DEL_TAMANO[valor],
}));
const SITIOS: readonly { readonly valor: SitioDelLogo; readonly nombre: string }[] = [
  { valor: 'arriba', nombre: 'Arriba' },
  { valor: 'al_final', nombre: 'Al final' },
];
const PAPELES: readonly { readonly valor: PapelConLogo; readonly nombre: string }[] = [
  { valor: 80, nombre: '80 mm' },
  { valor: 58, nombre: '58 mm' },
];

function Elegir<T extends string | number>({
  que,
  opciones,
  valor,
  alElegir,
}: {
  readonly que: string;
  readonly opciones: readonly { readonly valor: T; readonly nombre: string }[];
  readonly valor: T;
  readonly alElegir: (valor: T) => void;
}) {
  return (
    <div className="aj-tamano">
      <p>{que}</p>
      <div role="radiogroup" aria-label={que}>
        {opciones.map((o) => (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={o.valor === valor}
            onClick={() => {
              alElegir(o.valor);
            }}
          >
            {o.nombre}
          </button>
        ))}
      </div>
    </div>
  );
}

const entreComillas = (nombres: readonly string[]) =>
  nombres
    .map((n) => `«${n}»`)
    .join(', ')
    .replace(/, (?=[^,]*$)/, ' y ');

/** Las impresoras por las que el ticket sale sin logo, antes de guardarlo. */
function LasQueNo({ va }: { readonly va: ComoVaElLogoDelTicket }) {
  const noPueden = va.sinLogoEn.filter((i) => i.porque === 'no_puede').map((i) => i.nombre);
  const sinProbar = va.sinLogoEn.filter((i) => i.porque === 'sin_probar').map((i) => i.nombre);
  return (
    <>
      {noPueden.length > 0 && (
        <Aviso
          tono="atencion"
          titulo={
            noPueden.length === 1
              ? `La impresora ${entreComillas(noPueden)} no imprime imágenes`
              : `Las impresoras ${entreComillas(noPueden)} no imprimen imágenes`
          }
        >
          {noPueden.length === 1 ? 'En ella' : 'En ellas'} el ticket sale sin logo, como hasta
          ahora.
          {va.conLogoEn.length > 0 && ` En ${entreComillas(va.conLogoEn)} sí sale.`}
        </Aviso>
      )}
      {sinProbar.length > 0 && (
        <Aviso
          tono="atencion"
          titulo={`No sabemos si ${entreComillas(sinProbar)} ${sinProbar.length === 1 ? 'imprime' : 'imprimen'} imágenes`}
        >
          Hasta saberlo, su ticket sale sin logo. En la caja, en Impresoras y cajón,{' '}
          {sinProbar.length === 1
            ? 'quítala y vuelve a añadirla: al añadirla se comprueba.'
            : 'quítalas y vuelve a añadirlas: al añadirlas se comprueban.'}
        </Aviso>
      )}
    </>
  );
}

/** «Todavía no has subido tu logo»: es el mismo de «Logo y color», y no se pide dos veces. */
function SinLogo({ ajuste, alCerrar }: { readonly ajuste: Ajuste; readonly alCerrar: () => void }) {
  const navegar = useNavigate();
  return (
    <HojaDelAjuste ajuste={ajuste} pie="guardar" alCerrar={alCerrar}>
      <Aviso tono="info" titulo="Todavía no has subido tu logo">
        Súbelo una vez y sale en la carta, en la tienda y, si quieres, en el ticket.
      </Aviso>
      <AlPie>
        <Boton
          tono="principal"
          icono={<IconoSubir size={18} />}
          onClick={() => {
            void navegar('/ajustes/local#tu-marca');
          }}
        >
          Subir mi logo
        </Boton>
      </AlPie>
    </HojaDelAjuste>
  );
}

/** **El logo del local en el ticket** (0277, 3; 0280): si sale, su tamaño y su sitio, con el ticket delante. */
export function LaHojaDelLogoEnElTicket({
  ajuste,
  soloMirar,
  alCerrar,
}: {
  readonly ajuste: Ajuste;
  readonly soloMirar: boolean;
  readonly alCerrar: () => void;
}) {
  const { cliente, yo } = usarSesion();
  const local = yo?.local ?? null;
  const consulta = useQuery({
    queryKey: ['el_logo_del_ticket', local?.id ?? null],
    queryFn: async () => {
      const respuesta = await cliente.consultar<ComoVaElLogoDelTicket>('el_logo_del_ticket');
      if (!respuesta.ok) throw new FalloDeLaApi(respuesta.error);
      return respuesta.datos;
    },
    enabled: local !== null && local.logo !== null,
  });
  if (local === null) return null;
  if (local.logo === null) return <SinLogo ajuste={ajuste} alCerrar={alCerrar} />;
  if (consulta.data === undefined) {
    return (
      <HojaDelAjuste ajuste={ajuste} pie="nada" ancho={860} alCerrar={alCerrar}>
        {consulta.error instanceof FalloDeLaApi ? (
          <ErrorEnCristiano error={consulta.error.error} />
        ) : (
          <Esqueleto alto={412} />
        )}
      </HojaDelAjuste>
    );
  }
  return (
    <ElegirElLogo
      ajuste={ajuste}
      va={consulta.data}
      logo={local.logo}
      empresa={
        consulta.data.empresa ?? {
          local: local.nombre,
          nombre: 'Tu empresa, S.L.',
          nif: 'B00000000',
          domicilio: 'Calle de tu local, 12, 28005 Madrid',
        }
      }
      soloMirar={soloMirar}
      alCerrar={alCerrar}
    />
  );
}

function ElegirElLogo({
  ajuste,
  va,
  logo,
  empresa,
  soloMirar,
  alCerrar,
}: {
  readonly ajuste: Ajuste;
  readonly va: ComoVaElLogoDelTicket;
  readonly logo: string;
  readonly empresa: LaEmpresaEnElPapel;
  readonly soloMirar: boolean;
  readonly alCerrar: () => void;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  // Quien lo abre por primera vez viene a ponerlo: sale ya marcado, y hasta «Guardar» no cambia nada.
  const [puesto, setPuesto] = useState(va.puesto || !va.yaElegido);
  const [tamano, setTamano] = useState<TamanoDelLogo>(va.tamano);
  const [sitio, setSitio] = useState<SitioDelLogo>(va.sitio);
  const [papel, setPapel] = useState<PapelConLogo>(va.papel);
  const [imagen, setImagen] = useState<HTMLImageElement | 'no_llega' | null>(null);
  const [trabajando, setTrabajando] = useState<'guardar' | 'probar' | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [probadoEn, setProbadoEn] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    abrirElLogo(logo).then(
      (i) => {
        if (vivo) setImagen(i);
      },
      () => {
        if (vivo) setImagen('no_llega');
      },
    );
    return () => {
      vivo = false;
    };
  }, [logo]);

  const puntos = useMemo(
    () => (imagen === null || imagen === 'no_llega' ? null : losPuntosDelLogo(imagen, tamano)),
    [imagen, tamano],
  );
  const noSeVe = imagen !== null && imagen !== 'no_llega' && puntos === null;

  // Para quitarlo no hace falta el logo; para ponerlo, sí.
  const faltaElLogo = puesto && puntos === null;

  async function guardar() {
    if (faltaElLogo) return;
    setTrabajando('guardar');
    setError(null);
    const respuesta = await cliente.ejecutar('guardar_el_logo_del_ticket', {
      puesto,
      tamano,
      sitio,
      ...puntos,
    });
    if (!respuesta.ok) {
      setError(respuesta.error);
      setTrabajando(null);
      return;
    }
    await Promise.all(
      ['el_logo_del_ticket', CLAVE_DE_COMO_VAN].map((clave) =>
        cache.invalidateQueries({ queryKey: [clave] }),
      ),
    );
    alCerrar();
  }

  async function probar() {
    if (puntos === null) return;
    setTrabajando('probar');
    setError(null);
    setProbadoEn(null);
    const respuesta = await cliente.ejecutar<{ impresora: string }>('probar_el_logo_del_ticket', {
      sitio,
      ...puntos,
    });
    setTrabajando(null);
    if (respuesta.ok) setProbadoEn(respuesta.datos.impresora);
    else setError(respuesta.error);
  }

  return (
    <HojaDelAjuste
      ajuste={ajuste}
      pie="guardar"
      ancho={860}
      sinAhoraNo
      soloMirar={soloMirar}
      alCerrar={alCerrar}
    >
      <div className="aj-logo-del-ticket">
        <TicketDeEjemplo
          empresa={empresa}
          logo={puesto && puntos !== null ? (papel === 58 ? puntos.para58 : puntos.para80) : null}
          sitio={sitio}
          papel={papel}
        />
        <div className="grid content-start gap-[14px] md:gap-[18px]">
          {error !== null && <ErrorEnCristiano error={error} />}
          {probadoEn !== null && (
            <Aviso tono="bien" titulo={`Enviado a «${probadoEn}»`}>
              Sale en unos segundos, con la caja encendida.
            </Aviso>
          )}
          {imagen === 'no_llega' && (
            <Aviso tono="mal" titulo="No hemos podido abrir tu logo">
              Cierra y vuelve a entrar. Si sigue igual, súbelo otra vez en «Logo y color».
            </Aviso>
          )}
          {noSeVe && (
            <Aviso tono="atencion" titulo="Tu logo es blanco, y en el papel no se vería">
              Sube en «Logo y color» uno con color, o con el fondo transparente.
            </Aviso>
          )}
          {puesto && <LasQueNo va={va} />}
          <button
            type="button"
            role="checkbox"
            aria-checked={puesto}
            className="aj-casilla"
            onClick={() => {
              setPuesto(!puesto);
            }}
          >
            <i aria-hidden>{puesto && <IconoHecho size={18} />}</i>
            <span>
              <b>Poner mi logo en el ticket</b>
              <small>El que ya subiste en «Logo y color»</small>
            </span>
          </button>
          <Elegir que="Tamaño" opciones={TAMANOS} valor={tamano} alElegir={setTamano} />
          <Elegir que="Sitio" opciones={SITIOS} valor={sitio} alElegir={setSitio} />
          <Elegir que="Tu papel" opciones={PAPELES} valor={papel} alElegir={setPapel} />
          <p className="aj-nota">
            Sale en negro, como todo en el ticket. El QR de Hacienda va siempre el primero, y tus
            datos no se mueven.
          </p>
        </div>
      </div>
      <AlPie>
        <Boton
          icono={<IconoImprimir size={18} />}
          disabled={!puesto || puntos === null || trabajando !== null}
          cargando={trabajando === 'probar'}
          textoCargando="Enviándolo"
          onClick={() => {
            void probar();
          }}
        >
          Probarlo
        </Boton>
        <Boton
          tono="principal"
          disabled={faltaElLogo || trabajando !== null}
          cargando={trabajando === 'guardar'}
          textoCargando="Guardando"
          onClick={() => {
            void guardar();
          }}
        >
          Guardar
        </Boton>
      </AlPie>
    </HojaDelAjuste>
  );
}
