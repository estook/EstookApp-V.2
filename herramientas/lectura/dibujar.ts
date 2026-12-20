import type { Browser } from '@playwright/test';
import { deLetra, elImporte, losDatosDe, type LineaDelPapel, type Papel } from './papeles.ts';

/** Dibuja un papel de la tanda y le hace la foto: torcida, oscura, arrugada o movida. */

const LETRAS = { 4: 'A', 10: 'B', 21: 'C' } as Record<number, string>;
const euros = (n: number, punto: boolean) =>
  punto
    ? n.toFixed(2)
    : n
        .toFixed(2)
        .replace('.', ',')
        .replace(/\B(?=(\d{3})+,)/g, '.');

function lasCuentas(papel: Papel) {
  const porTipo = new Map<number, number>();
  for (const l of papel.lineas) porTipo.set(l.iva, (porTipo.get(l.iva) ?? 0) + elImporte(l));
  const cargos = (papel.cargos ?? []).reduce((a, c) => a + deLetra(c.i), 0);
  if (cargos !== 0) porTipo.set(21, (porTipo.get(21) ?? 0) + cargos);
  return [...porTipo]
    .sort((a, b) => a[0] - b[0])
    .map(([tipo, suma]) => {
      const base = papel.conIva === true ? Number((suma / (1 + tipo / 100)).toFixed(2)) : suma;
      const cuota = papel.conIva === true ? suma - base : Number(((suma * tipo) / 100).toFixed(2));
      return { tipo, base, cuota };
    });
}

function unaHoja(papel: Papel, lineas: readonly LineaDelPapel[], n: number, ultima: boolean) {
  const punto = papel.letra === 'maquina' && papel.clave === 'carne';
  const e = (x: number) => euros(x, punto);
  const cuentas = lasCuentas(papel);
  const total = cuentas.reduce((a, c) => a + c.base + c.cuota, 0);
  const datos = losDatosDe(papel.proveedor);
  const letra = {
    normal: '15px Arial',
    maquina: '15px "Courier New"',
    mano: '25px "Segoe Print","Comic Sans MS"',
    estrecha: '17px Consolas',
    pequena: '10.5px Arial',
  }[papel.letra ?? 'normal'];

  if (papel.tipo === 'otro') {
    return `<div style="font:26px Georgia;padding:60px;text-align:center"><h1>Bar de Mentira</h1><p>Croquetas caseras ..... 9,00 €</p><p>Gildas ..... 2,50 €</p><p>Tortilla ..... 7,00 €</p><p>Chuletón 1 kg ..... 48,00 €</p></div>`;
  }
  if (papel.tipo === 'tique') {
    return `<div style="font:${letra};padding:26px 20px;color:#555"><center><b>${papel.proveedor}</b><br>C/ Que No Existe, 1<br>CIF: ${datos.nif}<br>FACTURA SIMPLIFICADA: ${papel.numero}<br>${papel.fecha} 11:42</center><br>${lineas
      .map((l) =>
        l.c === '1'
          ? `<div style="display:flex"><span style="flex:1">1 ${l.t} ${LETRAS[l.iva] ?? ''}</span><span>${e(elImporte(l))}</span></div>`
          : `<div style="display:flex"><span style="flex:1">${l.c} ${l.t} ${LETRAS[l.iva] ?? ''}</span><span style="width:70px;text-align:right">${l.p ?? ''}</span><span style="width:70px;text-align:right">${e(elImporte(l))}</span></div>`,
      )
      .join(
        '',
      )}<br><div style="display:flex;font-size:24px"><b style="flex:1">TOTAL (€)</b><b>${e(total)}</b></div>TARJETA BANCARIA ${e(total)}<br><br>IVA &nbsp; BASE &nbsp; CUOTA<br>${cuentas.map((c) => `${LETRAS[c.tipo] ?? ''} ${String(c.tipo)}% &nbsp; ${e(c.base)} &nbsp; ${e(c.cuota)}`).join('<br>')}<br><br><center>GRACIAS POR SU VISITA</center></div>`;
  }

  const hay = (cual: (l: LineaDelPapel) => string | undefined) =>
    papel.lineas.some((l) => cual(l) !== undefined);
  const columnas: [string, (l: LineaDelPapel) => string, boolean][] = [
    ['Descripción', (l) => l.t, false],
    ...(hay((l) => l.b)
      ? ([['Bultos', (l: LineaDelPapel) => l.b ?? '', true]] as [
          string,
          (l: LineaDelPapel) => string,
          boolean,
        ][])
      : []),
    [
      'Cant.',
      (l) =>
        l.aMano === undefined
          ? l.c
          : `<s style="text-decoration:line-through 3px #1b3fae">${l.c}</s> <span style="font:30px 'Segoe Print';color:#1b3fae">${l.aMano}</span>`,
      true,
    ],
    ...(hay((l) => l.u)
      ? ([['Ud.', (l: LineaDelPapel) => l.u ?? '', false]] as [
          string,
          (l: LineaDelPapel) => string,
          boolean,
        ][])
      : []),
    ...(papel.sinImportes === true
      ? []
      : ([
          ['Precio', (l: LineaDelPapel) => l.p ?? '', true],
          ...(hay((l) => l.d) ? [['Dto%', (l: LineaDelPapel) => l.d ?? '', true]] : []),
          ['Importe', (l: LineaDelPapel) => e(elImporte(l)), true],
          ['IVA', (l: LineaDelPapel) => String(l.iva), true],
        ] as [string, (l: LineaDelPapel) => string, boolean][])),
    ...(hay((l) => l.lote)
      ? ([['Lote', (l: LineaDelPapel) => l.lote ?? '', false]] as [
          string,
          (l: LineaDelPapel) => string,
          boolean,
        ][])
      : []),
    ...(hay((l) => l.cad)
      ? ([['F.Cad.', (l: LineaDelPapel) => l.cad ?? '', false]] as [
          string,
          (l: LineaDelPapel) => string,
          boolean,
        ][])
      : []),
  ];
  const celda = `padding:${papel.letra === 'pequena' ? '3px 4px' : '7px 6px'};border-bottom:1px solid #bbb;`;
  return `<div style="font:${letra};padding:46px 40px;color:#1c1c1c">
    <div style="display:flex;justify-content:space-between"><div><b style="font-size:1.5em">${papel.proveedor}</b><br>NIF ${datos.nif} · Pol. Ind. Inventado, nave 3<br>Tel. ${datos.telefono} · ${datos.correo}<br>Cliente: BAR DE PRUEBA</div>
    <div style="text-align:right"><b>${papel.tipo === 'factura' ? 'FACTURA' : 'ALBARÁN'}</b><br>Nº ${papel.numero}<br>Fecha ${papel.fecha}${papel.dicenSer === undefined ? '' : `<br>Hoja ${String(n)} de ${String(papel.dicenSer)}`}</div></div><br>
    <table style="width:100%;border-collapse:collapse;font:inherit"><tr>${columnas.map(([t, , d]) => `<th style="${celda}border-bottom:2px solid #333;text-align:${d ? 'right' : 'left'}">${t}</th>`).join('')}</tr>
    ${lineas.map((l) => `<tr>${columnas.map(([, v, d]) => `<td style="${celda}text-align:${d ? 'right' : 'left'}">${v(l)}</td>`).join('')}</tr>`).join('')}</table><br>
    ${
      ultima && papel.sinImportes !== true
        ? `${(papel.cargos ?? []).map((c) => `<div style="text-align:right">${c.t}: ${c.i}</div>`).join('')}<br><table style="margin-left:auto;font:inherit"><tr><th style="${celda}">% IVA</th><th style="${celda}">Base</th><th style="${celda}">Cuota</th></tr>${cuentas.map((c) => `<tr><td style="${celda}">${String(c.tipo)}</td><td style="${celda}">${e(c.base)}</td><td style="${celda}">${e(c.cuota)}</td></tr>`).join('')}</table><p style="text-align:right;font-size:1.4em"><b>TOTAL ${e(total)} €</b></p>`
        : ''
    }<p style="margin-top:50px">Conforme, firma y sello:</p></div>`;
}

/** Las fotos de un papel, en JPEG y en base64, con el lado largo que se pida. */
export async function lasFotos(navegador: Browser, papel: Papel, lado: number): Promise<string[]> {
  const { foto } = papel;
  const tumbada = Math.abs(foto.gira ?? 0) === 90;
  const [w, h] = [750, 1000];
  const pagina = await navegador.newPage({
    viewport: { width: w, height: h },
    deviceScaleFactor: lado / h,
  });
  const hojas = papel.hojas ?? [[0, papel.lineas.length] as const];
  const salen: string[] = [];
  for (const [k, [desde, hasta]] of hojas.entries()) {
    const ultima = k === hojas.length - 1;
    // La hoja que falta no cambia el número de las otras.
    const numero = papel.clave === 'falta-una-hoja' && k === 1 ? 3 : k + 1;
    const ancho = papel.tipo === 'tique' ? 430 : 900;
    const escala = (w * (foto.ocupa ?? 0.94)) / ancho / (tumbada ? 1.25 : 1);
    await pagina.setContent(`<style>*{box-sizing:border-box}body{margin:0;overflow:hidden;height:${String(h)}px;background:linear-gradient(120deg,#6d4c33,#8a6545 40%,#5d3f29)}</style>
      <div style="position:absolute;inset:0;filter:brightness(${String(foto.luz ?? 1)}) blur(${String(foto.borroso ?? 0)}px);perspective:1400px">
        <div style="width:${String(ancho)}px;background:#fbfaf6;box-shadow:0 8px 30px #0008;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotateX(${String(foto.inclina ?? 0)}deg) rotate(${String(foto.gira ?? 0)}deg) scale(${String(escala)});${foto.arrugas === undefined ? '' : 'filter:url(#arruga)'}">
          ${unaHoja(papel, papel.lineas.slice(desde, hasta), numero, ultima)}
          ${foto.arrugas === undefined ? '' : '<div style="position:absolute;inset:0;background:linear-gradient(100deg,#0000 30%,#0003 33%,#fff4 35%,#0000 40%),linear-gradient(20deg,#0000 55%,#0003 58%,#fff5 60%,#0000 66%)"></div>'}
        </div>
        ${foto.sombra === true ? '<div style="position:absolute;inset:0;background:linear-gradient(115deg,#0000 45%,#0006 60%,#0007)"></div>' : ''}
      </div>
      <svg width="0" height="0"><filter id="arruga"><feTurbulence type="fractalNoise" baseFrequency="0.006 0.012" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="16"/></filter></svg>`);
    salen.push((await pagina.screenshot({ type: 'jpeg', quality: 82 })).toString('base64'));
  }
  await pagina.close();
  return salen;
}
