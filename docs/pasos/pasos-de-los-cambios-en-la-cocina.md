# Pasos de «Los cambios, en la cocina»

> **Para qué es esto:** poner en marcha la [0218](../decisiones/0218-los-cambios-llegan-a-la-cocina.md). **Con una migración, la API y la caja 1.14.0.** Mejor fuera del servicio.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «Los cambios llegan a la cocina (0218)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traerla y migrar

En el terminal, uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que ha puesto la **0188**.
- **Si da un error:** no sigas; mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**.
- **Qué debe salir:** en verde, en un minuto. Después, cierra y abre el TPV en cada aparato.

## 4 · Publicar la caja 1.14.0

- **Dónde:** en GitHub, **Actions** → **La caja para Windows** → **Run workflow**, en `main`, y en el hueco escribe **publicar**.
- **Qué debe salir:** en verde, y en **Releases**, «v1.14.0» como **Latest**. La campana de la caja avisa de la versión nueva.
- **Si en Releases sigue la 1.13.0:** el hueco se quedó vacío. Repítelo escribiendo **publicar**.

## 5 · Probarlo en IKATZ, con la pantalla de cocina

Manda una mesa con dos platos, uno con la nota «poco hecho». Después:

1. **La nota.** Cámbiala por «muy hecho». En cocina suena, la tarjeta late un minuto y se lee «poco hecho» tachado y «muy hecho» en naranja.
2. **Un plato por otro.** El de antes sale tachado encima del nuevo, en la misma fila.
3. **La alergia.** Márcale una a la mesa. Sale «ALERGIA NUEVA» en rojo y qué plato la lleva.
4. **La mesa.** Cámbiala de sitio. Sale la de antes tachada, una flecha y la nueva.
5. **Lo servido.** Tacha los dos platos en cocina y cambia la nota otra vez: no avisa.

## 6 · Con la impresora (cuando la tengas, o en el local del amigo)

1. **Su prueba.** Si la impresora se añadió con la caja 1.10.0 o más nueva, ya la tiene. Si es de antes, quítala y vuelve a añadirla en Ajustes del TPV › Impresoras: sale un papel con dos líneas y contestas **«¿Qué ves?»**. Sin eso no tacha.
2. **Repite el apartado 5.** Cada cambio saca un papel pequeño, con lo de antes tachado. **Si sale «ANTES» y «AHORA» sin tachar**, esa impresora no ha pasado su prueba, es de impacto o va por el puerto serie: se lee igual.
3. **Apagada.** Apágala, manda una mesa, cambia la nota y enciéndela: sale primero la comanda y después el cambio. **Déjala apagada veinticinco minutos** y mira que los tickets de la caja siguen saliendo.

**Si algo no sale así:** una foto del papel o de la pantalla, el número de la mesa y la hora.
