import { HORARIO_DE_AYUDA } from '@estook/dominio';
import { Apartado, ElTitular, Lista, PaginaLegal, TITULAR } from './Legal.tsx';
import { LOS_PROVEEDORES } from './losProveedores.ts';

/**
 * **El contrato de datos** (0274): el contrato de encargado del tratamiento entre cada restaurante y Estook,
 * que exige el artículo 28.3 del Reglamento General de Protección de Datos. Se acepta al crear la cuenta, con
 * las condiciones, y es parte de ellas.
 *
 * De dónde sale cada cláusula, lo que decidió la IA y lo que tiene que mirar un profesional está en
 * `docs/legal/contrato-de-encargado.md`. **Si cambia, cambia `VERSION_DE_LAS_CONDICIONES`.**
 *
 * **Nada de lo que dice aquí puede ser mentira**: si un plazo o una medida deja de ser verdad, se cambia el
 * texto antes que la app.
 */
export function ContratoDeDatos() {
  return (
    <PaginaLegal titulo="Contrato de datos" pagina="contrato-de-datos">
      <Apartado titulo="En corto">
        <p>
          Los datos de tu equipo y de tus clientes son tuyos. Estook los guarda y los usa solo para
          que tu local funcione. La ley pide que eso esté escrito en un contrato, y es este.
        </p>
        <Lista>
          <li>
            <strong>Tú decides</strong> qué se guarda y quién lo ve. Estook hace lo que tú le
            encargas.
          </li>
          <li>
            <strong>No vendemos esos datos</strong>, no los usamos para publicidad y no los
            mezclamos con los de otros locales.
          </li>
          <li>
            <strong>A tu equipo le informas tú.</strong> Te damos el texto.
          </li>
          <li>
            <strong>Si pasa algo con tus datos, te avisamos en 48 horas</strong> como mucho.
          </li>
          <li>
            <strong>Si te vas, te lo llevas todo.</strong> Tienes 60 días desde que acaba tu cuenta.
          </li>
        </Lista>
        <p>Este resumen ayuda a entenderlo. Lo que vale es el contrato entero, que sigue.</p>
      </Apartado>

      <Apartado titulo="1. Quién lo firma">
        <Lista>
          <li>
            <strong>Tú, el responsable:</strong> la persona o la empresa que contrata Estook para su
            negocio, con los datos de su cuenta.
          </li>
          <li>
            <strong>Estook, el encargado:</strong>
          </li>
        </Lista>
        <ElTitular />
        <p>
          Es el contrato que piden el artículo 28.3 del Reglamento General de Protección de Datos
          (RGPD) y el artículo 33 de la Ley Orgánica 3/2018. Se acepta al crear la cuenta, junto con
          las <a href="/condiciones/">condiciones de uso</a>, y es parte de ellas. Si en algo de
          datos personales dicen cosas distintas, manda este.
        </p>
      </Apartado>

      <Apartado titulo="2. Qué nos encargas">
        <p>
          Que tratemos datos personales <strong>por tu cuenta y solo para darte el servicio</strong>{' '}
          que has contratado: la aplicación, Estook TPV, la carta y los pedidos online, las reservas
          y la ayuda que nos pidas. Tratarlos es recogerlos, guardarlos, ordenarlos, consultarlos,
          enviarlos a quien tú dices, corregirlos y borrarlos.
        </p>
        <h3>De quién son</h3>
        <Lista>
          <li>
            <strong>Tu equipo</strong>, y quien ha trabajado contigo.
          </li>
          <li>
            <strong>Tus clientes</strong>, cuando reservan, piden por internet o por teléfono, o
            piden su factura.
          </li>
          <li>
            <strong>Las personas de contacto</strong> de tus proveedores y de tu gestoría.
          </li>
        </Lista>
        <h3>Qué datos</h3>
        <Lista>
          <li>
            <strong>Del equipo:</strong> nombre, foto, correo, teléfono, DNI o NIE, puesto,
            contrato, lo que cobra, nóminas, horario, vacaciones, bajas (solo que la hay y desde
            cuándo, nunca por qué), fichajes y, si usas la ubicación, a cuántos metros del local se
            fichó; y lo que cada uno hace en Estook, con su hora.
          </li>
          <li>
            <strong>De tus clientes:</strong> nombre, teléfono, correo, dirección de entrega, lo que
            piden o reservan, sus notas y, para la factura, su NIF y su domicilio.
          </li>
          <li>
            <strong>De los contactos:</strong> nombre, teléfono y correo.
          </li>
        </Lista>
        <h3>Los datos más delicados</h3>
        <Lista>
          <li>
            <strong>Las alergias de un cliente</strong> son datos de salud. En la ficha de quien
            reserva se guardan solo si él dice que sí. El aviso de alergia de una mesa no lleva el
            nombre de nadie.
          </li>
          <li>
            <strong>Las nóminas</strong> pueden llevar datos delicados, como una cuota sindical o
            una baja. Las ven solo la persona y quien tú digas.
          </li>
          <li>Estook no usa huella ni reconocimiento facial.</li>
        </Lista>
        <h3>Cuánto dura</h3>
        <p>Lo que dure tu cuenta, más los plazos de la cláusula 10.</p>
      </Apartado>

      <Apartado titulo="3. A qué se compromete Estook">
        <Lista>
          <li>
            <strong>Seguir tus instrucciones.</strong> Son este contrato, lo que configuras en
            Estook y lo que nos pidas por escrito. Si una ley nos obliga a otra cosa, te lo diremos
            antes, salvo que esa ley lo prohíba. Si creemos que una instrucción tuya va contra la
            ley de datos, te avisamos.
          </li>
          <li>
            <strong>No usar esos datos para nosotros.</strong> Ni venderlos, ni cederlos, ni
            entrenar con ellos una inteligencia artificial. Sí nos autorizas a sacar cifras sumadas
            en las que no se puede reconocer a nadie, ni a ti ni a tu local, para mejorar el
            servicio.
          </li>
          <li>
            <strong>Guardar el secreto.</strong> Quien trabaja en Estook con acceso a datos está
            obligado a la confidencialidad, también cuando deje de trabajar aquí.
          </li>
          <li>
            <strong>Entrar en tus datos solo si hace falta</strong> para ayudarte, arreglar un fallo
            o cumplir la ley. Cada entrada queda registrada.
          </li>
          <li>
            <strong>Protegerlos</strong>, con las medidas de la cláusula 7.
          </li>
          <li>
            <strong>Ayudarte con los derechos de las personas.</strong> Si alguien nos pide ver,
            corregir, borrar o llevarse datos que son de tu negocio, te lo pasamos en cinco días
            laborables como mucho y no le contestamos por ti. Si te lo pide a ti y no puedes hacerlo
            desde Estook, te ayudamos.
          </li>
          <li>
            <strong>Ayudarte a cumplir</strong> con la seguridad, los avisos de un fallo de
            seguridad, las evaluaciones de impacto y las consultas a la Agencia Española de
            Protección de Datos, con la información que tenemos.
          </li>
          <li>
            <strong>Llevar el registro</strong> de lo que tratamos por tu cuenta, como pide el
            artículo 30.2 del RGPD.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="4. A qué te comprometes tú">
        <Lista>
          <li>
            Tener derecho a usar los datos que metes en Estook, y meter solo los que hacen falta.
          </li>
          <li>
            <strong>Informar a tu equipo antes de empezar</strong>: del registro de la jornada, de
            lo que queda apuntado de su trabajo y, si usas la ubicación, de ella (artículo 90 de la
            Ley Orgánica 3/2018). Si tienes representantes de los trabajadores, también a ellos.
          </li>
          <li>
            Informar a tus clientes. La web de reservas y la de pedidos online ya llevan un aviso;
            lo que les pidas por otro lado es cosa tuya.
          </li>
          <li>
            Decidir quién entra y qué puede ver, y quitar el acceso a quien se va. Que cada persona
            use su PIN y su contraseña, y no los comparta.
          </li>
          <li>
            Contestar a las personas que ejercen sus derechos y, si hace falta, avisar a la Agencia
            y a los afectados de un fallo de seguridad.
          </li>
          <li>
            Cuidar tus aparatos y las copias que descargas: lo que sale de Estook lo guardas tú.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="5. La ubicación al fichar">
        <Lista>
          <li>
            Al fichar desde el móvil, Estook mira a qué distancia está del local. Guarda{' '}
            <strong>los metros, no el sitio</strong>.
          </li>
          <li>
            Solo se pide al fichar la entrada y la salida. El resto del tiempo, Estook no sabe dónde
            está nadie.
          </li>
          <li>
            <strong>Nadie está obligado a darla.</strong> Quien no dé permiso ficha igual, y queda
            apuntado que no se sabe la distancia. También puede fichar al llegar, en Estook TPV o en
            la tablet del local, donde no se pide.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="6. Las empresas que nos ayudan">
        <p>
          Nos das permiso, en general, para apoyarnos en otras empresas. Con cada una tenemos un
          contrato que la obliga a cuidar los datos como este, y{' '}
          <strong>respondemos ante ti de lo que haga</strong> con ellos. Hoy son estas:
        </p>
        <Lista>
          {LOS_PROVEEDORES.filter((p) => p.papel === 'subencargado').map((p) => (
            <li key={p.nombre}>
              <strong>{p.nombre}</strong>, {p.quien}: {p.paraQue}.
              {p.garantia !== null && <> Garantía fuera de Europa: {p.garantia}.</>}
            </li>
          ))}
        </Lista>
        <p>
          <strong>Si entra una nueva o se cambia, te avisamos con 30 días</strong>, por correo o en
          la aplicación. En esos días puedes oponerte escribiendo a{' '}
          <a href={`mailto:${TITULAR.correo}`}>{TITULAR.correo}</a> y contándonos por qué.
          Buscaremos otra manera; si no la hay, puedes cancelar sin coste y te devolvemos lo pagado
          que no hayas usado. Si el cambio es urgente, por seguridad o porque una empresa deja de
          funcionar, te avisamos en cuanto lo sepamos.
        </p>
        <p>
          <strong>Las que contratas o conectas tú</strong> (Tapaya, Uber Eats, Glovo o tu cuenta de
          Google) no trabajan para Estook: reciben los datos porque tú lo pides y responden ellas.
          Al conectarlas nos encargas que se los mandemos.
        </p>
      </Apartado>

      <Apartado titulo="7. Cómo los protegemos">
        <Lista>
          <li>
            Cada negocio está separado de los demás en la propia base de datos, y lo comprueban
            pruebas automáticas en cada cambio.
          </li>
          <li>Todo viaja cifrado, y la base y las copias se guardan cifradas.</li>
          <li>
            De las contraseñas y los PIN se guarda solo una huella de la que no se puede sacar el
            original. Tras varios fallos se bloquean.
          </li>
          <li>Hay doble factor, y puedes exigirlo a todo tu equipo.</li>
          <li>
            Lo que puede ver cada persona lo decide el servidor, no la pantalla, y queda registrado
            quién hace cada cosa.
          </li>
          <li>
            Hay una copia de seguridad cifrada fuera del proveedor principal, y se comprueba que se
            puede recuperar.
          </li>
        </Lista>
        <p>Podemos mejorar estas medidas o cambiarlas por otras, siempre que no protejan menos.</p>
      </Apartado>

      <Apartado titulo="8. Dónde están, y si salen de Europa">
        <p>
          La base de datos y los ficheros están en <strong>Irlanda</strong>, en la Unión Europea, y
          allí se aplica la ley europea. Si una empresa de la cláusula 6 trata algún dato fuera del
          Espacio Económico Europeo, lo hace con una garantía del RGPD (artículos 44 a 49), que es
          la que dice su línea. No enviamos datos a ningún otro país por nuestra cuenta.
        </p>
        <p>
          Si la autoridad de otro país nos pide tus datos, no se los damos si la ley europea o la
          española no lo permiten, y te avisamos si podemos hacerlo.
        </p>
      </Apartado>

      <Apartado titulo="9. Si hay un fallo de seguridad">
        <p>
          Si alguien ve, pierde o cambia tus datos sin permiso,{' '}
          <strong>te avisamos sin esperar, y como mucho en 48 horas</strong> desde que lo sabemos,
          al correo de la cuenta. Te diremos qué ha pasado, qué datos y a cuántas personas puede
          afectar, qué consecuencias puede tener y qué hemos hecho. Lo que aún no sepamos te lo
          iremos contando.
        </p>
        <p>
          Avisar a la Agencia Española de Protección de Datos, en 72 horas, y a las personas
          afectadas, cuando la ley lo pide, te toca a ti como responsable. Te damos lo que necesites
          para hacerlo.
        </p>
      </Apartado>

      <Apartado titulo="10. Cuando te vas">
        <Lista>
          <li>
            <strong>Te puedes llevar tus datos</strong> en cualquier momento y durante{' '}
            <strong>60 días</strong> desde que acaba tu cuenta, en ficheros que se abren con otros
            programas. Lo que no puedas descargar desde Estook, nos lo pides por correo y te lo
            damos en 30 días como mucho. No cuesta nada.
          </li>
          <li>
            <strong>Después los borramos</strong>, o quitamos todo lo que permita saber de quién
            son. De las copias de seguridad desaparecen cuando caduca cada una, en 90 días como
            mucho.
          </li>
          <li>
            <strong>Lo que la ley obliga a guardar no se borra</strong>: tus tickets, tus facturas y
            sus registros. Nos encargas que los guardemos por ti, bloqueados y sin usarlos para nada
            más, hasta seis años desde que se hicieron. Puedes pedirnos una copia en ese tiempo, y
            guardar tú la tuya, que es a quien obliga la ley.
          </li>
          <li>
            Podemos guardar, también bloqueado, lo que haga falta para responder de este contrato
            mientras se nos pueda reclamar.
          </li>
          <li>
            Dejar de pagar no borra nada: la cuenta se queda en solo lectura, y te avisamos antes de
            borrar.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="11. Comprobar que cumplimos">
        <p>
          Te damos la información que necesites para comprobar que cumplimos este contrato. Si no
          bastara, puedes hacer una revisión, tú o alguien a quien encargues, una vez al año o
          cuando haya habido un fallo de seguridad: con 30 días de aviso, en horario de oficina,
          guardando el secreto y sin ver datos de otros locales. Cada uno paga lo suyo, salvo que la
          revisión descubra que hemos incumplido algo importante: entonces la pagamos nosotros.
        </p>
      </Apartado>

      <Apartado titulo="12. Quién responde de qué">
        <p>
          Cada uno responde de lo que le toca. Estook responde si no cumple este contrato o lo que
          la ley de datos pide a un encargado. Tú respondes de los datos que metes, de tener derecho
          a usarlos y de haber informado a las personas. Los límites de responsabilidad de las{' '}
          <a href="/condiciones/#de-que-respondemos-y-de-que-no">condiciones</a> valen también aquí,
          entre tú y Estook. Nunca recortan los derechos de las personas a las que pertenecen los
          datos ni lo que decida la Agencia o un juez.
        </p>
      </Apartado>

      <Apartado titulo="13. Cambios y dudas">
        <p>
          Si cambiamos algo importante de este contrato, te avisamos con 30 días, como dicen las
          condiciones. Para cualquier cosa de tus datos, escribe a{' '}
          <a href={`mailto:${TITULAR.correo}`}>{TITULAR.correo}</a> o llámanos, {HORARIO_DE_AYUDA}.
        </p>
      </Apartado>
    </PaginaLegal>
  );
}
