import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { IconoAnadir } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Avatar, Aviso, Boton, Cargando, ErrorEnCristiano, Hoja } from '@estook/ui';
import type { Ajuste } from '../pantallas/lasSeccionesDeAjustes.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { HojaDelAjuste } from './HojaDelAjuste.tsx';
import { InvitarPorCorreo, QueRestaurantes } from './InvitarPorCorreo.tsx';
import { AlPie, Que } from './piezas.tsx';
import {
  queRestaurantesLleva,
  type QuienLaLleva,
  type QuienLlevaLaEmpresa,
  type UnaInvitacion,
} from './quienLaLleva.ts';

const elDia = (cuando: string) =>
  new Date(cuando).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });

/**
 * **Ajustes › Empresa y seguridad › Propietarios y managers** (0284): quién lleva la empresa, las invitaciones que
 * esperan y el botón de invitar. Igual que su maqueta, la pantalla 11 de `docs/maquetas/locales-y-planes.html`.
 */
export function PropietariosYManagers({
  ajuste,
  la,
  falla,
  soloMirar,
  alCerrar,
}: {
  readonly ajuste: Ajuste;
  readonly la: QuienLlevaLaEmpresa | undefined;
  readonly falla: boolean;
  readonly soloMirar: boolean;
  readonly alCerrar: () => void;
}) {
  const cache = useQueryClient();
  const [invitando, setInvitando] = useState(false);
  const [de, setDe] = useState<QuienLaLleva | null>(null);
  const [mandadaA, setMandadaA] = useState<string | null>(null);

  const releer = () => cache.invalidateQueries({ queryKey: ['quien_lleva_la_empresa'] });
  const aLaLista = () => {
    setInvitando(false);
    setDe(null);
  };

  if (la === undefined) {
    return (
      <HojaDelAjuste ajuste={ajuste} pie="nada" alCerrar={alCerrar}>
        {falla ? (
          <Aviso tono="mal" titulo="No se ha podido leer quién lleva la empresa">
            Vuelve a intentarlo en un momento.
          </Aviso>
        ) : (
          <Cargando que="quién lleva la empresa" forma="lista-cara" lineas={2} />
        )}
      </HojaDelAjuste>
    );
  }

  if (invitando) {
    return (
      <InvitarPorCorreo
        la={la}
        alVolver={aLaLista}
        alCerrar={alCerrar}
        alMandarla={(correo) => {
          setMandadaA(correo);
          aLaLista();
          void releer();
        }}
      />
    );
  }

  if (de !== null) {
    return (
      <SuAcceso
        quien={de}
        la={la}
        alVolver={aLaLista}
        alCerrar={alCerrar}
        alCambiar={async () => {
          await releer();
          aLaLista();
        }}
      />
    );
  }

  return (
    <HojaDelAjuste
      ajuste={ajuste}
      pie="guardar"
      sinAhoraNo
      soloMirar={soloMirar}
      alCerrar={alCerrar}
    >
      <div className="flex flex-col gap-e4">
        {mandadaA !== null && (
          <Aviso tono="bien" titulo="Invitación enviada">
            A {mandadaA}. Si no le llega, que mire en el correo no deseado.
          </Aviso>
        )}
        <ul className="aj-enlista" aria-label="Quién lleva la empresa">
          {la.personas.map((p) => (
            <li key={`${p.personaId}-${p.rol}`}>
              <Avatar
                nombre={[p.nombre, p.apellidos].filter(Boolean).join(' ')}
                foto={p.foto}
                tamano={40}
              />
              <Que
                titulo={[p.nombre, p.apellidos].filter(Boolean).join(' ')}
                debajo={
                  <>
                    {p.puesto}
                    <br />
                    {queRestaurantesLleva(p.locales)}
                  </>
                }
              />
              {p.esYo ? (
                <span className="text-secundario text-texto-suave">Tú</span>
              ) : (
                p.puedoGestionar &&
                !soloMirar && (
                  <Boton
                    tamano="s"
                    aria-label={`Cambiar el acceso de ${p.nombre}`}
                    onClick={() => {
                      setMandadaA(null);
                      setDe(p);
                    }}
                  >
                    Cambiar
                  </Boton>
                )
              )}
            </li>
          ))}
        </ul>
        {la.invitaciones.length > 0 && (
          <div>
            <p className="aj-rotulo">Esperando a que acepte</p>
            <ul className="aj-enlista" aria-label="Esperando a que acepte">
              {la.invitaciones.map((i) => (
                <Espera key={i.id} una={i} soloMirar={soloMirar} alCambiar={releer} />
              ))}
            </ul>
          </div>
        )}
        {la.puedoDar.length > 0 && (
          <AlPie>
            <Boton
              tono="principal"
              ancho
              onClick={() => {
                setMandadaA(null);
                setInvitando(true);
              }}
            >
              <IconoAnadir size={18} />
              Invitar por correo
            </Boton>
          </AlPie>
        )}
      </div>
    </HojaDelAjuste>
  );
}

/** Una invitación que espera: a quién, hasta cuándo, y volver a mandarla o anularla. */
function Espera({
  una,
  soloMirar,
  alCambiar,
}: {
  readonly una: UnaInvitacion;
  readonly soloMirar: boolean;
  readonly alCambiar: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [haciendo, setHaciendo] = useState<'reenviar' | 'anular' | null>(null);
  const [reenviada, setReenviada] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  async function hacer(que: 'reenviar' | 'anular') {
    setHaciendo(que);
    setError(null);
    const respuesta = await cliente.ejecutar(
      que === 'reenviar' ? 'reenviar_invitacion' : 'anular_invitacion',
      { invitacion_id: una.id },
    );
    setHaciendo(null);
    if (!respuesta.ok) setError(respuesta.error);
    else if (que === 'reenviar') setReenviada(true);
    await alCambiar();
  }

  const hasta = una.caducada
    ? 'Ha caducado: envíala otra vez'
    : reenviada
      ? `Enviada otra vez, hasta el ${elDia(una.caducaEn)}`
      : `Hasta el ${elDia(una.caducaEn)}`;

  return (
    <li className="aj-espera">
      <Avatar nombre={una.nombre} tamano={40} />
      <span className="aj-que">
        <b>{una.nombre}</b>
        <span>
          {una.puesto} · {queRestaurantesLleva(una.locales)}
        </span>
        <span>{una.correo}</span>
        <span role="status">{hasta}</span>
      </span>
      {error !== null && <ErrorEnCristiano error={error} />}
      {!soloMirar && (
        <span className="aj-dos">
          <Boton
            tamano="s"
            cargando={haciendo === 'reenviar'}
            textoCargando="Enviándola"
            disabled={haciendo !== null}
            aria-label={`Enviar otra vez la invitación de ${una.nombre}`}
            onClick={() => {
              void hacer('reenviar');
            }}
          >
            Enviar otra vez
          </Boton>
          <Boton
            tamano="s"
            tono="texto"
            cargando={haciendo === 'anular'}
            textoCargando="Anulándola"
            disabled={haciendo !== null}
            aria-label={`Anular la invitación de ${una.nombre}`}
            onClick={() => {
              void hacer('anular');
            }}
          >
            Anular
          </Boton>
        </span>
      )}
    </li>
  );
}

/** El acceso de uno: qué restaurantes lleva, si es manager, y quitárselo. Quitarlo pregunta antes. */
function SuAcceso({
  quien,
  la,
  alVolver,
  alCerrar,
  alCambiar,
}: {
  readonly quien: QuienLaLleva;
  readonly la: QuienLlevaLaEmpresa;
  readonly alVolver: () => void;
  readonly alCerrar: () => void;
  readonly alCambiar: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const esManager = quien.rol === 'area_manager';
  const [locales, setLocales] = useState<readonly string[]>(quien.locales.map((l) => l.id));
  const [quitando, setQuitando] = useState(false);
  const [haciendo, setHaciendo] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  async function hacer(comando: string, datos: Record<string, unknown>) {
    setHaciendo(true);
    setError(null);
    const respuesta = await cliente.ejecutar(comando, { persona_id: quien.personaId, ...datos });
    if (!respuesta.ok) {
      setError(respuesta.error);
      setHaciendo(false);
      return;
    }
    await alCambiar();
  }

  return (
    <Hoja
      abierta
      estrecha
      ajustada
      titulo={[quien.nombre, quien.apellidos].filter(Boolean).join(' ')}
      alVolver={
        quitando
          ? () => {
              setQuitando(false);
            }
          : alVolver
      }
      alCerrar={alCerrar}
      pie={
        <div className="aj-pie">
          {quitando ? (
            <>
              <Boton
                tono="secundario"
                onClick={() => {
                  setQuitando(false);
                }}
              >
                No
              </Boton>
              <Boton
                tono="peligro"
                cargando={haciendo}
                textoCargando="Quitándolo"
                onClick={() => {
                  void hacer('quitar_de_la_empresa', {});
                }}
              >
                Quitar el acceso
              </Boton>
            </>
          ) : (
            <>
              <Boton
                tono="secundario"
                onClick={() => {
                  setQuitando(true);
                }}
              >
                Quitar el acceso
              </Boton>
              {esManager && (
                <Boton
                  tono="principal"
                  cargando={haciendo}
                  textoCargando="Guardando"
                  disabled={locales.length === 0}
                  onClick={() => {
                    void hacer('cambiar_los_locales_de_un_manager', { locales });
                  }}
                >
                  Guardar
                </Boton>
              )}
            </>
          )}
        </div>
      }
    >
      <div className="aj-hoja flex flex-col gap-e4">
        {error !== null && <ErrorEnCristiano error={error} />}
        {quitando ? (
          <p>
            {quien.nombre} deja de entrar en la empresa ahora mismo, en todos sus aparatos. Lo que
            ha hecho sigue con su nombre. Si además trabaja en un restaurante, ahí sigue igual.
          </p>
        ) : esManager ? (
          <QueRestaurantes la={la} elegidos={locales} alCambiar={setLocales} />
        ) : (
          <p>
            {quien.puesto} · {queRestaurantesLleva(quien.locales)}
          </p>
        )}
      </div>
    </Hoja>
  );
}
