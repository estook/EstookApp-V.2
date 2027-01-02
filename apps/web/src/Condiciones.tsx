import { HORARIO_DE_AYUDA, TELEFONO_DE_AYUDA } from '@estook/dominio';
import { Apartado, ElTitular, Lista, PaginaLegal, TITULAR } from './Legal.tsx';

/**
 * Las condiciones de uso (0042, 0235; completas en la 0274). En lenguaje llano y fieles a cómo funciona
 * Estook: se paga al empezar; con una oferta de prueba se pone la tarjeta y el primer cobro es al acabar
 * (0048); la renovación, cancelar y un cobro que falla se dicen aquí como en la app.
 *
 * **Largas, pero claras y con lo importante arriba, a propósito.** En España, una condición que no se ha
 * podido conocer, o que es ilegible, ambigua u oscura, **no entra en el contrato** (Ley 7/1998, arts. 5.5 y
 * 7): esconder algo en un texto largo es quedarse sin ello. De dónde sale cada punto, en
 * `docs/legal/las-condiciones.md`.
 *
 * **Las otras empresas y los cobros van aquí** (0235), y no al elegir plan. Si cambia algo, cambia
 * `VERSION_DE_LAS_CONDICIONES`.
 */
export function Condiciones() {
  return (
    <PaginaLegal titulo="Condiciones de uso" pagina="condiciones">
      <Apartado titulo="En corto">
        <p>Lo más importante, para que nada te pille por sorpresa:</p>
        <Lista>
          <li>
            <strong>Pagas por local, al mes o al año, y se renueva sola</strong> hasta que canceles.
            Puedes cancelar cuando quieras; lo ya pagado no se devuelve (puntos 4 y 5).
          </li>
          <li>
            <strong>
              Estook nunca tiene el dinero de tus clientes ni se lleva nada de tus cobros.
            </strong>{' '}
            Tu banco, Tapaya, Uber Eats o Glovo sí cobran sus comisiones, según su contrato contigo
            (puntos 6 y 7).
          </li>
          <li>
            <strong>Quien vende y quien factura eres tú.</strong> Tus datos fiscales, tus precios,
            el IVA y los alérgenos tienen que ser correctos (puntos 8, 9 y 10).
          </li>
          <li>
            <strong>Hay cosas que no se encienden hasta que las preparas</strong>: sin tu
            facturación no se cobra, y sin activar el cobro con tarjeta no se cobra con tarjeta
            desde Estook. En algunos sitios de España, Estook TPV todavía no puede hacer tickets
            (punto 2).
          </li>
          <li>
            <strong>A tu equipo le informas tú</strong> del registro de la jornada y de la ubicación
            al fichar (punto 11).
          </li>
          <li>
            <strong>Nuestra responsabilidad tiene un límite</strong>: lo que cuesta tu plan en doce
            meses, salvo dolo o culpa grave (punto 17).
          </li>
          <li>
            <strong>Tus datos son tuyos</strong> y te los puedes llevar. Cómo los cuidamos está en
            el <a href="/contrato-de-datos/">contrato de datos</a> (puntos 12 y 13).
          </li>
        </Lista>
        <p>
          Este resumen ayuda a entenderlas. Lo que vale son las condiciones enteras, que siguen.
        </p>
      </Apartado>

      <Apartado titulo="1. Quiénes somos">
        <p>Estook es un servicio de gestión para restaurantes que presta:</p>
        <ElTitular />
      </Apartado>

      <Apartado titulo="2. Qué contratas">
        <Lista>
          <li>
            El derecho a usar Estook por internet en los locales que pagas, mientras los pagas. Qué
            lleva cada plan está en <a href="/precios/">Precios</a>.
          </li>
          <li>
            Lo que aparece como «próximamente» todavía no está. No elijas un plan contando con ello.
          </li>
          <li>
            <strong>Algunas funciones necesitan algo más</strong>: un aparato, una impresora, la
            caja para Windows, tus datos fiscales, un trámite en Hacienda o un contrato con otra
            empresa. Te lo decimos antes de encenderlas.
          </li>
          <li>
            <strong>
              Hay funciones que no se encienden hasta que pones lo que la ley exige o te acepta
              quien las da.
            </strong>{' '}
            Sin tu facturación puesta no se abre la caja ni se cobra por internet. Sin activar el
            cobro con tarjeta no se cobra con tarjeta desde Estook. Sin los alérgenos de un plato,
            ese plato no se vende por internet. Te decimos qué falta y dónde se pone.
          </li>
          <li>
            <strong>Estook está hecho para locales de España.</strong> Estook TPV todavía no puede
            hacer tickets ni facturas si tu domicilio fiscal está en el País Vasco o en Navarra, o
            si tu local está en Ceuta o en Melilla, porque allí las normas son otras. Si es tu caso,
            escríbenos antes de contratar un plan con Estook TPV.
          </li>
          <li>
            Estas condiciones, la <a href="/privacidad/">política de privacidad</a> y el{' '}
            <a href="/contrato-de-datos/">contrato de datos</a> son todo el acuerdo. Si alguien te
            promete algo distinto al venderte Estook, pídenoslo por escrito en{' '}
            <a href={`mailto:${TITULAR.correo}`}>{TITULAR.correo}</a> antes de contratar: sin eso,
            no forma parte del contrato.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="3. Tu cuenta">
        <Lista>
          <li>
            <strong>Estook es para negocios y profesionales</strong>, no para consumidores. Quien
            crea la cuenta dice que puede contratar en nombre de su negocio.
          </li>
          <li>
            Los datos que das tienen que ser ciertos y estar al día, sobre todo los fiscales y los
            de contacto: ahí te avisamos de lo importante.
          </li>
          <li>
            La cuenta es tuya: guarda tu contraseña y no la compartas. Da acceso a tu equipo desde
            Equipo, cada uno con el suyo, y quítaselo a quien se va. El PIN es de cada persona: lo
            que se hace con él queda a su nombre.
          </li>
          <li>
            Eres responsable de lo que se haga con tu cuenta y las de tu equipo. Si crees que
            alguien ha entrado sin permiso, avísanos en cuanto lo sepas.
          </li>
          <li>
            Al crear la cuenta marcas que aceptas estas condiciones y el contrato de datos, y que
            has leído la política de privacidad. Cada persona de tu equipo las acepta la primera vez
            que entra (punto 23). Guardamos qué versión se aceptó y qué día. Las tienes siempre
            aquí, y puedes guardarlas o imprimirlas.
          </li>
          <li>
            Los avisos de estas condiciones te los mandamos al correo de tu cuenta o dentro de la
            aplicación, y valen desde que te llegan. Si cambias de correo, dínoslo.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="4. Planes, precio y pago">
        <Lista>
          <li>
            Estook se paga por local, al mes o al año, según el plan que elijas. Los precios se
            enseñan antes de pagar, sin IVA, y el IVA se suma aparte en cada cobro.
          </li>
          <li>
            Se paga con tarjeta, en la página segura de Stripe, al empezar. Sin un plan pagado no se
            puede usar Estook. <strong>La suscripción se renueva sola</strong> al final de cada
            periodo, al precio de tu plan, hasta que la canceles.
          </li>
          <li>
            La cuota es por local. Desde tres locales, cada uno paga un 5 % menos, en cualquier
            plan.
          </li>
          <li>
            <strong>Subir entra al momento</strong>: un plan mayor, un local más o pasar de pagar al
            mes a pagar al año. Ese día se cobra la diferencia por lo que queda de tu mes o de tu
            año, y se renueva el día de siempre. Al pasar a pagar al año, el año empieza ese día.
          </li>
          <li>
            <strong>Bajar entra al acabar lo que ya has pagado</strong>: un plan menor, un local
            menos o pasar de pagar al año a pagar al mes. Hasta ese día sigues con todo lo que
            tenías, puedes deshacer el cambio, y no se devuelve ni se guarda saldo por lo pagado.
          </li>
          <li>
            Si cierras un local, dejas de pagarlo al acabar lo que ya has pagado. Lo suyo no se
            borra: lo puedes ver y descargar, y corregir sus facturas.
          </li>
          <li>
            Antes de confirmar cualquier cambio te decimos cuánto se cobra ese día, cuándo entra y
            cuánto pagarás después.
          </li>
          <li>
            A veces hay una oferta de prueba gratis. Si creas la cuenta mientras está activa, tienes
            esos días de prueba: pones tu tarjeta al empezar,{' '}
            <strong>ese día no se cobra nada</strong> y el primer cobro es el día que acaba la
            prueba. Te avisamos por correo siete días antes. Si cancelas durante la prueba, no se te
            cobra nada.
          </li>
          <li>
            Un descuento, venga de una oferta o del código de un vendedor, dura lo que dice al
            aceptarlo. Después pagas el precio normal. No se pueden sumar dos.
          </li>
          <li>
            Si un cobro no se puede hacer, te avisamos cada día por correo y tienes siete días para
            arreglarlo. Pasados esos días, la cuenta queda en solo lectura: puedes ver y llevarte
            tus datos, pero no apuntar nada, hasta que se pague. No se borra nada.
          </li>
          <li>
            Si cierras una temporada o por obras, puedes pasar al plan Pausa: tu cuenta queda en
            solo lectura, con tus datos, por una cuota más baja. Empieza al acabar lo que ya has
            pagado, dura como mucho seis meses y se puede una vez cada doce meses. Vuelves cuando
            quieras, sin penalización, y ese día se cobra solo la diferencia por lo que quede del
            mes; a los seis meses vuelves solo al plan que tenías, y te avisamos por correo siete
            días antes. El plan Gestión no tiene Pausa.
          </li>
          <li>Las facturas te llegan por correo y las tienes en Ajustes › Plan y locales.</li>
          <li>
            Si cambiamos los precios, te avisamos con al menos 30 días, y el cambio se aplica a
            partir de tu siguiente renovación. Si no te conviene, puedes cancelar antes.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="5. Cancelar">
        <p>
          Puedes cancelar cuando quieras, en Ajustes › Plan y locales, sin dar un motivo. Sigues
          teniendo acceso hasta el final del periodo que ya has pagado y no se te vuelve a cobrar.
          Después la cuenta queda en solo lectura, con tus datos, durante 60 días (punto 13).
        </p>
        <p>
          <strong>Lo ya pagado no se devuelve</strong>, tampoco si pagas al año y te vas antes de
          que acabe, salvo que la ley o estas condiciones digan otra cosa. Un cobro repetido o
          equivocado sí se devuelve: escríbenos a info@estook.com.
        </p>
        <p>
          Estook puede terminar el contrato si dejas de pagar y no lo arreglas, si incumples el
          punto 15, o avisándote con 90 días si deja de dar el servicio. En este último caso te
          devolvemos lo pagado que no hayas usado.
        </p>
      </Apartado>

      <Apartado titulo="6. Los cobros a tus clientes">
        <p>
          <strong>Estook no cobra a tus clientes ni tiene nunca tu dinero</strong>: no es un banco
          ni una entidad de pago. Estook apunta lo que se cobra. Lo que pagas a Estook es tu cuota,
          y Estook no se lleva nada de tus cobros.
        </p>
        <Lista>
          <li>
            <strong>En efectivo</strong>, el dinero lo cobras y lo guardas tú. Estook lleva la
            cuenta de la caja con lo que apunta tu equipo; los descuadres son del local.
          </li>
          <li>
            <strong>Con tarjeta, en Gestión, Esencial y Pro</strong>, se cobra con el datáfono que
            tengas contratado con tu banco o con otra empresa, fuera de Estook. Ese contrato, sus
            comisiones, sus averías y las reclamaciones de una tarjeta son entre esa empresa y tú.
            En Pro, Estook registra el cobro que apunta tu equipo, pero no está conectado al
            datáfono: antes de dar una cuenta por cobrada, comprueba en él que el pago se ha
            aceptado.
          </li>
          <li>
            <strong>Con tarjeta, en Pay</strong>, cuando esté disponible, el cobro lo hace Tapaya
            s.r.o., una empresa que no es Estook. Contratas con ella al activarlo y aceptas{' '}
            <a href="https://tapaya.com/terms" target="_blank" rel="noreferrer">
              sus condiciones
            </a>
            . Tapaya comprueba tu negocio, como exige la ley, y puede no aceptarlo, pedirte más
            papeles o dejar de darte el servicio.{' '}
            <strong>Tapaya cobra una comisión por cada cobro</strong>, que depende de la tarjeta y
            se descuenta de lo que te ingresa. Puede cambiarla según su contrato contigo.
          </li>
          <li>
            <strong>Para cobrar con tarjeta desde Estook, primero hay que activarlo</strong>: dar
            los datos de tu negocio, tu cuenta del banco y tu documento de identidad, y que Tapaya
            te acepte. Hasta entonces no funciona, ni en el local ni por internet. Mientras tanto
            puedes cobrar en efectivo y con el datáfono de tu banco.
          </li>
          <li>
            <strong>Por internet</strong>, en tu tienda de pedidos online, cuando esté disponible,
            el pago también lo hace Tapaya, con su propia comisión. El dinero va de tu cliente a tu
            cuenta a través de ella, nunca por Estook.
          </li>
          <li>
            <strong>Las devoluciones y las reclamaciones.</strong> Si devuelves un cobro o un
            cliente lo reclama a su banco, lo que cueste y el resultado van por las condiciones de
            Tapaya o de tu banco. Puede que su comisión no se devuelva. Guarda el ticket y lo que
            demuestre la venta.
          </li>
          <li>
            <strong>Las plataformas de reparto</strong> cobran a tus clientes, te descuentan su
            comisión y te ingresan el resto, según tu contrato con ellas.
          </li>
          <li>
            Las comisiones que ves en Estook son cálculos con lo que nos dicen esas empresas o con
            lo que tú pones. La cifra que vale es la de su liquidación.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="7. Los servicios de otras empresas">
        <p>
          Algunas partes de Estook funcionan con otras empresas. Cada una tiene sus condiciones y
          sus precios, y puede cambiar su servicio, limitarlo, dejar de darlo o tener una avería.
        </p>
        <Lista>
          <li>
            <strong>Stripe</strong>: el cobro de tu cuota de Estook y sus facturas.
          </li>
          <li>
            <strong>Tapaya</strong>: el cobro con tarjeta de Pay.
          </li>
          <li>
            <strong>Verifacti (Bilbabit, S.L.)</strong>: manda a Hacienda los registros de tus
            tickets y facturas. Si Verifacti o Hacienda no contestan, se mandan después.
          </li>
          <li>
            <strong>Uber Eats y Glovo</strong>, si conectas tu tienda cuando esté disponible: los
            pedidos y la carta. Tu contrato, sus comisiones y lo que te ingresan son entre la
            plataforma y tú.
          </li>
          <li>
            <strong>Tu TPV de siempre</strong>, si lo conectas cuando esté disponible: su contrato y
            su funcionamiento son de quien te lo vendió.
          </li>
          <li>
            <strong>Google</strong>: entrar con tu cuenta de Google y la ficha de tu local, si los
            usas.
          </li>
          <li>
            <strong>Anthropic</strong>: Fogón, la inteligencia artificial de Estook.
          </li>
          <li>
            <strong>Supabase, Resend, Cloudflare, Sentry y GitHub</strong>: el servidor, los
            correos, los PDF, el aviso de errores y la publicación de la aplicación.
          </li>
        </Lista>
        <p>
          Estook responde del servicio que te da, con el límite del punto 17, también cuando se
          apoya en estas últimas. De lo que hace una empresa con la que contratas tú (tu banco, el
          datáfono, Tapaya, las plataformas de reparto o tu TPV) responde ella. Si una cambia o deja
          de funcionar y una parte de Estook depende de ella, intentaremos darte otra solución, pero
          no podemos garantizarla. Qué datos recibe cada una está en la{' '}
          <a href="/privacidad/">política de privacidad</a>.
        </p>
      </Apartado>

      <Apartado titulo="8. Tus tickets, tus facturas y tus impuestos">
        <Lista>
          <li>
            <strong>Quien vende y quien factura es tu negocio.</strong> Estook hace los tickets y
            las facturas con tus datos, tus precios y el IVA que pones: comprueba que son correctos.
          </li>
          <li>
            <strong>Antes de vender, deja la facturación puesta</strong>: tu empresa, dónde
            tributas, tus series y, si te toca, la autorización ante Hacienda. Te guiamos paso a
            paso. Mientras la facturación esté en pruebas, sus tickets no valen ante Hacienda.
          </li>
          <li>
            Un ticket o una factura emitidos no se borran ni se cambian: se corrigen con otro
            documento, como manda la ley. También si has cerrado el local.
          </li>
          <li>
            Estook fabrica el programa de facturación y responde de que cumple las normas que le
            tocan a un fabricante; lo dice su declaración responsable, que puedes ver en la
            aplicación. De lo que se escribe en él y de usarlo para todas tus ventas respondes tú.
          </li>
          <li>
            Autorizas a Verifacti a enviar a Hacienda tus registros cuando firmas su autorización.
            Puedes retirarla, y entonces esos envíos dejan de hacerse por Estook.
          </li>
          <li>
            Presentar tus impuestos y guardar tus facturas sigue siendo cosa tuya o de tu gestoría.
            Lo que Estook prepara para ella ayuda, y lo revisa ella.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="9. Vender por internet">
        <Lista>
          <li>
            En tu carta y tu tienda online <strong>quien vende eres tú</strong>, no Estook. El
            contrato de cada pedido es entre tu cliente y tú.
          </li>
          <li>
            La ley te pide que se vea quién eres (nombre, NIF, dirección y contacto), el precio
            final con IVA y con el envío, y los alérgenos antes de pagar. Estook te pide esos datos
            y los enseña; que sean verdad depende de ti.
          </li>
          <li>
            Los horarios, las zonas, los tiempos, el reparto, las quejas de tus clientes y lo que
            decidas devolver son cosa tuya. Si repartes tú, también lo es contratar y asegurar a
            quien lleva los pedidos.
          </li>
          <li>
            Si vendes alcohol, las normas de edad y de horario las cumples tú: Estook no comprueba
            la edad de nadie.
          </li>
          <li>
            <strong>Lo que publicas lo decides tú.</strong> Estook guarda y enseña tu carta, tu
            tienda y tu página de reservas como tú las escribes, sin revisarlas antes. Si algo de
            ellas es ilegal, se quita (punto 22).
          </li>
          <li>
            Los textos y las fotos que pongas tienen que ser tuyos o poder usarse. Las fotos de
            muestra de Estook son orientativas: elige las que se parezcan a lo que sirves.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="10. Los alérgenos, el APPCC, los costes y Fogón">
        <Lista>
          <li>
            Estook te ayuda a informar de los alérgenos con lo que tú pones en cada producto y en
            cada plato. Que sea verdad y esté al día depende de tu local, que es quien informa al
            cliente.
          </li>
          <li>
            El APPCC lo aplica tu local, que es quien responde de él. Estook propone un plan,
            recuerda los controles y guarda lo que apunta tu equipo: revisa que el plan es el de tu
            cocina. Si tu actividad necesita uno hecho por un profesional, Estook no lo sustituye.
          </li>
          <li>
            Los costes, los márgenes y las previsiones son cálculos hechos con tus datos: sirven
            para decidir, no lo garantizan.
          </li>
          <li>
            <strong>Fogón es una inteligencia artificial y puede equivocarse.</strong> Revisa lo que
            lee y lo que propone antes de darlo por bueno, y más si es de dinero, de alérgenos o de
            tu equipo. No sustituye a tu gestoría, a tu abogado ni a tu técnico de sanidad. No
            decide sobre ninguna persona: decide siempre alguien de tu local.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="11. Tu equipo, los fichajes y la ubicación">
        <Lista>
          <li>
            Estook te ayuda a llevar el registro diario de la jornada, los horarios, las vacaciones
            y las nóminas. Cumplir las normas laborales y tu convenio es cosa tuya.
          </li>
          <li>
            Cómo se reparten las propinas, y lo que tributan y cotizan, es cosa tuya. Estook solo
            las apunta.
          </li>
          <li>
            <strong>Antes de que tu equipo empiece a usarlo, infórmale</strong> de qué se registra y
            para qué. Estook le dice lo de la ubicación la primera vez que entra; si quieres un
            texto para contarle lo demás, pídenoslo y te lo mandamos.
          </li>
          <li>
            <strong>Al fichar desde el móvil se pide la ubicación</strong>, solo en ese momento,
            para saber a cuántos metros del local se ficha. Nadie está obligado a darla: sin permiso
            se ficha igual, y queda apuntado que no se sabe la distancia.
          </li>
          <li>
            Quien no quiera usar su móvil puede fichar al llegar, en Estook TPV o en la tablet del
            local, donde no se pide la ubicación.
          </li>
          <li>
            No uses lo que Estook registra para vigilar a nadie fuera de su trabajo ni para nada que
            la ley no permita.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="12. Tus datos son tuyos">
        <Lista>
          <li>
            Lo que escribes en Estook es tuyo. Nos das permiso para guardarlo, copiarlo y enseñarlo
            solo en lo que hace falta para darte el servicio.
          </li>
          <li>
            De los datos personales de tu equipo y de tus clientes el responsable eres tú, y Estook
            los trata por tu encargo, como dice el{' '}
            <a href="/contrato-de-datos/">contrato de datos</a>.
          </li>
          <li>
            De los datos de tu cuenta contigo el responsable es Estook, como explica la{' '}
            <a href="/privacidad/">política de privacidad</a>.
          </li>
          <li>
            Si escribes a tus clientes para contarles ofertas, hazlo solo con quien haya dicho que
            sí.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="13. Llevarte tus datos o cambiar de programa">
        <p>
          Puedes irte a otro programa, o a uno tuyo, cuando quieras, y te ayudamos a hacerlo. Es un
          derecho del Reglamento europeo de Datos (2023/2854, artículos 23 a 31).
        </p>
        <Lista>
          <li>
            <strong>Cómo.</strong> Descárgalos desde Estook o pídelos a{' '}
            <a href={`mailto:${TITULAR.correo}`}>{TITULAR.correo}</a>. No hace falta avisar con
            antelación. Te los damos en 30 días como mucho, y mientras tanto Estook sigue
            funcionando igual.
          </li>
          <li>
            <strong>Qué te llevas.</strong> Tus locales y su configuración; productos, proveedores y
            precios; compras, facturas de compra e inventarios; recetas, carta y menús; ventas,
            tickets, facturas, sus registros y los cierres de caja; equipo, horarios, fichajes,
            vacaciones y nóminas; reservas, clientes y pedidos; los registros del APPCC; y los
            papeles y las fotos que has subido.
          </li>
          <li>
            <strong>En qué formato.</strong> Hojas de cálculo (CSV), que abre cualquier programa, y
            tus papeles como los subiste.
          </li>
          <li>
            <strong>Qué no va.</strong> El programa de Estook, sus cálculos internos y las huellas
            de las contraseñas y los PIN, por seguridad.
          </li>
          <li>
            <strong>Hasta cuándo.</strong> Durante 60 días desde que acaba tu cuenta. Después se
            borra todo, menos lo que la ley obliga a guardar, como dice el contrato de datos.
          </li>
          <li>
            <strong>Cuánto cuesta.</strong> Nada. Irte antes de que acabe tu mes o tu año no lleva
            penalización, y lo ya pagado no se devuelve (punto 5).
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="14. Los aparatos, internet y las copias">
        <Lista>
          <li>
            Los ordenadores, las tabletas, los móviles, las impresoras, los cajones, el datáfono, la
            luz y la conexión a internet son cosa tuya. Comprueba que los tuyos sirven antes de
            abrir con Estook.
          </li>
          <li>
            Estook TPV está hecho para seguir tomando nota sin internet, y la caja para Windows,
            para cobrar y mandar a la cocina. Algunas cosas no funcionan sin conexión: el cobro con
            tarjeta integrado, los pedidos de internet y lo que depende de otra empresa. Al volver
            la conexión se sube lo pendiente: no borres los datos del aparato antes.
          </li>
          <li>
            Ten siempre otra forma de cobrar y de tomar nota, para un corte de luz o una avería.
          </li>
          <li>
            Hacemos copias de seguridad de todo Estook. Sirven para recuperar el servicio, no para
            deshacer algo que se borró o se cambió a propósito.
          </li>
          <li>
            Ten la aplicación y los aparatos al día: una versión vieja puede dejar de funcionar.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="15. Uso aceptable">
        <p>No se puede usar Estook para:</p>
        <Lista>
          <li>nada ilegal, ni para guardar datos de otros sin derecho a hacerlo;</li>
          <li>
            ocultar ventas, llevar una contabilidad doble o cambiar lo que ya se ha registrado para
            Hacienda;
          </li>
          <li>intentar entrar en cuentas ajenas o saltarse los límites de seguridad;</li>
          <li>sobrecargar el servicio, copiarlo, desmontarlo o revenderlo sin nuestro permiso;</li>
          <li>mandar mensajes a quien no los ha pedido.</li>
        </Lista>
        <p>
          Si pasa, podemos suspender la cuenta o la función afectada. Te avisamos antes y te damos
          un plazo para arreglarlo, salvo que sea urgente por la ley, por la seguridad o por otros
          clientes. <strong>Siempre te decimos por qué, por escrito, y puedes contestarnos.</strong>{' '}
          Para cerrar la cuenta del todo te avisamos con 30 días, salvo que la ley nos obligue a
          hacerlo antes, que sea algo grave o que se repita. Con la cuenta suspendida puedes seguir
          pidiendo tus datos.
        </p>
      </Apartado>

      <Apartado titulo="16. El servicio y la ayuda">
        <Lista>
          <li>
            Trabajamos para que Estook esté siempre disponible y guarde bien tus datos, pero{' '}
            <strong>ningún programa funciona siempre</strong>: puede haber paradas por
            mantenimiento, fallos o caídas de otras empresas. El mantenimiento previsto lo hacemos,
            si se puede, fuera de las horas de servicio.
          </li>
          <li>
            Te ayudamos por teléfono, en el {TELEFONO_DE_AYUDA}, y por correo, {HORARIO_DE_AYUDA}.
            Contestamos lo antes posible, sin un plazo garantizado.
          </li>
          <li>
            Estook cambia y mejora. Si vamos a quitar algo importante que usas, te avisamos con 30
            días y, si por eso ya no te sirve, puedes cancelar y te devolvemos lo pagado que no
            hayas usado.
          </li>
          <li>
            Lo que marcamos como «en pruebas» puede fallar o cambiar: no lo uses para nada del que
            dependa tu servicio.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="17. De qué respondemos y de qué no">
        <Lista>
          <li>
            Respondemos de darte el servicio con el cuidado de un buen profesional y de arreglar lo
            que falle por nuestra culpa.
          </li>
          <li>
            Las decisiones de tu negocio (lo que compras, lo que pagas, lo que vendes, a quién
            contratas y lo que declaras) son tuyas.
          </li>
          <li>
            <strong>No respondemos</strong> de lo que pase por datos equivocados o que faltan, por
            un uso distinto del que explicamos, por los aparatos o la conexión del local, por lo que
            hace una empresa con la que contratas tú, ni por causas que no dependen de nosotros y no
            se podían evitar, como una caída general de internet.
          </li>
          <li>
            <strong>Tampoco de las multas, los recargos o las inspecciones</strong> que vengan de lo
            que te toca cumplir a ti: tus impuestos, tu equipo, la sanidad, tus licencias y tus
            permisos.
          </li>
          <li>
            <strong>No respondemos de pérdidas indirectas</strong>, como beneficios que se dejan de
            ganar, ventas que no se hacen o daños a la imagen del local.
          </li>
          <li>
            <strong>El total que podemos llegar a pagarte</strong>, por todo lo que pase en un año,
            es lo que cuesta tu plan en doce meses.
          </li>
          <li>
            Estos límites <strong>no valen si hay dolo o culpa grave</strong> nuestra, ni en lo que
            la ley no deja limitar. Tampoco recortan los derechos de las personas sobre sus datos.
          </li>
          <li>
            Si ves un fallo, avísanos en cuanto puedas y haz lo razonable para que no vaya a más.
          </li>
          <li>
            Lo que queda registrado en Estook (qué se hizo, quién y a qué hora) sirve para saber qué
            pasó, mientras no se demuestre otra cosa.
          </li>
          <li>
            Si alguien nos reclama por algo que has hecho tú en contra de la ley o de estas
            condiciones (un texto, una foto, un dato, un plato o un cobro), te haces cargo tú, y te
            avisamos en cuanto nos llegue.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="18. Lo que es de Estook">
        <p>
          El programa, su diseño, sus textos, las fotos de muestra y la marca Estook son nuestros o
          tenemos permiso para usarlos. Con tu plan puedes usarlos, no quedártelos ni cederlos a
          otro. Las librerías de otros autores están en <a href="/licencias/">Licencias</a>. Si nos
          propones una mejora, podemos hacerla sin deberte nada.
        </p>
      </Apartado>

      <Apartado titulo="19. Cambios en estas condiciones">
        <p>
          Podemos cambiarlas si cambia la ley, el servicio, sus costes o una de las empresas en las
          que se apoya. Cada vez que cambian, te lo decimos en tu Panel y allí las aceptas. Si es
          algo importante, te avisamos por correo o dentro de la aplicación con al menos 30 días. Si
          no estás de acuerdo, puedes cancelar antes de que se apliquen; y si el cambio te perjudica
          y habías pagado por adelantado, te devolvemos lo que no hayas usado. Si sigues después de
          esa fecha, valen las nuevas.
        </p>
      </Apartado>

      <Apartado titulo="20. Si Estook pasa a otra empresa">
        <p>
          Aceptas que el titular de Estook pueda pasar este contrato a una sociedad que siga dando
          el servicio, por ejemplo la que se cree para llevar Estook, con las mismas condiciones. Te
          avisaremos con 30 días, y si no te parece bien puedes cancelar y te devolvemos lo pagado
          que no hayas usado. Tú puedes pasar tu cuenta a quien se quede con tu negocio: escríbenos
          y lo hacemos contigo.
        </p>
      </Apartado>

      <Apartado titulo="21. Ley, reclamaciones y contacto">
        <Lista>
          <li>
            Antes de nada, escríbenos a <a href={`mailto:${TITULAR.correo}`}>{TITULAR.correo}</a>:
            casi todo se arregla hablando, y te contestamos en 30 días como mucho.
          </li>
          <li>
            Estas condiciones se rigen por la ley española. Si hay que ir a un juez, es el que diga
            la ley.
          </li>
          <li>
            Si un punto no vale, los demás siguen valiendo. Que una vez no exijamos algo no quiere
            decir que renunciemos a ello.
          </li>
          <li>
            El contrato se hace en castellano y por internet. Si se traduce, vale la versión en
            castellano.
          </li>
          <li>
            Como es un contrato entre profesionales, acordamos que basta con la casilla del alta: no
            hacen falta la información previa ni la confirmación de los artículos 27.1 y 28.1 de la
            Ley 34/2002.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="22. Si ves algo ilegal en una página hecha con Estook">
        <p>
          Las cartas, las tiendas y las páginas de reservas las escribe cada local. Si en alguna ves
          algo ilegal, o una foto o un texto tuyos puestos sin permiso, escríbenos a{' '}
          <a href={`mailto:${TITULAR.correo}`}>{TITULAR.correo}</a>, aunque no tengas cuenta. Dinos:
        </p>
        <Lista>
          <li>la dirección exacta de la página;</li>
          <li>qué es, y por qué crees que va contra la ley;</li>
          <li>tu nombre y tu correo, y que lo que cuentas es cierto hasta donde tú sabes.</li>
        </Lista>
        <p>
          Te confirmamos que nos ha llegado, lo mira una persona y te decimos qué hemos decidido. Si
          es ilegal, lo quitamos cuanto antes y le decimos al local por qué. Tú y el local podéis
          pedirnos que lo volvamos a mirar.
        </p>
        <p>
          Ese correo es también el punto de contacto de Estook para las autoridades y para cualquier
          persona, en castellano y en inglés (Reglamento (UE) 2022/2065, artículos 11 y 12).
        </p>
      </Apartado>

      <Apartado titulo="23. Si usas Estook en tu trabajo">
        <p>
          Si entras en Estook porque trabajas en un local que lo usa, esto es lo que te toca a ti:
        </p>
        <Lista>
          <li>
            <strong>No pagas nada.</strong> El contrato es de tu local: los puntos de planes,
            cobros, impuestos y responsabilidad son para él.
          </li>
          <li>
            Lo usas para tu trabajo. Tu contraseña y tu PIN son tuyos: no los compartas, porque lo
            que se hace con ellos queda a tu nombre.
          </li>
          <li>
            <strong>Tus horarios, tus fichajes y lo demás de tu trabajo los lleva tu local</strong>,
            que es quien responde de esos datos. Para verlos, corregirlos o borrarlos, habla con él.
          </li>
          <li>
            <strong>La ubicación se usa solo cuando fichas con el móvil</strong>, para saber que
            estás en el local. Se guardan los metros, no el sitio. Si no la das, fichas igual, y
            también puedes fichar al llegar, en Estook TPV o en la tablet del local, donde no se
            pide.
          </li>
          <li>
            Aceptar estas condiciones no cambia tu contrato de trabajo ni te quita ningún derecho.
          </li>
        </Lista>
      </Apartado>
    </PaginaLegal>
  );
}
