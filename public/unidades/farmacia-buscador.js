/**
 * Buscadores de las landings de farmacia (lib/unidades/pagina-farmacia.ts):
 *
 * 1. Medicamentos: busca en el catálogo de Lymbika vía /api/unidades/medicamentos, que ya
 *    decide en el servidor qué se puede mostrar con precio (venta libre) y qué no (receta).
 *    Cada resultado abre WhatsApp con el nombre del producto. Sin JavaScript, el formulario
 *    manda lo escrito directo a WhatsApp.
 * 2. Estudios de imagen: pestañas por tipo y filtro por nombre sobre la tabla que ya pintó el
 *    servidor (sin JavaScript se ven todas las tablas completas).
 */
(function () {
  "use strict";
  var datos = window.FARMACIA_GUIA || {};

  function sinAcentos(t) {
    return String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  }
  function escapar(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pesos(n) {
    return "$" + n.toLocaleString("es-MX", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  }
  function whatsapp(texto) {
    return "https://wa.me/" + datos.whatsapp + "?text=" + encodeURIComponent("Hola, " + datos.nombre + ". " + texto);
  }

  // ── Medicamentos ────────────────────────────────────────────────────────────
  var form = document.getElementById("buscador-form");
  var input = document.getElementById("buscador-q");
  var caja = document.getElementById("buscador-resultados");
  if (form && input && caja && datos.whatsapp) {
    var reloj = null, ultima = "", control = null;

    function pintar(q, resultados) {
      if (!resultados.length) {
        caja.innerHTML =
          '<p class="bm-vacio">No lo encontramos en línea, pero puede que sí lo tengamos. <a href="' +
          escapar(whatsapp("Quiero saber si tienen " + q + ".")) + '" target="_blank" rel="noopener noreferrer">Pregúntanos por WhatsApp →</a></p>';
        return;
      }
      caja.innerHTML =
        '<ul class="bm-lista">' +
        resultados
          .map(function (r) {
            var texto = r.precio !== null ? "Quiero " + r.nombre + " (lo vi a " + pesos(r.precio) + ")." : "Quiero saber precio y disponibilidad de " + r.nombre + ".";
            return (
              '<li><a class="bm-item" href="' + escapar(whatsapp(texto)) + '" target="_blank" rel="noopener noreferrer">' +
              (r.foto ? '<img src="' + escapar(r.foto) + '" alt="" loading="lazy" width="56" height="56">' : '<span class="bm-sinfoto" aria-hidden="true"></span>') +
              '<span class="bm-nombre">' + escapar(r.nombre) + "</span>" +
              (r.precio !== null
                ? '<span class="bm-precio">' + pesos(r.precio) + " <small>MXN</small></span>"
                : '<span class="bm-receta">Pregunta el precio</span>') +
              '<span class="bm-pedir">Pedir</span></a></li>'
            );
          })
          .join("") +
        "</ul>" +
        '<p class="bm-nota">Precios en MXN, sujetos a cambio y a disponibilidad. Consulte a su médico. Los medicamentos con receta se surten presentándola.</p>';
    }

    function buscar() {
      var q = input.value.trim().replace(/\s+/g, " ");
      if (q === ultima) return;
      ultima = q;
      if (q.length < 3) {
        caja.innerHTML = "";
        caja.hidden = true;
        return;
      }
      caja.hidden = false;
      caja.innerHTML = '<p class="bm-cargando">Buscando…</p>';
      if (control) control.abort();
      control = typeof AbortController === "function" ? new AbortController() : null;
      fetch("/api/unidades/medicamentos?q=" + encodeURIComponent(q), control ? { signal: control.signal } : {})
        .then(function (r) { return r.json(); })
        .then(function (j) { if (q === ultima) pintar(q, j.resultados || []); })
        .catch(function (e) {
          if (e && e.name === "AbortError") return;
          caja.innerHTML = '<p class="bm-vacio">No pudimos buscar ahora. <a href="' + escapar(whatsapp("Quiero saber si tienen " + q + ".")) + '" target="_blank" rel="noopener noreferrer">Pregúntanos por WhatsApp →</a></p>';
        });
    }

    input.addEventListener("input", function () {
      clearTimeout(reloj);
      reloj = setTimeout(buscar, 300);
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      clearTimeout(reloj);
      buscar();
    });
    document.querySelectorAll("[data-buscar]").forEach(function (b) {
      b.addEventListener("click", function () {
        input.value = b.getAttribute("data-buscar");
        input.focus();
        buscar();
      });
    });
  }

  // ── Estudios de imagen ─────────────────────────────────────────────────────
  var estudios = document.getElementById("estudios-imagen");
  if (estudios) {
    var pestanas = estudios.querySelectorAll("[data-grupo]");
    var paneles = estudios.querySelectorAll(".ei-panel");
    var filtro = estudios.querySelector(".ei-filtro input");
    var vacio = estudios.querySelector(".ei-vacio");
    var activo = pestanas.length ? pestanas[0].getAttribute("data-grupo") : null;
    var LIMITE = 12, completo = false;
    var mas = estudios.querySelector(".ei-mas");
    estudios.classList.add("ei-js");

    function aplicar() {
      var q = filtro ? sinAcentos(filtro.value.trim()) : "";
      var total = 0;
      paneles.forEach(function (p) {
        // Con texto se busca en todos los tipos; sin texto, solo en la pestaña activa.
        var visibles = 0, i = 0;
        p.querySelectorAll("li").forEach(function (li) {
          // Sin texto, solo los primeros LIMITE de la pestaña hasta tocar "Ver todos".
          var ok = q ? sinAcentos(li.getAttribute("data-nombre")).indexOf(q) >= 0 : completo || i++ < LIMITE;
          li.hidden = !ok;
          if (ok) visibles++;
        });
        p.hidden = q ? visibles === 0 : p.getAttribute("data-panel") !== activo;
        if (!p.hidden) total += visibles;
      });
      pestanas.forEach(function (b) {
        var sel = !q && b.getAttribute("data-grupo") === activo;
        b.setAttribute("aria-selected", sel ? "true" : "false");
      });
      estudios.classList.toggle("ei-buscando", !!q);
      if (mas) {
        var panel = estudios.querySelector('.ei-panel[data-panel="' + activo + '"]');
        var n = panel ? panel.querySelectorAll("li").length : 0;
        mas.hidden = !!q || completo || n <= LIMITE;
        mas.textContent = "Ver los " + n + " estudios de " + (panel ? panel.getAttribute("data-titulo") : "");
      }
      if (vacio) vacio.hidden = total > 0;
    }

    pestanas.forEach(function (b) {
      b.addEventListener("click", function () {
        activo = b.getAttribute("data-grupo");
        completo = false;
        if (filtro) filtro.value = "";
        aplicar();
      });
    });
    if (filtro) filtro.addEventListener("input", aplicar);
    if (mas) mas.addEventListener("click", function () { completo = true; aplicar(); });
    aplicar();
  }
})();
