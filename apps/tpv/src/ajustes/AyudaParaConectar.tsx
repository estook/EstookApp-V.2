import { CORREO_DE_AYUDA, HORARIO_DE_AYUDA, TELEFONO_DE_AYUDA } from '@estook/dominio';
import { IconoFlechaAbajo } from '@estook/iconos';
import { IconoEnSuColor, type Dibujo } from '../iconos.tsx';

/**
 * **Ayuda para conectar** (la caja 1.10.0, decisión 0179; maqueta aprobada el 10-dic): dentro de
 * Impresoras y cajón, junto a «Añadir». Cinco casos en pasos cortos y sin palabras raras: ni IP, ni
 * puertos, ni controladores, que de eso se encarga la caja.
 */

const CASOS: readonly {
  readonly dibujo: Dibujo;
  readonly titulo: string;
  readonly pasos: readonly string[];
}[] = [
  {
    dibujo: 'red',
    titulo: 'Por cable de red o wifi',
    pasos: [
      'Enchufa la impresora al router del local con un cable de red (o ponla en el wifi con la utilidad de su marca).',
      'Enciéndela y espera a que la luz se quede fija.',
      'Toca «Añadir». Si el router le cambia la dirección, la reconocemos igual.',
    ],
  },
  {
    dibujo: 'usb',
    titulo: 'Por USB',
    pasos: [
      'Enchúfala al ordenador de la caja y enciéndela.',
      'Toca «Añadir». Si Windows no tiene su controlador, la preparamos nosotros: Windows te pedirá permiso una vez.',
      'Si la cambias de agujero USB, no pasa nada.',
    ],
  },
  {
    dibujo: 'bluetooth',
    titulo: 'Por Bluetooth',
    pasos: [
      'En Windows: Configuración › Bluetooth › Agregar dispositivo. Si pide un código, suele ser 0000 o 1234.',
      'Vuelve aquí y toca «Añadir».',
    ],
  },
  {
    dibujo: 'cajon',
    titulo: 'El cajón',
    pasos: [
      'El cable del cajón (como el de un teléfono) va a la impresora de la caja, en el conector que pone DK o DRAWER.',
      'Al añadir esa impresora, marca «Tiene un cajón enchufado» y pruébalo.',
      'Un cajón USB se enchufa al ordenador y sale solo al buscar.',
    ],
  },
  {
    dibujo: 'ayuda',
    titulo: '¿No sale?',
    pasos: [
      'Mira que tenga papel, la tapa cerrada y la luz de error apagada.',
      'En la red: que esté en el mismo router que el ordenador.',
      'Toca «Añadir» otra vez. Si en la prueba no sale nada, «No ha salido nada» prueba sola otra forma de hablarle.',
      `¿Sigue sin salir? Llámanos al ${TELEFONO_DE_AYUDA} o escríbenos a ${CORREO_DE_AYUDA} con su marca y modelo, ${HORARIO_DE_AYUDA}.`,
    ],
  },
];

export function AyudaParaConectar() {
  return (
    <div className="flex flex-col">
      {CASOS.map((c, i) => (
        <details key={c.titulo} open={i === 0} className="group border-b border-borde py-e1">
          <summary className="flex min-h-toque cursor-pointer list-none items-center gap-e3 py-e2 font-extrabold [&::-webkit-details-marker]:hidden">
            <IconoEnSuColor dibujo={c.dibujo} tono="gris" lado={40} />
            <span className="flex-1">{c.titulo}</span>
            <IconoFlechaAbajo
              size={20}
              aria-hidden
              className="text-texto-tenue transition-transform group-open:rotate-180"
            />
          </summary>
          <ol className="mb-e3 ml-[3.25rem] list-decimal pl-e4 text-texto-suave marker:font-bold">
            {c.pasos.map((p) => (
              <li key={p} className="my-e1">
                {p}
              </li>
            ))}
          </ol>
        </details>
      ))}
    </div>
  );
}
