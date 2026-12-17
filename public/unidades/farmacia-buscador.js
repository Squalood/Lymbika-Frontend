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
  // Sin texto: los más pedidos y las listas completas cerradas por tipo (<details>). Con texto:
  // se ocultan los más pedidos y se abren solo los tipos con coincidencias.
  var estudios = document.getElementById("estudios-imagen");
  if (estudios) {
    var filtro = estudios.querySelector(".ei-filtro input");
    var destacados = estudios.querySelector(".ei-destacados");
    var titulo = estudios.querySelector(".ei-todos-titulo");
    var grupos = estudios.querySelectorAll(".ei-grupo");
    var vacio = estudios.querySelector(".ei-vacio");

    function aplicar() {
      var q = sinAcentos(filtro.value.trim());
      var total = 0;
      grupos.forEach(function (g) {
        var n = 0;
        g.querySelectorAll("li").forEach(function (li) {
          var ok = !q || sinAcentos(li.getAttribute("data-nombre")).indexOf(q) >= 0;
          li.hidden = !ok;
          if (ok) n++;
        });
        g.hidden = !!q && n === 0;
        g.open = !!q && n > 0;
        total += n;
      });
      if (destacados) destacados.hidden = !!q;
      if (titulo) titulo.textContent = q ? "Resultados" : "Todos los estudios";
      if (vacio) vacio.hidden = !q || total > 0;
    }
    if (filtro) filtro.addEventListener("input", aplicar);
  }
})();
