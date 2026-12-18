/*
 * Estado en vivo del doctor (modo práctica, dic-2026). La página se guarda en caché una hora,
 * así que el estado lo pide el navegador: GET /api/practicas/publico?doctores=<slugs>, que solo
 * responde estado, modalidad y hora estimada de llegada. Si falla, queda "Agenda abierta".
 * Se vuelve a pedir cada 2 minutos mientras la pestaña está a la vista.
 */
(function () {
  var script = document.currentScript;
  var base = script && script.getAttribute("data-backend");
  var tarjetas = Array.prototype.slice.call(document.querySelectorAll("[data-practica]"));
  if (!base || !tarjetas.length || !window.fetch) return;
  var slugs = tarjetas.map(function (t) { return t.getAttribute("data-practica"); }).filter(function (s) { return /^[a-z0-9-]{1,120}$/.test(s); });
  if (!slugs.length) return;
  var originales = new Map();

  function hora(iso) {
    return new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
  }

  function pintar(datos) {
    datos.forEach(function (d) {
      tarjetas.forEach(function (t) {
        if (t.getAttribute("data-practica") !== d.slug) return;
        var sello = t.querySelector(".doctor-sello");
        if (!sello) return;
        if (!originales.has(t)) originales.set(t, sello.innerHTML);
        t.classList.remove("doctor-activo", "doctor-camino");
        if (d.estado === "activa") {
          t.classList.add("doctor-activo");
          sello.textContent = d.modalidad === "videollamada" ? "En videollamada" : "Atendiendo ahora";
        } else if (d.estado === "en_camino" && d.llegadaEstimada) {
          t.classList.add("doctor-camino");
          sello.textContent = "Llega a las " + hora(d.llegadaEstimada);
        } else {
          sello.innerHTML = originales.get(t);
        }
      });
    });
  }

  function pedir() {
    if (document.visibilityState === "hidden") return;
    fetch(base.replace(/\/$/, "") + "/api/practicas/publico?doctores=" + slugs.join(","), { credentials: "omit" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && Array.isArray(j.data)) pintar(j.data); })
      .catch(function () {});
  }

  pedir();
  setInterval(pedir, 120000);
  document.addEventListener("visibilitychange", pedir);
})();
