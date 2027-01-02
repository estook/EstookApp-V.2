// El ayudante de la caja para Windows (la caja 1.10.0, decisión 0179).
//
// Lo que Node no sabe hacer sin módulos nativos, en un programa pequeño que compila el propio Windows
// (csc.exe del .NET Framework 4, que traen todos los Windows 10 y 11): por eso está en C# 5, sin nada
// de fuera. La caja lo arranca una vez y le habla por la entrada y la salida, una orden por línea en
// JSON: {"id":1,"que":"crudo",...} → {"id":1,"ok":true,...}.
//
//   impresoras   las impresoras de Windows (nombre, puerto, controlador, si está desconectada) y los
//                puertos USB de impresora con su fabricante, modelo y número de serie (su huella)
//   crudo        mandar bytes a una cola de Windows tal cual (RAW): ESC/POS o Star por USB
//   estado       cómo dice Windows que está una cola (sin papel, desconectada)
//   dibujar      el papel como imagen de puntos, con la letra de Windows (las chinas sin tabla, las
//                Star TSP100)
//   pagina       el papel por el controlador de Windows, como una página (una de oficina)
//   pegatina     una pegatina entera, dibujada al tamaño que se pida (0238)
//   pegatina_pagina  esa misma pegatina por el controlador de Windows, en papel de su tamaño
//   puertos      los puertos serie (COM), también los de Bluetooth y los cajones USB
//   serie        mandar bytes a un COM, y leer lo que conteste (el papel, el sensor del cajón)
//   opos_lista   los cajones OPOS (los de los TPV todo en uno), por su nombre
//   opos         abrir un cajón OPOS, o mirar si está abierto
//   preparar_usb dar a una impresora USB sin controlador una cola «Generic / Text Only» (pide permiso
//                de administrador una vez)
//
// Se compila para 32 bits: OPOS es de 32 bits y solo se carga en un programa de 32.

using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Printing;
using System.Drawing.Text;
using System.IO;
using System.IO.Ports;
using System.Management;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using Microsoft.Win32;

namespace Estook
{
    public static class Ayudante
    {
        static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 64 * 1024 * 1024 };

        [STAThread]
        public static int Main(string[] args)
        {
            Console.InputEncoding = new UTF8Encoding(false);
            var salida = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false));
            salida.AutoFlush = true;
            var entrada = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false));
            salida.WriteLine(Json.Serialize(new Dictionary<string, object> { { "listo", true }, { "version", 1 } }));
            string linea;
            while ((linea = entrada.ReadLine()) != null)
            {
                if (linea.Trim().Length == 0) continue;
                object id = null;
                Dictionary<string, object> respuesta;
                try
                {
                    var orden = Json.Deserialize<Dictionary<string, object>>(linea);
                    id = Valor(orden, "id");
                    respuesta = Hacer(orden);
                }
                catch (Exception fallo)
                {
                    respuesta = Fallo(fallo.Message);
                }
                respuesta["id"] = id;
                salida.WriteLine(Json.Serialize(respuesta));
            }
            return 0;
        }

        static Dictionary<string, object> Hacer(Dictionary<string, object> orden)
        {
            string que = Texto(orden, "que");
            switch (que)
            {
                case "impresoras": return Impresoras();
                case "crudo": return Crudo(Texto(orden, "cola"), Convert.FromBase64String(Texto(orden, "datos")));
                case "estado": return Estado(Texto(orden, "cola"));
                case "dibujar": return DibujarPapel(orden["papel"] as Dictionary<string, object>);
                case "pagina": return Pagina(Texto(orden, "cola"), orden["papel"] as Dictionary<string, object>);
                case "pegatina": return DibujarPegatina(orden["pegatina"] as Dictionary<string, object>);
                case "pegatina_pagina":
                    return PegatinaPagina(Texto(orden, "cola"), orden["pegatina"] as Dictionary<string, object>,
                        Numero(orden, "anchoMm", 62), Numero(orden, "altoMm", 40), Numero(orden, "cuantas", 1));
                case "puertos": return Puertos();
                case "serie":
                    return Serie(Texto(orden, "puerto"), Numero(orden, "baudios", 9600),
                        Convert.FromBase64String(Texto(orden, "datos")), Numero(orden, "leer", 0),
                        Numero(orden, "esperaMs", 1500));
                case "opos_lista": return OposLista();
                case "opos": return Opos(Texto(orden, "nombre"), Texto(orden, "accion"));
                case "preparar_usb": return PrepararUsb(Texto(orden, "puerto"), Texto(orden, "nombre"));
                default: return Fallo("No sé hacer «" + que + "»");
            }
        }

        // ── Lo de todos ────────────────────────────────────────────────────────

        static Dictionary<string, object> Bien()
        {
            return new Dictionary<string, object> { { "ok", true } };
        }

        static Dictionary<string, object> Fallo(string porque)
        {
            return new Dictionary<string, object> { { "ok", false }, { "porque", porque } };
        }

        static object Valor(Dictionary<string, object> d, string clave)
        {
            object v;
            return d != null && d.TryGetValue(clave, out v) ? v : null;
        }

        static string Texto(Dictionary<string, object> d, string clave)
        {
            object v = Valor(d, clave);
            return v == null ? "" : Convert.ToString(v);
        }

        static int Numero(Dictionary<string, object> d, string clave, int siNo)
        {
            object v = Valor(d, clave);
            if (v == null) return siNo;
            try { return Convert.ToInt32(v); } catch { return siNo; }
        }

        static bool Si(Dictionary<string, object> d, string clave)
        {
            object v = Valor(d, clave);
            return v is bool && (bool)v;
        }

        static IEnumerable<Dictionary<string, object>> Lista(object v)
        {
            var lista = v as IEnumerable;
            if (lista == null) yield break;
            foreach (object x in lista)
            {
                var d = x as Dictionary<string, object>;
                if (d != null) yield return d;
            }
        }

        // ── Las impresoras de Windows ───────────────────────────────────────────

        // Las colas de Windows, y los puertos USB de impresora con su huella.
        static Dictionary<string, object> Impresoras()
        {
            var colas = new List<object>();
            using (var buscador = new ManagementObjectSearcher(
                "SELECT Name, PortName, DriverName, WorkOffline, PrinterStatus, DetectedErrorState FROM Win32_Printer"))
            {
                foreach (ManagementObject p in buscador.Get())
                {
                    colas.Add(new Dictionary<string, object> {
                        { "nombre", Convert.ToString(p["Name"]) },
                        { "puerto", Convert.ToString(p["PortName"]) },
                        { "controlador", Convert.ToString(p["DriverName"]) },
                        { "desconectada", p["WorkOffline"] is bool && (bool)p["WorkOffline"] },
                        { "estado", ComoEsta(p) },
                    });
                }
            }
            var r = Bien();
            r["colas"] = colas;
            r["puertosUsb"] = PuertosUsb();
            return r;
        }

        static string ComoEsta(ManagementObject p)
        {
            if (p["WorkOffline"] is bool && (bool)p["WorkOffline"]) return "no_responde";
            int error = p["DetectedErrorState"] == null ? 0 : Convert.ToInt32(p["DetectedErrorState"]);
            if (error == 4) return "sin_papel";
            if (error == 3) return "poco_papel";
            if (error == 9) return "no_responde";
            int estado = p["PrinterStatus"] == null ? 0 : Convert.ToInt32(p["PrinterStatus"]);
            return estado == 7 ? "no_responde" : "lista";
        }

        // Windows apunta cada impresora USB que ha visto en la clase de puertos de impresora:
        // «##?#USB#VID_0519&PID_0003#SERIE#{28d78fad-…}», con su «USB001» en «Device Parameters».
        const string PUERTOS_DE_IMPRESORA =
            @"SYSTEM\CurrentControlSet\Control\DeviceClasses\{28d78fad-5a12-11d1-ae5b-0000f803a8c2}";

        static List<object> PuertosUsb()
        {
            var puertos = new List<object>();
            var forma = new Regex(@"USB#VID_([0-9A-Fa-f]{4})&PID_([0-9A-Fa-f]{4})#([^#]*)#", RegexOptions.IgnoreCase);
            using (var clase = Registry.LocalMachine.OpenSubKey(PUERTOS_DE_IMPRESORA))
            {
                if (clase == null) return puertos;
                foreach (string nombre in clase.GetSubKeyNames())
                {
                    var m = forma.Match(nombre);
                    if (!m.Success) continue;
                    using (var parametros = clase.OpenSubKey(nombre + @"\#\Device Parameters"))
                    using (var control = clase.OpenSubKey(nombre + @"\#\Control"))
                    {
                        if (parametros == null) continue;
                        object numero = parametros.GetValue("Port Number");
                        string base_ = Convert.ToString(parametros.GetValue("Base Name") ?? "USB");
                        if (numero == null) continue;
                        // El número de serie de verdad no lleva «&»: el que lleva lo inventó Windows.
                        string serie = m.Groups[3].Value;
                        if (serie.Contains("&")) serie = null;
                        bool conectado = control != null && Convert.ToInt32(control.GetValue("Linked") ?? 0) == 1;
                        puertos.Add(new Dictionary<string, object> {
                            { "puerto", base_ + Convert.ToInt32(numero).ToString("000") },
                            { "vid", m.Groups[1].Value.ToLowerInvariant() },
                            { "pid", m.Groups[2].Value.ToLowerInvariant() },
                            { "serie", serie },
                            { "conectado", conectado },
                        });
                    }
                }
            }
            return puertos;
        }

        static Dictionary<string, object> Estado(string cola)
        {
            string limpio = cola.Replace("\\", "\\\\").Replace("'", "\\'");
            using (var buscador = new ManagementObjectSearcher(
                "SELECT WorkOffline, PrinterStatus, DetectedErrorState FROM Win32_Printer WHERE Name = '" + limpio + "'"))
            {
                foreach (ManagementObject p in buscador.Get())
                {
                    var r = Bien();
                    r["estado"] = ComoEsta(p);
                    return r;
                }
            }
            return Fallo("No está");
        }

        // ── Mandar tal cual (RAW) ───────────────────────────────────────────────

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        class DOCINFO
        {
            [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
            [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
            [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
        }

        [DllImport("winspool.drv", EntryPoint = "OpenPrinterW", SetLastError = true, CharSet = CharSet.Unicode)]
        static extern bool OpenPrinter(string nombre, out IntPtr impresora, IntPtr defecto);
        [DllImport("winspool.drv", SetLastError = true)]
        static extern bool ClosePrinter(IntPtr impresora);
        [DllImport("winspool.drv", EntryPoint = "StartDocPrinterW", SetLastError = true, CharSet = CharSet.Unicode)]
        static extern int StartDocPrinter(IntPtr impresora, int nivel, [In] DOCINFO documento);
        [DllImport("winspool.drv", SetLastError = true)]
        static extern bool EndDocPrinter(IntPtr impresora);
        [DllImport("winspool.drv", SetLastError = true)]
        static extern bool StartPagePrinter(IntPtr impresora);
        [DllImport("winspool.drv", SetLastError = true)]
        static extern bool EndPagePrinter(IntPtr impresora);
        [DllImport("winspool.drv", SetLastError = true)]
        static extern bool WritePrinter(IntPtr impresora, byte[] datos, int cuantos, out int escritos);

        static Dictionary<string, object> Crudo(string cola, byte[] datos)
        {
            IntPtr impresora;
            if (!OpenPrinter(cola, out impresora, IntPtr.Zero)) return Fallo("No está");
            try
            {
                var documento = new DOCINFO { pDocName = "Estook TPV", pDataType = "RAW" };
                if (StartDocPrinter(impresora, 1, documento) == 0) return Fallo("No responde");
                try
                {
                    if (!StartPagePrinter(impresora)) return Fallo("No responde");
                    int escritos;
                    bool ok = WritePrinter(impresora, datos, datos.Length, out escritos);
                    EndPagePrinter(impresora);
                    if (!ok || escritos != datos.Length) return Fallo("Se cortó a medias");
                }
                finally { EndDocPrinter(impresora); }
            }
            finally { ClosePrinter(impresora); }
            return Bien();
        }

        // ── Dibujar el papel ────────────────────────────────────────────────────

        // La letra: de ancho fijo, para que las columnas cuadren como en letra de impresora.
        static FontFamily LaLetra()
        {
            foreach (string nombre in new[] { "Consolas", "Lucida Console", "Courier New" })
            {
                try { return new FontFamily(nombre); } catch { }
            }
            return FontFamily.GenericMonospace;
        }

        static float Veces(string tamano)
        {
            return tamano == "grande" ? 3 : tamano == "doble" ? 2 : tamano == "media" ? 1.25f : 1;
        }

        // ── La mesa que cambia de sitio (0218) ──────────────────────────────────

        // Con la letra de los rótulos de Windows, no la de ancho fijo: es un número enorme.
        static Font LetraDelRotulo(float tamano, bool negrita)
        {
            foreach (string nombre in negrita ? new[] { "Segoe UI", "Arial" } : new[] { "Segoe UI Semibold", "Segoe UI", "Arial" })
            {
                try { return new Font(new FontFamily(nombre), tamano, negrita ? FontStyle.Bold : FontStyle.Regular, GraphicsUnit.Pixel); } catch { }
            }
            return new Font(FontFamily.GenericSansSerif, tamano, negrita ? FontStyle.Bold : FontStyle.Regular, GraphicsUnit.Pixel);
        }

        static float AnchoDelRotulo(string texto, float tamano)
        {
            using (var b = new Bitmap(10, 10))
            using (var g = Graphics.FromImage(b))
            using (var letra = LetraDelRotulo(tamano, true))
                return g.MeasureString(texto, letra, PointF.Empty, StringFormat.GenericTypographic).Width;
        }

        // Los dos en una fila si caben grandes; si no («Terraza 12»), uno encima del otro.
        class CambioDeMesa
        {
            public bool EnFila;
            public float TamanoDe, TamanoA, AnchoDe, AnchoA, Alto;
        }

        static CambioDeMesa MedirElCambio(Dictionary<string, object> r, int puntos)
        {
            string de = Texto(r, "de"), a = Texto(r, "a");
            var m = new CambioDeMesa();
            float grande = puntos * 0.36f, util = puntos * 0.96f, flecha = puntos * 0.33f;
            float enFila = grande * Math.Min(1f, (util - flecha) / (AnchoDelRotulo(de, grande) + AnchoDelRotulo(a, grande)));
            m.EnFila = enFila >= puntos * 0.19f;
            m.TamanoDe = m.EnFila ? enFila : puntos * 0.15f * Math.Min(1f, util / AnchoDelRotulo(de, puntos * 0.15f));
            m.TamanoA = m.EnFila ? enFila : puntos * 0.2f * Math.Min(1f, util / AnchoDelRotulo(a, puntos * 0.2f));
            m.AnchoDe = AnchoDelRotulo(de, m.TamanoDe);
            m.AnchoA = AnchoDelRotulo(a, m.TamanoA);
            m.Alto = m.EnFila ? enFila * 1.35f : m.TamanoDe * 1.3f + puntos * 0.17f + m.TamanoA * 1.35f;
            return m;
        }

        static void Flecha(Graphics g, float x, float y, float largo, float punta, bool abajo)
        {
            using (var pluma = new Pen(Color.Black, punta * 0.4f))
            {
                if (abajo)
                {
                    g.DrawLine(pluma, x, y, x, y + largo - punta * 0.15f);
                    g.DrawLines(pluma, new[] { new PointF(x - punta, y + largo - punta), new PointF(x, y + largo), new PointF(x + punta, y + largo - punta) });
                }
                else
                {
                    g.DrawLine(pluma, x, y, x + largo - punta * 0.15f, y);
                    g.DrawLines(pluma, new[] { new PointF(x + largo - punta, y - punta), new PointF(x + largo, y), new PointF(x + largo - punta, y + punta) });
                }
            }
        }

        // El tachón: una raya negra gruesa con su borde blanco, para que se vea sobre el número.
        static void Tachon(Graphics g, float x0, float y0, float x1, float y1, float grueso)
        {
            using (var blanca = new Pen(Color.White, grueso * 1.9f)) g.DrawLine(blanca, x0, y0, x1, y1);
            using (var negra = new Pen(Color.Black, grueso)) g.DrawLine(negra, x0, y0, x1, y1);
        }

        static void DibujarElCambio(Graphics g, Dictionary<string, object> r, int puntos, float y)
        {
            string de = Texto(r, "de"), a = Texto(r, "a");
            var m = MedirElCambio(r, puntos);
            using (var letraDe = LetraDelRotulo(m.TamanoDe, false))
            using (var letraA = LetraDelRotulo(m.TamanoA, true))
            {
                if (m.EnFila)
                {
                    float hueco = puntos * 0.06f, largo = puntos * 0.2f;
                    float x = (puntos - (m.AnchoDe + m.AnchoA + 2 * hueco + largo)) / 2;
                    float medio = y + m.Alto / 2;
                    g.DrawString(de, letraDe, Brushes.Black, x, y, StringFormat.GenericTypographic);
                    float alto = m.TamanoDe * 0.27f;
                    Tachon(g, x - puntos * 0.02f, medio - alto, x + m.AnchoDe + puntos * 0.02f, medio + alto, puntos * 0.028f);
                    Flecha(g, x + m.AnchoDe + hueco, medio, largo, puntos * 0.055f, false);
                    g.DrawString(a, letraA, Brushes.Black, x + m.AnchoDe + 2 * hueco + largo, y, StringFormat.GenericTypographic);
                }
                else
                {
                    float xDe = (puntos - m.AnchoDe) / 2, xA = (puntos - m.AnchoA) / 2;
                    g.DrawString(de, letraDe, Brushes.Black, xDe, y, StringFormat.GenericTypographic);
                    float raya = y + m.TamanoDe * 0.72f;
                    using (var pluma = new Pen(Color.Black, puntos * 0.012f))
                        g.DrawLine(pluma, Math.Max(0, xDe - 10), raya, Math.Min(puntos, xDe + m.AnchoDe + 10), raya);
                    float bajo = y + m.TamanoDe * 1.3f;
                    Flecha(g, puntos / 2f, bajo + puntos * 0.02f, puntos * 0.12f, puntos * 0.045f, true);
                    g.DrawString(a, letraA, Brushes.Black, xA, bajo + puntos * 0.17f, StringFormat.GenericTypographic);
                }
            }
        }

        // Una imagen por trozo: blanco sobre negro no, negro sobre blanco; y luego a bits.
        static Dictionary<string, object> DibujarPapel(Dictionary<string, object> papel)
        {
            var dibujos = new List<object>();
            foreach (Bitmap imagen in Dibujar(papel))
            {
                using (imagen)
                {
                    int anchoEnBytes = imagen.Width / 8;
                    dibujos.Add(new Dictionary<string, object> {
                        { "anchoEnBytes", anchoEnBytes },
                        { "filas", Convert.ToBase64String(ABits(imagen)) },
                    });
                }
            }
            var r = Bien();
            r["dibujos"] = dibujos;
            return r;
        }

        static List<Bitmap> Dibujar(Dictionary<string, object> papel)
        {
            int columnas = Math.Max(16, Numero(papel, "columnas", 48));
            int puntos = Math.Max(128, Numero(papel, "puntos", 576)) / 8 * 8;
            float celda = (float)puntos / columnas;
            var familia = LaLetra();
            // El tamaño de letra con el que cada letra ocupa su celda: se mide a 100 y se escala.
            float tamano;
            using (var prueba = new Font(familia, 100f, FontStyle.Regular, GraphicsUnit.Pixel))
            using (var b = new Bitmap(10, 10))
            using (var g = Graphics.FromImage(b))
            {
                var medida = g.MeasureString("MMMMMMMMMM", prueba, PointF.Empty, StringFormat.GenericTypographic);
                tamano = 100f * celda / (medida.Width / 10f);
            }
            float alto = (float)Math.Ceiling(tamano * 1.25f);
            var imagenes = new List<Bitmap>();
            foreach (var trozo in Lista(Valor(papel, "trozos")))
            {
                var renglones = new List<Dictionary<string, object>>(Lista(Valor(trozo, "renglones")));
                // Primero se mide, luego se dibuja.
                float total = 0;
                foreach (var r in renglones) total += AltoDe(r, alto, puntos);
                int h = Math.Max(1, (int)Math.Ceiling(total));
                var imagen = new Bitmap(puntos, h, PixelFormat.Format32bppArgb);
                using (var g = Graphics.FromImage(imagen))
                {
                    g.Clear(Color.White);
                    g.TextRenderingHint = TextRenderingHint.SingleBitPerPixelGridFit;
                    float y = 0;
                    foreach (var r in renglones)
                    {
                        DibujarRenglon(g, r, familia, tamano, celda, alto, puntos, y);
                        y += AltoDe(r, alto, puntos);
                    }
                }
                imagenes.Add(imagen);
            }
            return imagenes;
        }

        static float AltoDe(Dictionary<string, object> r, float alto, int puntos)
        {
            string tipo = Texto(r, "tipo");
            if (tipo == "cambio_de_mesa") return MedirElCambio(r, puntos).Alto;
            if (tipo == "raya") return alto;
            // El logo del local (0280), con su aire por encima y por debajo.
            if (tipo == "logo") return Numero(r, "alto", 0) + 2 * AIRE_DEL_LOGO;
            if (tipo == "qr")
            {
                int lado = new List<object>(Lista2(Valor(r, "filas"))).Count;
                return lado * Math.Max(1, Numero(r, "puntosPorModulo", 4)) + alto;
            }
            // La banda, con un poco de aire por encima y por debajo.
            return alto * Veces(Texto(r, "tamano")) + (Si(r, "banda") ? 2 * AIRE_DE_LA_BANDA : 0);
        }

        const int AIRE_DE_LA_BANDA = 6;
        // El mismo de `logo.ts`, en puntos.
        const int AIRE_DEL_LOGO = 12;

        // Los puntos del logo, centrados. **Si vinieran mal, el ticket sale sin él**: nunca lo para.
        static void DibujarElLogo(Graphics g, Dictionary<string, object> r, int puntos, float y)
        {
            int anchoEnBytes = Numero(r, "anchoEnBytes", 0), alto = Numero(r, "alto", 0);
            byte[] filas;
            try { filas = Convert.FromBase64String(Texto(r, "filas")); }
            catch (FormatException) { return; }
            if (anchoEnBytes < 1 || alto < 1 || filas.Length != anchoEnBytes * alto) return;
            int ancho = anchoEnBytes * 8;
            int x0 = Math.Max(0, (puntos - ancho) / 2), y0 = (int)y + AIRE_DEL_LOGO;
            for (int fy = 0; fy < alto; fy++)
            {
                // De tramo negro en tramo negro: un rectángulo por cada uno, y no uno por punto.
                int desde = -1;
                for (int fx = 0; fx <= ancho; fx++)
                {
                    bool negro = fx < ancho && (filas[fy * anchoEnBytes + fx / 8] & (0x80 >> (fx % 8))) != 0;
                    if (negro && desde < 0) desde = fx;
                    else if (!negro && desde >= 0)
                    {
                        g.FillRectangle(Brushes.Black, x0 + desde, y0 + fy, fx - desde, 1);
                        desde = -1;
                    }
                }
            }
        }

        static IEnumerable<object> Lista2(object v)
        {
            var lista = v as IEnumerable;
            if (lista == null || v is string) yield break;
            foreach (object x in lista) yield return x;
        }

        static void DibujarRenglon(Graphics g, Dictionary<string, object> r, FontFamily familia, float tamano,
            float celda, float alto, int puntos, float y)
        {
            string tipo = Texto(r, "tipo");
            if (tipo == "raya")
            {
                if (Si(r, "discontinua"))
                    for (float x0 = 0; x0 < puntos; x0 += 14) g.FillRectangle(Brushes.Black, x0, y + alto / 2 - 1, Math.Min(9, puntos - x0), 3);
                else g.FillRectangle(Brushes.Black, 0, y + alto / 2 - 1, puntos, 2);
                return;
            }
            if (tipo == "cambio_de_mesa")
            {
                DibujarElCambio(g, r, puntos, y);
                return;
            }
            if (tipo == "logo")
            {
                DibujarElLogo(g, r, puntos, y);
                return;
            }
            if (tipo == "qr")
            {
                var filas = new List<string>();
                foreach (object f in Lista2(Valor(r, "filas"))) filas.Add(Convert.ToString(f));
                int modulo = Math.Max(1, Numero(r, "puntosPorModulo", 4));
                int lado = filas.Count * modulo;
                float x0 = (puntos - lado) / 2f;
                float y0 = y + alto / 2;
                for (int fy = 0; fy < filas.Count; fy++)
                    for (int fx = 0; fx < filas[fy].Length; fx++)
                        if (filas[fy][fx] == '1')
                            g.FillRectangle(Brushes.Black, x0 + fx * modulo, y0 + fy * modulo, modulo, modulo);
                return;
            }
            string texto = Texto(r, "texto");
            float veces = Veces(Texto(r, "tamano"));
            bool negrita = Si(r, "negrita");
            bool negativo = Si(r, "negativo");
            string alinear = Texto(r, "alinear");
            float ancho = texto.Length * celda * veces;
            float x = alinear == "centro" ? (puntos - ancho) / 2 : alinear == "derecha" ? puntos - ancho : 0;
            if (x < 0) x = 0;
            // «banda» (0218): el negro, de lado a lado del papel, y las letras un poco adentro.
            if (negativo && Si(r, "banda"))
            {
                y += AIRE_DE_LA_BANDA;
                g.FillRectangle(Brushes.Black, 0, y, puntos, alto * veces);
                x += Math.Min(celda, Math.Max(0, puntos - x - ancho));
            }
            else if (negativo) g.FillRectangle(Brushes.Black, x, y, ancho, alto * veces);
            using (var letra = new Font(familia, tamano * veces, negrita ? FontStyle.Bold : FontStyle.Regular, GraphicsUnit.Pixel))
            {
                var pincel = negativo ? Brushes.White : Brushes.Black;
                for (int i = 0; i < texto.Length; i++)
                {
                    if (texto[i] == ' ') continue;
                    g.DrawString(texto[i].ToString(), letra, pincel, x + i * celda * veces, y + alto * veces * 0.08f,
                        StringFormat.GenericTypographic);
                }
            }
            // Lo tachado (0218): de la primera letra a la última, sin los huecos del margen.
            var tachado = Valor(r, "tachado") as Dictionary<string, object>;
            if (tachado != null)
            {
                float desde = x + Numero(tachado, "desde", 0) * celda * veces;
                float hasta = x + Numero(tachado, "hasta", 0) * celda * veces;
                g.FillRectangle(Brushes.Black, desde, y + alto * veces * 0.52f, hasta - desde, Math.Max(3, 2.2f * veces));
            }
        }

        // A bits: 1 es negro, el bit más alto es el punto de la izquierda.
        static byte[] ABits(Bitmap imagen)
        {
            int ancho = imagen.Width, alto = imagen.Height, anchoEnBytes = ancho / 8;
            var bits = new byte[anchoEnBytes * alto];
            var datos = imagen.LockBits(new Rectangle(0, 0, ancho, alto), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            try
            {
                var fila = new byte[datos.Stride];
                for (int y = 0; y < alto; y++)
                {
                    Marshal.Copy(IntPtr.Add(datos.Scan0, y * datos.Stride), fila, 0, datos.Stride);
                    for (int x = 0; x < anchoEnBytes * 8; x++)
                    {
                        int b = fila[x * 4], v = fila[x * 4 + 1], r = fila[x * 4 + 2];
                        if (r * 299 + v * 587 + b * 114 < 128000)
                            bits[y * anchoEnBytes + x / 8] |= (byte)(0x80 >> (x % 8));
                    }
                }
            }
            finally { imagen.UnlockBits(datos); }
            return bits;
        }

        // ── Por el controlador, como una página ─────────────────────────────────

        static Dictionary<string, object> Pagina(string cola, Dictionary<string, object> papel)
        {
            var imagenes = Dibujar(papel);
            try
            {
                int siguiente = 0;
                using (var documento = new PrintDocument())
                {
                    documento.PrinterSettings.PrinterName = cola;
                    if (!documento.PrinterSettings.IsValid) return Fallo("No está");
                    documento.DocumentName = "Estook TPV";
                    documento.PrintController = new StandardPrintController();
                    documento.PrintPage += (s, e) =>
                    {
                        var imagen = imagenes[siguiente];
                        // A 80 mm de ancho (3,15 pulgadas), como un ticket, arriba a la izquierda.
                        float ancho = Math.Min(315f, e.MarginBounds.Width);
                        float alto = ancho * imagen.Height / imagen.Width;
                        e.Graphics.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.NearestNeighbor;
                        e.Graphics.DrawImage(imagen, e.MarginBounds.Left, e.MarginBounds.Top, ancho, alto);
                        siguiente++;
                        e.HasMorePages = siguiente < imagenes.Count;
                    };
                    if (imagenes.Count == 0) return Bien();
                    documento.Print();
                }
            }
            finally
            {
                foreach (var i in imagenes) i.Dispose();
            }
            return Bien();
        }

        // ── Las pegatinas (0238) ────────────────────────────────────────────────

        // Un renglón de la pegatina: lo que dice, su alto en unidades y cómo va.
        class RenglonDePegatina
        {
            public string Izquierda = "", Derecha = "";
            public float Alto = 1;
            public bool Negrita, Banda, Raya;
        }

        static List<RenglonDePegatina> LosRenglones(Dictionary<string, object> escrita, float ancho, float unidad)
        {
            var r = new List<RenglonDePegatina>();
            r.Add(new RenglonDePegatina { Izquierda = Texto(escrita, "tipo").ToUpper(), Derecha = Texto(escrita, "local"), Alto = 1.35f, Negrita = true, Banda = true });
            r.Add(new RenglonDePegatina { Izquierda = Texto(escrita, "nombre"), Alto = 1.75f, Negrita = true });
            foreach (var f in Lista(Valor(escrita, "filas")))
            {
                bool grande = Si(f, "grande");
                r.Add(new RenglonDePegatina { Izquierda = Texto(f, "que"), Derecha = Texto(f, "valor"), Alto = grande ? 1.7f : 1.1f, Negrita = grande });
            }
            r.Add(new RenglonDePegatina { Raya = true, Alto = 0.35f });
            var pie = new List<string>();
            foreach (object p in Lista2(Valor(escrita, "pie"))) pie.Add(Convert.ToString(p));
            // El lote, siempre; lo demás (los alérgenos, los grados), delante y en dos renglones si no cabe.
            for (int i = 0; i < pie.Count - 1; i++)
                foreach (string trozo in EnDos(pie[i], ancho, unidad))
                    r.Add(new RenglonDePegatina { Izquierda = trozo, Negrita = true, Alto = 1.05f });
            if (pie.Count > 0) r.Add(new RenglonDePegatina { Izquierda = pie[pie.Count - 1], Alto = 1.05f });
            return r;
        }

        static IEnumerable<string> EnDos(string texto, float ancho, float unidad)
        {
            string[] partes = texto.Split(new[] { " · " }, StringSplitOptions.None);
            if (partes.Length < 2 || AnchoDelRotulo(texto, unidad * 0.78f) <= ancho) { yield return texto; yield break; }
            int corte = (partes.Length + 1) / 2;
            yield return string.Join(" · ", partes, 0, corte);
            yield return string.Join(" · ", partes, corte, partes.Length - corte);
        }

        static void EscribirAjustado(Graphics g, string texto, float x, float y, float ancho, float alto, bool negrita, Brush pincel, bool derecha)
        {
            if (texto.Length == 0 || ancho <= 4) return;
            float tamano = alto * 0.78f;
            using (var prueba = LetraDelRotulo(tamano, negrita))
            {
                float mide = g.MeasureString(texto, prueba, PointF.Empty, StringFormat.GenericTypographic).Width;
                if (mide > ancho) tamano = tamano * ancho / mide;
            }
            using (var letra = LetraDelRotulo(tamano, negrita))
            {
                var mide = g.MeasureString(texto, letra, PointF.Empty, StringFormat.GenericTypographic);
                float donde = derecha ? x + ancho - mide.Width : x;
                g.DrawString(texto, letra, pincel, donde, y + (alto - mide.Height) / 2, StringFormat.GenericTypographic);
            }
        }

        static void PintarPegatina(Graphics g, Dictionary<string, object> escrita, float ancho, float alto)
        {
            float margen = ancho * 0.025f, util = ancho - 2 * margen;
            float unidad = alto / 8f;
            float total = 0;
            var renglones = new List<RenglonDePegatina>();
            // El alto de un renglón depende de cuántos salen, y eso, del ancho: con tres vueltas se asienta.
            for (int vuelta = 0; vuelta < 3; vuelta++)
            {
                renglones = LosRenglones(escrita, util, unidad);
                total = 0;
                foreach (var r in renglones) total += r.Alto;
                unidad = Math.Min(alto / (total + 0.15f), ancho / 11f);
            }
            float y = 0;
            // Si sobra alto, se reparte: la pegatina se ve llena y no arrinconada.
            float aire = renglones.Count > 1 ? Math.Max(0, alto - unidad * (total + 0.15f)) / (renglones.Count - 1) : 0;
            foreach (var r in renglones)
            {
                float h = unidad * r.Alto;
                if (r.Raya) g.FillRectangle(Brushes.Black, margen, y + h / 2, util, Math.Max(2, unidad * 0.06f));
                else if (r.Banda)
                {
                    g.FillRectangle(Brushes.Black, 0, y, ancho, h);
                    float mitad = Math.Min(util * 0.55f, AnchoDelRotulo(r.Izquierda, h * 0.7f));
                    EscribirAjustado(g, r.Izquierda, margen, y, mitad, h * 0.9f, true, Brushes.White, false);
                    EscribirAjustado(g, r.Derecha, margen + mitad + unidad * 0.6f, y, util - mitad - unidad * 0.6f, h * 0.75f, false, Brushes.White, true);
                }
                else if (r.Derecha.Length == 0) EscribirAjustado(g, r.Izquierda, margen, y, util, h, r.Negrita, Brushes.Black, false);
                else
                {
                    EscribirAjustado(g, r.Izquierda, margen, y + (h - Math.Min(h, unidad * 1.1f)) / 2, util * 0.3f, Math.Min(h, unidad * 1.1f), false, Brushes.Black, false);
                    EscribirAjustado(g, r.Derecha, margen + util * 0.32f, y, util * 0.68f, h, true, Brushes.Black, true);
                }
                y += h + aire;
            }
        }

        static Dictionary<string, object> DibujarPegatina(Dictionary<string, object> pegatina)
        {
            int ancho = Math.Max(80, Math.Min(1296, Numero(pegatina, "ancho", 496))) / 8 * 8;
            int alto = Math.Max(80, Math.Min(4000, Numero(pegatina, "alto", 320)));
            using (var imagen = new Bitmap(ancho, alto, PixelFormat.Format32bppArgb))
            {
                using (var g = Graphics.FromImage(imagen))
                {
                    g.Clear(Color.White);
                    g.TextRenderingHint = TextRenderingHint.SingleBitPerPixelGridFit;
                    PintarPegatina(g, Valor(pegatina, "escrita") as Dictionary<string, object>, ancho, alto);
                }
                var r = Bien();
                r["anchoEnBytes"] = ancho / 8;
                r["filas"] = Convert.ToBase64String(ABits(imagen));
                return r;
            }
        }

        static Dictionary<string, object> PegatinaPagina(string cola, Dictionary<string, object> pegatina, int anchoMm, int altoMm, int cuantas)
        {
            using (var documento = new PrintDocument())
            {
                documento.PrinterSettings.PrinterName = cola;
                if (!documento.PrinterSettings.IsValid) return Fallo("No está");
                documento.DocumentName = "Estook · Etiquetas";
                documento.PrintController = new StandardPrintController();
                // En centésimas de pulgada, como las pide Windows.
                int ancho = (int)Math.Round(anchoMm / 25.4 * 100), alto = (int)Math.Round(altoMm / 25.4 * 100);
                documento.DefaultPageSettings.PaperSize = new PaperSize("Estook", ancho, alto);
                documento.DefaultPageSettings.Margins = new Margins(0, 0, 0, 0);
                documento.DefaultPageSettings.Landscape = false;
                int van = 0;
                documento.PrintPage += (s, e) =>
                {
                    // Dentro de lo que esa impresora puede pintar: el resto lo recorta ella.
                    var cabe = e.PageSettings.PrintableArea;
                    float w = Math.Min(ancho, cabe.Width), h = Math.Min(alto, cabe.Height);
                    if (w <= 0 || h <= 0) { w = ancho; h = alto; }
                    PintarPegatina(e.Graphics, Valor(pegatina, "escrita") as Dictionary<string, object>, w, h);
                    van++;
                    e.HasMorePages = van < Math.Min(60, cuantas);
                };
                documento.Print();
            }
            return Bien();
        }

        // ── El puerto serie (también Bluetooth y los cajones USB) ───────────────

        static Dictionary<string, object> Puertos()
        {
            var nombres = new Dictionary<string, string>();
            try
            {
                using (var buscador = new ManagementObjectSearcher(
                    "SELECT Name FROM Win32_PnPEntity WHERE Name LIKE '%(COM%'"))
                {
                    foreach (ManagementObject p in buscador.Get())
                    {
                        string nombre = Convert.ToString(p["Name"]);
                        var m = Regex.Match(nombre, @"\((COM\d+)\)");
                        if (m.Success) nombres[m.Groups[1].Value.ToUpperInvariant()] = nombre;
                    }
                }
            }
            catch { }
            var puertos = new List<object>();
            foreach (string puerto in SerialPort.GetPortNames())
            {
                string nombre;
                nombres.TryGetValue(puerto.ToUpperInvariant(), out nombre);
                puertos.Add(new Dictionary<string, object> { { "puerto", puerto }, { "nombre", nombre ?? puerto } });
            }
            var r = Bien();
            r["puertos"] = puertos;
            return r;
        }

        static Dictionary<string, object> Serie(string puerto, int baudios, byte[] datos, int leer, int esperaMs)
        {
            if (!Regex.IsMatch(puerto, @"^COM\d{1,3}$", RegexOptions.IgnoreCase)) return Fallo("No está");
            using (var p = new SerialPort(puerto, baudios, Parity.None, 8, StopBits.One))
            {
                p.Handshake = Handshake.None;
                p.DtrEnable = true;
                p.RtsEnable = true;
                p.WriteTimeout = Math.Max(500, esperaMs);
                p.ReadTimeout = Math.Max(100, esperaMs);
                try { p.Open(); } catch { return Fallo("No responde"); }
                try { p.Write(datos, 0, datos.Length); } catch { return Fallo("Se cortó a medias"); }
                var leido = new List<byte>();
                if (leer > 0)
                {
                    var reloj = Stopwatch.StartNew();
                    while (leido.Count < leer && reloj.ElapsedMilliseconds < esperaMs)
                    {
                        try { leido.Add((byte)p.ReadByte()); } catch (TimeoutException) { break; }
                    }
                }
                // Que salga todo antes de cerrar el puerto.
                var vaciando = Stopwatch.StartNew();
                while (p.BytesToWrite > 0 && vaciando.ElapsedMilliseconds < 10000) System.Threading.Thread.Sleep(20);
                var r = Bien();
                r["leido"] = Convert.ToBase64String(leido.ToArray());
                return r;
            }
        }

        // ── OPOS: el cajón de un TPV todo en uno ────────────────────────────────

        static Dictionary<string, object> OposLista()
        {
            var cajones = new List<object>();
            using (var clave = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\OLEforRetail\ServiceOPOS\CashDrawer"))
            {
                if (clave != null)
                    foreach (string nombre in clave.GetSubKeyNames()) cajones.Add(nombre);
            }
            var r = Bien();
            r["cajones"] = cajones;
            return r;
        }

        static object Llamar(object objeto, string metodo, params object[] argumentos)
        {
            return objeto.GetType().InvokeMember(metodo, BindingFlags.InvokeMethod, null, objeto, argumentos);
        }

        static object Leer(object objeto, string propiedad)
        {
            return objeto.GetType().InvokeMember(propiedad, BindingFlags.GetProperty, null, objeto, null);
        }

        static void Poner(object objeto, string propiedad, object valor)
        {
            objeto.GetType().InvokeMember(propiedad, BindingFlags.SetProperty, null, objeto, new[] { valor });
        }

        static Dictionary<string, object> Opos(string nombre, string accion)
        {
            var tipo = Type.GetTypeFromProgID("OPOS.CashDrawer");
            if (tipo == null) return Fallo("Sin OPOS");
            object cajon = Activator.CreateInstance(tipo);
            try
            {
                if (Convert.ToInt32(Llamar(cajon, "Open", nombre)) != 0) return Fallo("No está");
                try
                {
                    if (Convert.ToInt32(Llamar(cajon, "ClaimDevice", 1000)) != 0) return Fallo("Lo tiene otro programa");
                    Poner(cajon, "DeviceEnabled", true);
                    var r = Bien();
                    if (accion == "abrir")
                    {
                        if (Convert.ToInt32(Llamar(cajon, "OpenDrawer")) != 0) return Fallo("No responde");
                    }
                    r["abierto"] = Convert.ToBoolean(Leer(cajon, "DrawerOpened"));
                    bool sabe = true;
                    try { sabe = Convert.ToBoolean(Leer(cajon, "CapStatus")); } catch { }
                    r["sabeSiEstaAbierto"] = sabe;
                    Poner(cajon, "DeviceEnabled", false);
                    Llamar(cajon, "ReleaseDevice");
                    return r;
                }
                finally { try { Llamar(cajon, "Close"); } catch { } }
            }
            finally { Marshal.ReleaseComObject(cajon); }
        }

        // ── Una impresora USB sin controlador ───────────────────────────────────

        // Windows ve la impresora («USB001») pero no tiene cola: se le pone una «Generic / Text Only»,
        // que pasa los bytes tal cual. Pide permiso de administrador una vez.
        static Dictionary<string, object> PrepararUsb(string puerto, string nombre)
        {
            if (!Regex.IsMatch(puerto, @"^USB\d{3}$")) return Fallo("No está");
            string limpio = Regex.Replace(nombre, @"[^\p{L}\p{N} ·._-]", "").Trim();
            if (limpio.Length == 0) limpio = "Estook " + puerto;
            string guion =
                "$ErrorActionPreference='Stop';" +
                "Add-PrinterDriver -Name 'Generic / Text Only';" +
                "Add-Printer -Name '" + limpio.Replace("'", "''") + "' -DriverName 'Generic / Text Only' -PortName '" + puerto + "'";
            var inicio = new ProcessStartInfo("powershell.exe",
                "-NoProfile -NonInteractive -ExecutionPolicy Bypass -Command \"" + guion + "\"")
            {
                Verb = "runas",
                UseShellExecute = true,
                WindowStyle = ProcessWindowStyle.Hidden,
            };
            try
            {
                using (var proceso = Process.Start(inicio))
                {
                    if (proceso == null || !proceso.WaitForExit(120000)) return Fallo("No se pudo");
                }
            }
            catch (System.ComponentModel.Win32Exception)
            {
                return Fallo("Sin permiso");
            }
            foreach (string impresora in PrinterSettings.InstalledPrinters)
            {
                if (impresora == limpio)
                {
                    var r = Bien();
                    r["cola"] = limpio;
                    return r;
                }
            }
            return Fallo("No se pudo");
        }
    }
}
