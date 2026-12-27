# 0231 · El plan de gestión, por dentro

**26 de diciembre de 2026.** Qué lleva y cuánto cuesta lo decidió Richi en la [0227](0227-sin-saldo-la-contrasena-y-el-si-a-las-maquetas.md) y está en [la propuesta](../centro-de-control-y-plan-de-gestion.md), apartado 2. Aquí está lo que va por debajo: la base, la API, Stripe y Fogón. Lleva la migración 0197 y la API.

**Todavía no se puede contratar.** El plan existe y dice «Próximamente», como Esencial y Pay. Sus pantallas son la entrega siguiente, y encenderlo es lo último.

## 1 · Lo que no lleva

Estook TPV, la cocina, la caja, la facturación, el reparto, Jornadas, los informes de Negocio, el análisis de la zona y la Pausa.

- **La API contesta que no** a cada operación, aunque se la llame sin pasar por la pantalla.
- **La base tampoco lo guarda**: ni una mesa, ni una caja abierta, ni una reserva, ni un aparato de Estook TPV, ni un análisis de la zona. El aparato de fichar, sí: es de Horarios.
- **Una operación nueva hay que decidirla.** Si no está en [la lista de lo que lleva](../../servidor/aplicacion/lo-que-lleva-gestion.ts) ni marcada como que no, una prueba falla.
- **Lo ya hecho se queda.** Quien viene de Pro sigue viendo y descargando sus tickets, sus facturas y sus cierres.

## 2 · El total del día

Es el **cierre de caja de siempre**, así que no hay dos sitios donde mirar lo vendido.

- Se pone a mano o con la foto del cierre, uno o varios días a la vez, hasta un año atrás.
- **Se corrige escribiéndolo otra vez.** Queda quién puso cada cifra, cuál había y cuándo.
- **«No se abrió»** es un día a cero que lo dice. Un día sin poner sale como pendiente, no como cero.
- **Nunca se suma dos veces.** Un día con ventas de Estook TPV cuenta las suyas, aunque alguien pusiera también un total. Así, el mes en que se pasa a Pro suma unos días por su total y otros por sus ventas, sin repetir ninguno. Antes, un mes así solo contaba las ventas y perdía los totales: también está arreglado en Negocio.
- Lo ve y lo pone quien ve las ventas.

**Cuentas** dice lo vendido, lo que se va en género y en personal y lo que queda, por semana, mes o año y día a día. **El género es lo comprado**: sin ventas, el almacén no baja solo. Los días sin su total no entran en los porcentajes.

## 3 · Fogón: 120 fotos y 30 preguntas

- Se cuentan aparte. **Cada hoja es una foto.** Rellenar un escandallo, escribir los pasos o hacer el horario cuenta como una pregunta.
- **Una foto que no se puede leer no se le cuenta**, aunque a Estook le cueste.
- Al 80 % se avisa. Al acabarse, Fogón dice qué se ha acabado y qué día vuelve, y no gasta. Lo demás sigue.
- El freno es de **0,50 € al mes por local**, y no hay tope al día: el primer día se suben los albaranes atrasados.
- La revisión de los datos que se hace sola por la noche, en este plan solo usa las reglas, que no cuestan.
- **Al cambiar de plan a mitad de mes, cada uno cuenta lo suyo**: quien sube a Pro empieza con sus 500 créditos enteros, y quien baja a Gestión, con sus fotos.

**Lo que cuesta, medido** el 26 de diciembre con el modelo de hoy y por el mismo camino que la app (`herramientas/lectura/medir-el-cupo.ts`):

| Qué                                         | De media      | Lo más caro   |
| ------------------------------------------- | ------------- | ------------- |
| Una hoja de un albarán (20 leídas)          | 0,10 céntimos | 0,24 céntimos |
| El total del día, por foto (3 leídas)       | 0,03 céntimos | 0,03 céntimos |
| Una pregunta (5 hechas)                     | 0,01 céntimos | 0,03 céntimos |
| **Un mes entero: 120 fotos y 30 preguntas** | **0,10 €**    | **0,23 €**    |

Las fotos son las de la tanda de lectura: albaranes, facturas y tiques inventados, fotografiados torcidos, oscuros, arrugados o movidos. **Con papeles de un proveedor de verdad no está medido.** Las preguntas son de una cuenta de ejemplo: con más datos costarán algo más, y para eso está el freno.

## 4 · El NIF

- En Gestión es **opcional**. Quien lo necesita lo pone con su nombre y su dirección, y sale en sus facturas. Sin él, Stripe manda un recibo.
- **Al pasar a otro plan se pide**, y se dice antes de confirmar. Sin él no se cambia nada y no se cobra. En la Pausa no hace falta, y Gestión no la tiene.
- Estook mira que esté bien escrito, porque Stripe no lo comprueba. Con el Stripe de prueba se ha visto que admite los tres: el de una empresa, el DNI y el NIE.

## 5 · El precio

14,99 € + IVA al mes o 164,89 € + IVA al año, por local. Subir a otro plan entra hoy y bajar a Gestión, al acabar lo pagado ([0229](0229-subir-hoy-y-bajar-al-acabar-lo-pagado.md)).

**Un fallo que sacaron las pruebas:** el servidor no conocía el nombre del precio nuevo. Quien lo hubiera contratado habría pagado y seguiría en su plan de antes. Ahora los nombres salen de la lista de planes.

## 6 · Lo que decidió la IA por su cuenta

1. **Cada hoja de un albarán cuenta una foto.** Es lo que cuesta y lo que se entiende al hacerla.
2. **Al acabarse las preguntas no se paran las fotos**, ni al revés.
3. **Sin tope al día.** En los demás planes, un día no pasa de la décima parte del mes.
4. **Un total se puede poner hasta un año atrás**, para quien quiera traer los de antes.
5. **Se reclaman los siete últimos días**, no más: pedir los de hace un mes solo cansa.
6. **Agotados, recomendados y las bebidas de la carta** siguen en este plan: son de la carta que ve el cliente en el QR.
