/*
 * Conteo de visitas y toques de la página de la unidad (dic-2026, pedido del Dr. Parra).
 * Manda a POST /api/conteos solo { pagina, eventos }: sin cookies, sin IP guardada y sin nada
 * que escriba el paciente. Solo cuenta en lymbika.com (previews y local no ensucian los números),
 * salvo que el script traiga data-forzar.
 *
 * Eventos:
 *   vista                      al cargar
 *   abre-<guía>                tocó un botón que abre la guía (abre-cita, abre-estudios, abre-esp-pediatria…)
 *   envia-<guía>               dentro de la guía, tocó "Enviar por WhatsApp" (la conversión)
 *   correo-<guía>              la mandó por correo
 *   aparta-<guía>              apartó la cita en línea (evento lymbika:cita-apartada de la guía)
 *   confirma-<guía>            tocó «Confirmar por WhatsApp» después de apartar (evento lymbika:cita-confirma)
 *   llamar · asistente · whatsapp · como-llegar · estudio (agregó uno al carrito) · buscador (primer uso)
 *   presupuesto-<consulta|enfermeria|cirugia|medicamento>  tocó + en el simulador o en el buscador
 * La página es `location.pathname` sin la diagonal: cada unidad y sus subsitios se cuentan aparte.
 */
(function () {
  var script = document.currentScript;
  var base = script && script.getAttribute("data-backend");
  var forzar = script && script.hasAttribute("data-forzar");
  if (!base || !window.fetch) return;
  if (!forzar && location.hostname !== "lymbika.com") return;
  var pagina = location.pathname.replace(/^\/+|\/+$/g, "").toLowerCase();
  if (!/^[a-z0-9-]+(\/[a-z0-9-]+){0,3}$/.test(pagina)) return;

  var cola = [];
  var temporizador = null;
  var guia = null;
  var buscadorUsado = false;

  function limpio(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
      .slice(0, 28);
  }

  function enviar() {
    temporizador = null;
    if (!cola.length) return;
    var cuerpo = JSON.stringify({ pagina: pagina, eventos: cola.splice(0, 20) });
    var url = base.replace(/\/$/, "") + "/api/conteos";
    // Texto plano: el navegador no hace preflight y sendBeacon sobrevive a salir de la página.
    var ok = false;
    try { ok = navigator.sendBeacon && navigator.sendBeacon(url, new Blob([cuerpo], { type: "text/plain" })); } catch (e) { ok = false; }
    if (!ok) fetch(url, { method: "POST", body: cuerpo, headers: { "Content-Type": "text/plain" }, keepalive: true }).catch(function () {});
    if (cola.length) enviar();
  }

  function contar(evento) {
    if (!/^[a-z0-9_-]{2,40}$/.test(evento)) return;
    cola.push(evento);
    if (!temporizador) temporizador = setTimeout(enviar, 1500);
  }

  /** Nombre de la guía: cita-0 → cita; esp-3 → esp-<especialidad del botón>. */
  function nombreGuia(a) {
    var tipo = a.getAttribute("data-guia") || "";
    if (/^cita-\d+$/.test(tipo)) return "cita";
    if (/^esp-\d+$/.test(tipo)) {
      var t = a.querySelector("strong");
      return "esp-" + (limpio(t && t.textContent) || tipo.slice(4));
    }
    return limpio(tipo);
  }

  document.addEventListener("lymbika:cita-apartada", function () {
    contar("aparta-" + (guia || "cita"));
  });
  document.addEventListener("lymbika:cita-confirma", function () {
    contar("confirma-" + (guia || "cita"));
  });
  // Subió la foto de su receta para cotizar (farmacia-buscador.js).
  document.addEventListener("lymbika:receta-foto", function () {
    contar("foto-receta");
  });

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a, button");
    if (!a) return;
    if (a.matches("a[data-guia]")) {
      guia = nombreGuia(a);
      contar("abre-" + guia);
      return;
    }
    if (a.matches(".guia-enviar")) return contar("envia-" + (guia || "guia"));
    if (a.matches(".guia-enviar-correo")) return contar("correo-" + (guia || "guia"));
    if (a.closest("li[data-estudio]")) return contar("estudio");
    if (a.matches(".bm-mas")) return contar("presupuesto-medicamento");
    if (a.matches(".pp-mas")) {
      var clave = "";
      try { clave = JSON.parse(a.getAttribute("data-pp") || "{}").clave || ""; } catch (err) { clave = ""; }
      return contar("presupuesto-" + (a.matches(".pp-mas-cirugia") ? "cirugia" : limpio(clave.split(":")[0]) || "otro"));
    }
    var href = a.getAttribute("href") || "";
    if (/^tel:/.test(href)) return contar(href === "tel:911" ? "llamar-911" : "llamar");
    if (a.matches(".cta-wa")) return contar("asistente");
    if (/wa\.me|whatsapp\.com/.test(href)) return contar("whatsapp");
    if (/google\.[a-z.]+\/maps|maps\.google|maps\.app\.goo/.test(href)) return contar("como-llegar");
  }, true);

  document.addEventListener("input", function (e) {
    if (buscadorUsado || !e.target.closest || !e.target.closest("#buscador")) return;
    buscadorUsado = true;
    contar("buscador");
  }, true);

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") enviar();
  });
  window.addEventListener("pagehide", enviar);

  contar("vista");
})();
