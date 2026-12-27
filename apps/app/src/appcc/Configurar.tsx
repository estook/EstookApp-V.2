import { useState, type ChangeEvent, type ReactNode } from 'react';
import {
  BotonDelAppcc,
  cadaCuantoEnCorto,
  cadaCuantoSeLimpia,
  CaraDe,
  DeDonde,
  Elegible,
  FilaDelControl,
  FlechaDeSeguir,
  LO_QUE_GUARDA_EN_CORTO,
  Momento,
  Nota,
  PantallaDeUnTiron,
  PastillaDelAppcc,
  TarjetaDeFilas,
  tipoDelEquipo,
  usarHacerEnElAppcc,
  type ParaConfigurar,
  type QueSeEncarga,
  type TipoDeControl,
} from '@estook/appcc';
import {
  CADA_CUANTO,
  COMO_SE_GUARDA,
  DIAS_DE_LA_SEMANA,
  elLimiteDe,
  enGrados,
  enumerar,
  LO_QUE_HACE_EL_LOCAL,
  LO_QUE_SE_GUARDA,
  NOMBRE_DE_LO_QUE_HACE,
  pideMotivo,
  type CadaCuanto,
  type FormaDelAppcc,
  type LoQueHaceElLocal,
  type LoQueSeGuarda,
  type SitioDelEquipo,
} from '@estook/dominio';
import { CAJA, Campo, clases, ErrorEnCristiano, Selector } from '@estook/ui';
import {
  IconoAdelante,
  IconoAnadir,
  IconoBorrar,
  IconoGotas,
  IconoHecho,
  IconoServicio,
} from '@estook/iconos';

/**
 * Configurarlo (0236, lámina 12): cinco pasos con todo ya propuesto. Quien configura quita, añade y aprueba;
 * nada empieza hasta que alguien lo aprueba, y al cambiarlo después, lo pasado se queda como estaba.
 */

interface Equipo {
  readonly clave: string;
  readonly id: string | null;
  readonly nombre: string;
  readonly sitio: SitioDelEquipo;
  readonly guarda: readonly LoQueSeGuarda[];
  readonly limite: string;
  readonly motivo: string;
}
interface Zona {
  readonly clave: string;
  readonly id: string | null;
  readonly nombre: string;
  readonly conQue: string;
  readonly cada: CadaCuanto;
  readonly diaDeLaSemana: number;
  readonly diaDelMes: number;
  readonly pasos: string;
  readonly personaId: string | null;
}
const NOMBRE_DE_LO_SUYO: Readonly<Record<QueSeEncarga, string>> = {
  abrir: 'Abrir',
  cerrar: 'Cerrar',
  genero: 'Pedidos',
  cocina: 'Cocina',
};

const ICONO_DE_LO_QUE_HACE: Readonly<Record<LoQueHaceElLocal, TipoDeControl>> = {
  freir: 'aceite',
  huevo: 'huevo',
  pescado_crudo: 'pescado',
  cocinar_para_otro_dia: 'calor',
  congelar: 'helado',
  encargos_de_mas_de_40: 'testigo',
  reparto_propio: 'reparto',
  animales: 'animales',
};

const aNumero = (texto: string): number | null => {
  const numero = Number(texto.trim().replace('–', '-').replace(',', '.'));
  return texto.trim() !== '' && Number.isFinite(numero) ? numero : null;
};
const comoTexto = (n: number) => String(n).replace('.', ',');

/** Un equipo está listo si tiene nombre, límite y, si es más alto que el de la ley, su porqué. */
const listo = (e: Equipo) => {
  const limite = aNumero(e.limite);
  return (
    e.nombre.trim() !== '' &&
    limite !== null &&
    (!pideMotivo(e.guarda, limite) || e.motivo.trim().length >= 3)
  );
};

let cuenta = 0;
const claveNueva = () => {
  cuenta += 1;
  return `nuevo-${String(cuenta)}`;
};

export function Configurar({
  datos,
  alCerrar,
}: {
  readonly datos: ParaConfigurar;
  readonly alCerrar: () => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const p = datos.propone;
  const [paso, setPaso] = useState(1);
  const [hace, setHace] = useState<readonly LoQueHaceElLocal[]>(p.hace);
  const [equipos, setEquipos] = useState<readonly Equipo[]>(() =>
    p.equipos.map((e) => ({
      clave: e.id ?? claveNueva(),
      id: e.id,
      nombre: e.nombre,
      sitio: e.sitio,
      guarda: e.guarda,
      limite: comoTexto(e.limite ?? elLimiteDe(e.guarda)?.maximo ?? 4),
      motivo: e.motivo ?? '',
    })),
  );
  const [zonas, setZonas] = useState<readonly Zona[]>(() =>
    p.zonas.map((z) => ({
      clave: z.id ?? claveNueva(),
      id: z.id,
      nombre: z.nombre,
      conQue: z.conQue ?? '',
      cada: z.cada,
      diaDeLaSemana: z.diaDeLaSemana ?? 1,
      diaDelMes: z.diaDelMes ?? 1,
      pasos: z.pasos.join('\n'),
      personaId: z.personaId,
    })),
  );
  const [freidoras, setFreidoras] = useState<
    readonly { readonly clave: string; readonly id: string | null; readonly nombre: string }[]
  >(() =>
    ((p.freidoras ?? []).length > 0 ? (p.freidoras ?? []) : [{ id: null, nombre: 'Freidora' }]).map(
      (f) => ({ ...f, clave: f.id ?? claveNueva() }),
    ),
  );
  const conFreidoras = datos.cocina === true && hace.includes('freir');
  const [forma, setForma] = useState<FormaDelAppcc>(p.forma);
  const [encargados, setEncargados] = useState(p.encargados);
  const [abreA, setAbreA] = useState(p.abreA ?? '');
  const [cierraA, setCierraA] = useState(p.cierraA ?? '');
  const [noAbreLos, setNoAbreLos] = useState(p.noAbreLos);
  const [equipo, setEquipo] = useState<Equipo | null>(null);
  const [zona, setZona] = useState<Zona | null>(null);
  const [persona, setPersona] = useState<string | null>(null);
  const [enElHorario, setEnElHorario] = useState(false);

  const deCinco = [paso, 5] as const;
  const atras =
    paso === 1
      ? undefined
      : () => {
          setPaso(paso - 1);
        };

  // ── Lo que se abre dentro de un paso ───────────────────────────────────────
  if (equipo !== null) {
    return (
      <UnEquipo
        equipo={equipo}
        paso={deCinco}
        esNuevo={!equipos.some((e) => e.clave === equipo.clave)}
        alVolver={() => {
          setEquipo(null);
        }}
        alGuardar={(nuevo) => {
          setEquipos(
            equipos.some((e) => e.clave === nuevo.clave)
              ? equipos.map((e) => (e.clave === nuevo.clave ? nuevo : e))
              : [...equipos, nuevo],
          );
          setEquipo(null);
        }}
        alQuitar={() => {
          setEquipos(equipos.filter((e) => e.clave !== equipo.clave));
          setEquipo(null);
        }}
      />
    );
  }
  if (zona !== null) {
    return (
      <UnaZona
        zona={zona}
        paso={deCinco}
        personas={datos.personas}
        esNueva={!zonas.some((z) => z.clave === zona.clave)}
        alVolver={() => {
          setZona(null);
        }}
        alGuardar={(nueva) => {
          setZonas(
            zonas.some((z) => z.clave === nueva.clave)
              ? zonas.map((z) => (z.clave === nueva.clave ? nueva : z))
              : [...zonas, nueva],
          );
          setZona(null);
        }}
        alQuitar={() => {
          setZonas(zonas.filter((z) => z.clave !== zona.clave));
          setZona(null);
        }}
      />
    );
  }
  const laPersona = datos.personas.find((x) => x.personaId === persona);
  if (laPersona !== undefined) {
    const suyas = encargados.filter((e) => e.personaId === laPersona.personaId).map((e) => e.que);
    return (
      <PantallaDeUnTiron
        nombre="De qué se encarga"
        paso={deCinco}
        titulo={laPersona.nombre}
        guia="Le sale en «Hoy», y nada más que lo suyo."
        alCerrar={alCerrar}
        alVolver={() => {
          setPersona(null);
        }}
        pie={
          <BotonDelAppcc
            alto
            icono={<IconoHecho size={26} />}
            onClick={() => {
              setPersona(null);
            }}
          >
            Listo
          </BotonDelAppcc>
        }
      >
        {(
          [
            ['abrir', 'frio', 'Las neveras y un vistazo a la cocina'],
            ['cerrar', 'limpio', 'La limpieza que no tenga ya su persona'],
            ['genero', 'genero', 'Revisar lo que llega'],
            ...(datos.cocina === true
              ? ([['cocina', 'calor', 'Enfriar, etiquetar y el aceite']] as const)
              : []),
          ] as const
        ).map(([que, tipo, debajo]) => (
          <Elegible
            key={que}
            varias
            tipo={tipo}
            elegida={suyas.includes(que)}
            titulo={NOMBRE_DE_LO_SUYO[que]}
            debajo={debajo}
            alPulsar={() => {
              setEncargados(
                suyas.includes(que)
                  ? encargados.filter(
                      (e) => !(e.personaId === laPersona.personaId && e.que === que),
                    )
                  : [...encargados, { personaId: laPersona.personaId, que }],
              );
            }}
          />
        ))}
      </PantallaDeUnTiron>
    );
  }
  if (enElHorario) {
    return (
      <PantallaDeUnTiron
        nombre="Cuándo se abre"
        paso={deCinco}
        titulo="Cuándo se abre"
        guia="Para saber qué se hizo tarde y qué días no toca nada."
        alCerrar={alCerrar}
        alVolver={() => {
          setEnElHorario(false);
        }}
        pie={
          <BotonDelAppcc
            alto
            icono={<IconoHecho size={26} />}
            onClick={() => {
              setEnElHorario(false);
            }}
          >
            Listo
          </BotonDelAppcc>
        }
      >
        <div className="grid grid-cols-2 gap-[10px]">
          <Hora
            etiqueta="Se abre la cocina"
            value={abreA}
            onChange={(e) => {
              setAbreA(e.currentTarget.value);
            }}
          />
          <Hora
            etiqueta="Se cierra"
            value={cierraA}
            onChange={(e) => {
              setCierraA(e.currentTarget.value);
            }}
          />
        </div>
        <Fichas etiqueta="Días que no se abre">
          {DIAS_DE_LA_SEMANA.map((dia, i) => (
            <Ficha
              key={dia}
              marcada={noAbreLos.includes(i + 1)}
              alPulsar={() => {
                setNoAbreLos(
                  noAbreLos.includes(i + 1)
                    ? noAbreLos.filter((d) => d !== i + 1)
                    : [...noAbreLos, i + 1],
                );
              }}
            >
              {dia.charAt(0).toUpperCase() + dia.slice(1)}
            </Ficha>
          ))}
        </Fichas>
        {noAbreLos.length === 7 && <Nota tono="ambar">Quita alguno: al menos un día se abre.</Nota>}
      </PantallaDeUnTiron>
    );
  }

  const seguir = (puede = true) => (
    <BotonDelAppcc
      alto
      icono={<IconoAdelante size={26} />}
      disabled={!puede}
      onClick={() => {
        setPaso(paso + 1);
      }}
    >
      Seguir
    </BotonDelAppcc>
  );
  const comun = { nombre: 'Configurar el APPCC', paso: deCinco, alCerrar, alVolver: atras };

  // ── 1 · Qué se hace ────────────────────────────────────────────────────────
  if (paso === 1) {
    return (
      <PantallaDeUnTiron
        {...comun}
        titulo="¿Qué se hace en el local?"
        guia="Marcado lo que ya sale en la carta."
        pie={seguir()}
      >
        <div className="grid grid-cols-2 gap-[10px]">
          {LO_QUE_HACE_EL_LOCAL.map((que) => (
            <Elegible
              key={que}
              chica
              varias
              tipo={ICONO_DE_LO_QUE_HACE[que]}
              elegida={hace.includes(que)}
              titulo={NOMBRE_DE_LO_QUE_HACE[que]}
              alPulsar={() => {
                setHace(hace.includes(que) ? hace.filter((x) => x !== que) : [...hace, que]);
              }}
            />
          ))}
        </div>
        <Nota>
          Residencias, colegios, envasar al vacío, agua de pozo y vender a otros locales necesitan
          un plan hecho por un profesional.
        </Nota>
      </PantallaDeUnTiron>
    );
  }

  // ── 2 · Los equipos de frío ────────────────────────────────────────────────
  if (paso === 2) {
    return (
      <PantallaDeUnTiron
        {...comun}
        titulo="Neveras y congeladores"
        guia="Lo que tienen dentro decide el límite."
        pie={seguir(
          equipos.every(listo) && (!conFreidoras || freidoras.every((f) => f.nombre.trim() !== '')),
        )}
      >
        {equipos.length > 0 && (
          <TarjetaDeFilas>
            {equipos.map((e) => (
              <FilaDelControl
                key={e.clave}
                tipo={tipoDelEquipo({ guarda: e.guarda, limite: aNumero(e.limite) ?? 0 })}
                titulo={e.nombre}
                debajo={loQueGuarda(e.guarda)}
                aLaDerecha={
                  <span className="shrink-0 text-[1.375rem] font-extrabold tabular-nums">
                    {e.limite.replace('-', '–')}°
                  </span>
                }
                alPulsar={() => {
                  setEquipo(e);
                }}
              />
            ))}
          </TarjetaDeFilas>
        )}
        <BotonDelAppcc
          tono="blanco"
          medio
          icono={<IconoAnadir size={20} />}
          onClick={() => {
            setEquipo({
              clave: claveNueva(),
              id: null,
              nombre: '',
              sitio: 'cocina',
              guarda: ['comida_hecha'],
              limite: '4',
              motivo: '',
            });
          }}
        >
          Añadir otro
        </BotonDelAppcc>
        <Nota>
          El límite se puede bajar. Para subirlo hay que decir por qué, y queda en el plan.
        </Nota>
        {conFreidoras && (
          <>
            <Momento icono={<IconoGotas size={20} />} titulo="Freidoras" />
            <div className="flex flex-col gap-[10px]">
              {freidoras.map((f, i) => (
                <span key={f.clave} className="flex items-center gap-[8px]">
                  <input
                    aria-label={`Nombre de la freidora ${String(i + 1)}`}
                    value={f.nombre}
                    maxLength={60}
                    onChange={(e) => {
                      const nombre = e.currentTarget.value;
                      setFreidoras(
                        freidoras.map((x) => (x.clave === f.clave ? { ...x, nombre } : x)),
                      );
                    }}
                    className="min-h-[52px] min-w-0 flex-1 rounded-[18px] border-2 border-borde bg-superficie px-[14px] text-cuerpo font-semibold"
                  />
                  {freidoras.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Quitar ${f.nombre}`}
                      onClick={() => {
                        setFreidoras(freidoras.filter((x) => x.clave !== f.clave));
                      }}
                      className="grid size-toque shrink-0 place-items-center rounded-redondo text-mal hover:bg-mal-suave"
                    >
                      <IconoBorrar size={20} />
                    </button>
                  )}
                </span>
              ))}
            </div>
            <BotonDelAppcc
              tono="blanco"
              medio
              icono={<IconoAnadir size={20} />}
              onClick={() => {
                setFreidoras([
                  ...freidoras,
                  {
                    clave: claveNueva(),
                    id: null,
                    nombre: `Freidora ${String(freidoras.length + 1)}`,
                  },
                ]);
              }}
            >
              Añadir otra freidora
            </BotonDelAppcc>
          </>
        )}
      </PantallaDeUnTiron>
    );
  }

  // ── 3 · La limpieza ────────────────────────────────────────────────────────
  if (paso === 3) {
    return (
      <PantallaDeUnTiron
        {...comun}
        titulo="Zonas de limpieza"
        guia="Se puede quitar, añadir y cambiar cada cuánto."
        pie={seguir()}
      >
        {zonas.length > 0 && (
          <TarjetaDeFilas>
            {zonas.map((z) => (
              <FilaDelControl
                key={z.clave}
                tipo="limpio"
                titulo={z.nombre}
                debajo={[
                  z.conQue,
                  datos.personas.find((x) => x.personaId === z.personaId)?.nombre ?? '',
                ]
                  .filter((t) => t !== '')
                  .join(' · ')}
                aLaDerecha={
                  <PastillaDelAppcc tono="teal">{cadaCuantoEnCorto(z.cada)}</PastillaDelAppcc>
                }
                alPulsar={() => {
                  setZona(z);
                }}
              />
            ))}
          </TarjetaDeFilas>
        )}
        <BotonDelAppcc
          tono="blanco"
          medio
          icono={<IconoAnadir size={20} />}
          onClick={() => {
            setZona({
              clave: claveNueva(),
              id: null,
              nombre: '',
              conQue: '',
              cada: 'dia',
              diaDeLaSemana: 1,
              diaDelMes: 1,
              pasos: '',
              personaId: null,
            });
          }}
        >
          Añadir otra
        </BotonDelAppcc>
        <Nota>
          <DeDonde sale="consejo">
            La ley pide limpiar bien y no dice cada cuánto. Se cambia según lo que se cocina.
          </DeDonde>
        </Nota>
      </PantallaDeUnTiron>
    );
  }

  // ── 4 · Sencillo o Completo ────────────────────────────────────────────────
  const admite = datos.admiteSinTemperaturas;
  if (paso === 4) {
    return (
      <PantallaDeUnTiron
        {...comun}
        titulo="Cómo llevar el control"
        pie={
          <BotonDelAppcc
            alto
            icono={<IconoHecho size={26} />}
            onClick={() => {
              setPaso(5);
            }}
          >
            {forma === 'sencillo' ? 'Usar el Sencillo' : 'Usar el Completo'}
          </BotonDelAppcc>
        }
      >
        <div
          role="radiogroup"
          aria-label="Cómo llevar el control"
          className="flex flex-col gap-[14px]"
        >
          <UnaForma
            nombre="Sencillo"
            propuesta
            elegida={forma === 'sencillo'}
            frase={
              admite === null
                ? 'Las temperaturas, con su número. Lo demás se mira.'
                : 'Se mira todo. Se escribe lo que sale mal.'
            }
            lleva={
              admite === null
                ? ['El número de cada nevera al abrir', '«Todo bien» con nombre y hora en lo demás']
                : ['«Todo bien» con nombre y hora', 'Si algo va mal, qué ha pasado y qué se hizo']
            }
            alPulsar={() => {
              setForma('sencillo');
            }}
          />
          <UnaForma
            nombre="Completo"
            elegida={forma === 'completo'}
            frase="Cada control, con su dato."
            lleva={['El número de cada nevera al abrir', 'El número de cada pedido con frío']}
            alPulsar={() => {
              setForma('completo');
            }}
          />
        </div>
        <div className="flex flex-col gap-[8px] rounded-[14px] bg-borde/70 px-[14px] py-[13px] text-[0.84375rem]">
          <b>En qué se basa</b>
          {admite === null ? (
            <span>
              No hemos encontrado un documento oficial de tu comunidad que admita no apuntar las
              temperaturas. Por eso el Sencillo también las apunta.
            </span>
          ) : (
            <DeDonde sale="guia">{admite}.</DeDonde>
          )}
          <span className="font-semibold">
            En otras comunidades piden más. El inspector puede pedir otra cosa.
          </span>
        </div>
      </PantallaDeUnTiron>
    );
  }

  // ── 5 · Quién se encarga, y aprobar ────────────────────────────────────────
  const horario =
    abreA === '' && cierraA === ''
      ? 'Sin hora puesta'
      : [abreA === '' ? '' : `Abre a las ${abreA}`, cierraA === '' ? '' : `cierra a las ${cierraA}`]
          .filter((t) => t !== '')
          .join(', ');
  return (
    <PantallaDeUnTiron
      {...comun}
      titulo="Quién se encarga"
      guia="Cada uno ve solo lo suyo. Quien lleva el APPCC lo ve todo."
      pie={
        <BotonDelAppcc
          alto
          icono={<IconoHecho size={26} />}
          cargando={haciendo}
          disabled={noAbreLos.length === 7}
          onClick={() => {
            void (async () => {
              const hecho = await hacer(
                'aprobar_el_appcc',
                {
                  forma,
                  apunta_temperaturas: forma === 'completo' || admite === null,
                  hace,
                  abre_a: abreA === '' ? null : abreA,
                  cierra_a: cierraA === '' ? null : cierraA,
                  no_abre_los: noAbreLos,
                  equipos: equipos.map((e) => {
                    const limite = aNumero(e.limite) ?? 0;
                    return {
                      id: e.id,
                      nombre: e.nombre.trim(),
                      sitio: e.sitio,
                      guarda: e.guarda,
                      limite,
                      motivo: pideMotivo(e.guarda, limite) ? e.motivo.trim() : null,
                    };
                  }),
                  zonas: zonas.map((z) => ({
                    id: z.id,
                    nombre: z.nombre.trim(),
                    con_que: z.conQue.trim() === '' ? null : z.conQue.trim(),
                    cada: z.cada,
                    dia_de_la_semana: z.cada === 'semana' ? z.diaDeLaSemana : null,
                    dia_del_mes: z.cada === 'mes' ? z.diaDelMes : null,
                    pasos: z.pasos
                      .split('\n')
                      .map((t) => t.trim())
                      .filter((t) => t !== ''),
                    persona_id: z.personaId,
                  })),
                  ...(datos.cocina === true
                    ? {
                        freidoras: conFreidoras
                          ? freidoras.map((f) => ({ id: f.id, nombre: f.nombre.trim() }))
                          : [],
                      }
                    : {}),
                  encargados: encargados.map((e) => ({ persona_id: e.personaId, que: e.que })),
                },
                'APPCC · El plan',
              );
              if (hecho !== null) alCerrar();
            })();
          }}
        >
          {datos.version === null ? 'Aprobar y empezar' : 'Aprobar el cambio'}
        </BotonDelAppcc>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      <TarjetaDeFilas>
        {datos.personas.map((x) => {
          const suyas = encargados.filter((e) => e.personaId === x.personaId).map((e) => e.que);
          return (
            <FilaDelControl
              key={x.personaId}
              delante={<CaraDe nombre={x.nombre} personaId={x.personaId} tamano={44} />}
              titulo={x.nombre}
              debajo={x.lleva ? 'Lleva el APPCC: lo ve todo' : x.rol}
              aLaDerecha={
                suyas.length === 0 ? (
                  <FlechaDeSeguir />
                ) : (
                  <PastillaDelAppcc tono="teal">
                    {suyas.length === (datos.cocina === true ? 4 : 3)
                      ? 'Todo'
                      : enumerar(suyas.map((q) => NOMBRE_DE_LO_SUYO[q]))}
                  </PastillaDelAppcc>
                )
              }
              alPulsar={() => {
                setPersona(x.personaId);
              }}
            />
          );
        })}
      </TarjetaDeFilas>
      <Momento icono={<IconoServicio size={20} />} titulo={`El plan de ${datos.nombreDelLocal}`} />
      <TarjetaDeFilas>
        <FilaDelControl
          tipo="sanidad"
          titulo={horario}
          debajo={
            noAbreLos.length === 0
              ? 'Abre todos los días'
              : `No abre: ${enumerar(
                  [...noAbreLos].sort((a, b) => a - b).map((d) => DIAS_DE_LA_SEMANA[d - 1] ?? ''),
                )}`
          }
          aLaDerecha={<FlechaDeSeguir />}
          alPulsar={() => {
            setEnElHorario(true);
          }}
        />
        <FilaDelControl
          tipo="frio"
          titulo={`${String(equipos.length)} ${equipos.length === 1 ? 'equipo de frío' : 'equipos de frío'}`}
          debajo="Al abrir"
        />
        <FilaDelControl
          tipo="limpio"
          titulo={`${String(zonas.length)} ${zonas.length === 1 ? 'zona de limpieza' : 'zonas de limpieza'}`}
          debajo={cuandoSeLimpia(zonas)}
        />
        {conFreidoras && (
          <FilaDelControl
            tipo="aceite"
            titulo={freidoras.length === 1 ? '1 freidora' : `${String(freidoras.length)} freidoras`}
            debajo="El aceite, al cerrar"
          />
        )}
        {(datos.platos ?? 0) > 0 && (
          <FilaDelControl
            tipo="alergeno"
            titulo={datos.platos === 1 ? '1 plato' : `${String(datos.platos)} platos`}
            debajo="Con sus alérgenos"
          />
        )}
      </TarjetaDeFilas>
      <Nota tono="ambar">Estook ayuda a llevarlo. El responsable de cumplir es el local.</Nota>
    </PantallaDeUnTiron>
  );
}

const loQueGuarda = (guarda: readonly LoQueSeGuarda[]) => {
  const frase = enumerar(guarda.map((g) => LO_QUE_GUARDA_EN_CORTO[g]));
  return frase === '' ? 'Sin decir qué guarda' : frase.charAt(0).toUpperCase() + frase.slice(1);
};

const cuandoSeLimpia = (zonas: readonly Zona[]) => {
  const hay = CADA_CUANTO.filter((c) => zonas.some((z) => z.cada === c));
  const frase = enumerar(hay.map((c) => (c === 'dia' ? 'al cerrar' : `cada ${c}`)));
  return frase.charAt(0).toUpperCase() + frase.slice(1);
};

function UnaForma({
  nombre,
  propuesta = false,
  elegida,
  frase,
  lleva,
  alPulsar,
}: {
  readonly nombre: string;
  readonly propuesta?: boolean;
  readonly elegida: boolean;
  readonly frase: string;
  readonly lleva: readonly string[];
  readonly alPulsar: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={elegida}
      onClick={alPulsar}
      className={clases(
        'rounded-[20px] border-[3px] p-[16px] text-left',
        elegida
          ? 'border-[#0f8b8d] bg-[color-mix(in_srgb,#0f8b8d_8%,var(--color-superficie))]'
          : 'border-transparent bg-superficie shadow-[inset_0_0_0_1px_var(--color-borde)]',
      )}
    >
      <span className="flex flex-wrap items-center justify-between gap-[8px]">
        <b className="text-[1.25rem] font-extrabold">{nombre}</b>
        {propuesta && <PastillaDelAppcc tono="teal">Lo que propone Estook</PastillaDelAppcc>}
      </span>
      <span className="mt-[3px] block text-[0.90625rem] text-texto-suave">{frase}</span>
      <span className="mt-[8px] flex flex-col gap-[7px]">
        {lleva.map((l) => (
          <span key={l} className="flex items-center gap-[9px] text-[0.90625rem] font-semibold">
            <IconoHecho size={18} className="shrink-0 text-[#0f8b8d]" />
            {l}
          </span>
        ))}
      </span>
    </button>
  );
}

function Fichas({
  etiqueta,
  children,
}: {
  readonly etiqueta: string;
  readonly children: ReactNode;
}) {
  return (
    <fieldset>
      <legend className="mb-[8px] text-[0.9375rem] font-bold">{etiqueta}</legend>
      <div className="flex flex-wrap gap-[8px]">{children}</div>
    </fieldset>
  );
}

function Ficha({
  marcada,
  unaSola = false,
  alPulsar,
  children,
}: {
  readonly marcada: boolean;
  readonly unaSola?: boolean;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      role={unaSola ? 'radio' : 'checkbox'}
      aria-checked={marcada}
      onClick={alPulsar}
      className={clases(
        'min-h-toque rounded-redondo px-[15px] text-[0.875rem] font-bold',
        marcada
          ? 'bg-[linear-gradient(180deg,#14a0a2,#0a6163)] text-white'
          : 'border border-borde-fuerte/60 bg-superficie',
      )}
    >
      {children}
    </button>
  );
}

function Hora({
  etiqueta,
  value,
  onChange,
}: {
  readonly etiqueta: string;
  readonly value: string;
  readonly onChange: (evento: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label className="flex flex-col gap-e1 text-secundario font-medium text-texto-suave">
      {etiqueta}
      <input type="time" value={value} onChange={onChange} className={CAJA} />
    </label>
  );
}

function PieDeEditar({
  esNuevo,
  puede,
  alGuardar,
  alQuitar,
}: {
  readonly esNuevo: boolean;
  readonly puede: boolean;
  readonly alGuardar: () => void;
  readonly alQuitar: () => void;
}) {
  return (
    <>
      <BotonDelAppcc alto icono={<IconoHecho size={26} />} disabled={!puede} onClick={alGuardar}>
        {esNuevo ? 'Añadir' : 'Guardar'}
      </BotonDelAppcc>
      {!esNuevo && (
        <BotonDelAppcc tono="rojo" medio icono={<IconoBorrar size={19} />} onClick={alQuitar}>
          Quitar del plan
        </BotonDelAppcc>
      )}
    </>
  );
}

function UnEquipo({
  equipo,
  paso,
  esNuevo,
  alVolver,
  alGuardar,
  alQuitar,
}: {
  readonly equipo: Equipo;
  readonly paso: readonly [number, number];
  readonly esNuevo: boolean;
  readonly alVolver: () => void;
  readonly alGuardar: (equipo: Equipo) => void;
  readonly alQuitar: () => void;
}) {
  const [e, setE] = useState(equipo);
  const ley = elLimiteDe(e.guarda);
  const limite = aNumero(e.limite);
  const motivo = limite !== null && pideMotivo(e.guarda, limite);
  return (
    <PantallaDeUnTiron
      nombre="Un equipo de frío"
      paso={paso}
      titulo={esNuevo ? 'Otra nevera o congelador' : equipo.nombre}
      alCerrar={alVolver}
      alVolver={alVolver}
      pie={
        <PieDeEditar
          esNuevo={esNuevo}
          puede={listo(e)}
          alGuardar={() => {
            alGuardar(e);
          }}
          alQuitar={alQuitar}
        />
      }
    >
      <Campo
        etiqueta="Nombre"
        placeholder="Cámara de carne"
        maxLength={60}
        value={e.nombre}
        onChange={(ev) => {
          setE({ ...e, nombre: ev.currentTarget.value });
        }}
      />
      <Fichas etiqueta="Dónde está">
        {(['cocina', 'barra'] as const).map((s) => (
          <Ficha
            key={s}
            unaSola
            marcada={e.sitio === s}
            alPulsar={() => {
              setE({ ...e, sitio: s });
            }}
          >
            {s === 'cocina' ? 'En la cocina' : 'En la barra'}
          </Ficha>
        ))}
      </Fichas>
      <Fichas etiqueta="Qué guarda">
        {LO_QUE_SE_GUARDA.map((g) => (
          <Ficha
            key={g}
            marcada={e.guarda.includes(g)}
            alPulsar={() => {
              const guarda = e.guarda.includes(g)
                ? e.guarda.filter((x) => x !== g)
                : [...e.guarda, g];
              // Lo que hay dentro decide el límite: el de la ley, o el que ya tenía.
              const suLey = elLimiteDe(guarda);
              setE({ ...e, guarda, limite: suLey === null ? e.limite : comoTexto(suLey.maximo) });
            }}
          >
            {COMO_SE_GUARDA[g].nombre}
          </Ficha>
        ))}
      </Fichas>
      <Campo
        etiqueta="Límite, en grados"
        ayuda="La temperatura más alta que se da por buena."
        inputMode="text"
        value={e.limite}
        onChange={(ev) => {
          setE({ ...e, limite: ev.currentTarget.value });
        }}
      />
      {ley === null ? (
        <Nota>
          <DeDonde sale="local">La ley no pone un número para esto. Vale el del envase.</DeDonde>
        </Nota>
      ) : (
        <Nota>
          <DeDonde sale="ley">
            {enGrados(ley.maximo)} o menos por{' '}
            {COMO_SE_GUARDA[ley.por].nombre.toLocaleLowerCase('es')}. {ley.norma}.
          </DeDonde>
        </Nota>
      )}
      {motivo && (
        <Campo
          etiqueta="Por qué es más alto que el de la ley"
          ayuda="Queda escrito en el plan, y lo puede leer el inspector."
          maxLength={300}
          value={e.motivo}
          onChange={(ev) => {
            setE({ ...e, motivo: ev.currentTarget.value });
          }}
        />
      )}
    </PantallaDeUnTiron>
  );
}

function UnaZona({
  zona,
  paso,
  personas,
  esNueva,
  alVolver,
  alGuardar,
  alQuitar,
}: {
  readonly zona: Zona;
  readonly paso: readonly [number, number];
  readonly personas: ParaConfigurar['personas'];
  readonly esNueva: boolean;
  readonly alVolver: () => void;
  readonly alGuardar: (zona: Zona) => void;
  readonly alQuitar: () => void;
}) {
  const [z, setZ] = useState(zona);
  return (
    <PantallaDeUnTiron
      nombre="Una zona de limpieza"
      paso={paso}
      titulo={esNueva ? 'Otra zona de limpieza' : zona.nombre}
      guia={z.nombre.trim() === '' ? undefined : cadaCuantoSeLimpia(z)}
      alCerrar={alVolver}
      alVolver={alVolver}
      pie={
        <PieDeEditar
          esNuevo={esNueva}
          puede={z.nombre.trim() !== ''}
          alGuardar={() => {
            alGuardar(z);
          }}
          alQuitar={alQuitar}
        />
      }
    >
      <Campo
        etiqueta="Nombre"
        placeholder="Freidora"
        maxLength={60}
        value={z.nombre}
        onChange={(ev) => {
          setZ({ ...z, nombre: ev.currentTarget.value });
        }}
      />
      <Campo
        etiqueta="Con qué se limpia"
        placeholder="Desengrasante"
        maxLength={60}
        value={z.conQue}
        onChange={(ev) => {
          setZ({ ...z, conQue: ev.currentTarget.value });
        }}
      />
      <Fichas etiqueta="Cada cuánto">
        {CADA_CUANTO.map((c) => (
          <Ficha
            key={c}
            unaSola
            marcada={z.cada === c}
            alPulsar={() => {
              setZ({ ...z, cada: c });
            }}
          >
            {cadaCuantoEnCorto(c)}
          </Ficha>
        ))}
      </Fichas>
      {z.cada === 'semana' && (
        <Selector
          etiqueta="Qué día"
          value={String(z.diaDeLaSemana)}
          opciones={DIAS_DE_LA_SEMANA.map((d, i) => ({
            valor: String(i + 1),
            texto: d.charAt(0).toUpperCase() + d.slice(1),
          }))}
          onChange={(ev) => {
            setZ({ ...z, diaDeLaSemana: Number(ev.currentTarget.value) });
          }}
        />
      )}
      {z.cada === 'mes' && (
        <Selector
          etiqueta="Qué día del mes"
          value={String(z.diaDelMes)}
          opciones={Array.from({ length: 31 }, (_, i) => ({
            valor: String(i + 1),
            texto: `El día ${String(i + 1)}`,
          }))}
          onChange={(ev) => {
            setZ({ ...z, diaDelMes: Number(ev.currentTarget.value) });
          }}
        />
      )}
      <Selector
        etiqueta="Quién la limpia"
        value={z.personaId ?? ''}
        opciones={[
          { valor: '', texto: 'Quien cierra' },
          ...personas.map((x) => ({ valor: x.personaId, texto: x.nombre })),
        ]}
        onChange={(ev) => {
          setZ({ ...z, personaId: ev.currentTarget.value === '' ? null : ev.currentTarget.value });
        }}
      />
      <label className="flex flex-col gap-[6px] text-secundario font-semibold">
        Cómo se limpia, un paso por línea
        <textarea
          rows={4}
          maxLength={1200}
          placeholder={'Vaciar las baldas\nFregar con desinfectante'}
          value={z.pasos}
          onChange={(ev) => {
            setZ({ ...z, pasos: ev.currentTarget.value });
          }}
          className="w-full rounded-medio border border-borde-fuerte bg-superficie px-e3 py-e2 text-cuerpo font-normal"
        />
      </label>
    </PantallaDeUnTiron>
  );
}
