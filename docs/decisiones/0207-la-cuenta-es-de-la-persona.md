# 0207 · La cuenta es de la persona

**Fecha**: 23-dic-2026 · **Estado**: construido · **Migración 0182 y API**

Sale de la parte 2 de [la auditoría a fondo](../auditorias/la-auditoria-a-fondo.md).

## 1 · La regla

Una persona puede trabajar en dos empresas con una sola cuenta de Estook, y con una sola contraseña. Por eso:

- **Quien la lleva en una empresa gestiona su acceso a esa empresa**: su puesto, su PIN de ese local, retirarla.
- **Su contraseña solo la cambia ella** en cuanto tiene, o ha tenido, un puesto en otra empresa: con «He olvidado mi contraseña» le llega un enlace a su correo.
- Lo mismo para quien tiene acceso al admin de Estook.
- **A quien solo es de tu empresa se le sigue dando una contraseña nueva** desde Equipo › Accesos, como hasta ahora.

Es como lo hacen las empresas del sector: la cuenta es de la persona y la empresa le da o le quita el acceso.

## 2 · Dónde vive

- **En la base**: `estook.su_cuenta_es_solo_de_aqui` contesta sí o no, y `estook.poner_credencial` la pregunta antes de escribir.
- **En el servidor**: `poner_clave_a` la pregunta también, para decirlo con palabras. Antes de migrar, va como siempre.
- **La prueba**: `la-cuenta-es-de-la-persona.prueba.ts`, contra la API y contra la base.

## 3 · El efecto rebote, mirado

- **Accesos** no cambia: si no se puede, sale el porqué donde ya salían los errores.
- **Invitar, reactivar, retirar, el PIN y el enlace del correo**: no pasan por aquí y siguen igual.
- **La gestoría**, que suele llevar varias empresas, es a quien más le toca: su contraseña la cambia ella.

## 4 · Lo que decidió la IA

**Cuenta también un puesto que ya acabó** en otra empresa: la cuenta la tenía de antes, y puede seguir usándola.
