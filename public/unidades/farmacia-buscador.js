/**
 * Buscadores de las landings de farmacia (lib/unidades/pagina-farmacia.ts):
 *
 * 1. Medicamentos: busca en el catálogo de Lymbika vía /api/unidades/medicamentos, que ya
 *    decide en el servidor qué se puede mostrar con precio (venta libre) y qué no (receta).
 *    Cada resultado abre WhatsApp con el nombre del producto. Sin JavaScript, el formulario
 *    manda lo escrito directo a WhatsApp.
 * 2. Estudios de imagen: pestañas por tipo y filtro por nombre sobre la tabla que ya pintó el
 *    servidor (sin JavaScript se ven todas las tablas completas).
 * 3. Presupuesto (19-dic-2026): un solo carrito para toda la página. Se suman estudios (+ en su
 *    lista), medicamentos con precio (+ en el buscador), consulta, enfermería y cirugía (sección
 *    «Arma tu presupuesto»). La barra fija muestra el total y abre la guía con la lista. Se guarda
 *    en sessionStorage para no perderlo al recargar.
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

  // ── Presupuesto ─────────────────────────────────────────────────────────────
  // Artículo: { clave, nombre, precio, ref?, desde? }. `ref` = precio de referencia real (cirugía en
  // lymbika.com, medicamento en la tienda en línea) para el "te ahorras"; `desde` = precio desde.
  var LLAVE = "lymbika-presupuesto:" + location.pathname;
  var elegidos = [];
  try { elegidos = JSON.parse(sessionStorage.getItem(LLAVE) || "[]").filter(function (x) { return x && x.clave && x.nombre && x.precio > 0; }); } catch (e) { elegidos = []; }
  var alCambiar = [];

  function tiene(clave) {
    return elegidos.some(function (x) { return x.clave === clave; });
  }
  function guardar() {
    try { sessionStorage.setItem(LLAVE, JSON.stringify(elegidos)); } catch (e) { /* modo privado */ }
    alCambiar.forEach(function (f) { f(); });
  }
  function alternarArticulo(a) {
    var i = elegidos.findIndex(function (x) { return x.clave === a.clave; });
    if (i >= 0) elegidos.splice(i, 1);
    else elegidos.push(a);
    guardar();
  }
  function quitar(clave) {
    elegidos = elegidos.filter(function (x) { return x.clave !== clave; });
    guardar();
  }
  function vaciar() {
    elegidos = [];
    guardar();
  }
  function totales() {
    var total = 0, ahorro = 0, desde = false;
    elegidos.forEach(function (x) {
      total += x.precio;
      if (x.ref && x.ref > x.precio) ahorro += x.ref - x.precio;
      if (x.desde) desde = true;
    });
    return { total: total, ahorro: ahorro, desde: desde };
  }
  function precioTexto(x) {
    return (x.desde ? "desde " : "") + pesos(x.precio);
  }
  function mensaje() {
    var t = totales();
    return "Mi presupuesto: " + elegidos.map(function (x) { return x.nombre + " (" + precioTexto(x) + ")"; }).join(", ") +
      ". Total estimado " + (t.desde ? "desde " : "") + pesos(t.total) + " MXN.";
  }
  function prepararEnvio(a) {
    if (!a) return;
    var m = mensaje();
    a.setAttribute("data-guia-mensaje", m);
    a.href = whatsapp(m);
  }

  // Barra fija
  var barra = document.querySelector(".pp-barra");
  if (barra) {
    barra.querySelector(".pp-barra-limpiar").addEventListener("click", vaciar);
    alCambiar.push(function () {
      barra.hidden = !elegidos.length;
      document.body.classList.toggle("con-presupuesto", elegidos.length > 0);
      if (!elegidos.length) return;
      var t = totales();
      barra.querySelector(".pp-barra-n").textContent = elegidos.length === 1 ? "1 en tu presupuesto" : elegidos.length + " en tu presupuesto";
      barra.querySelector(".pp-barra-lista").textContent = elegidos.map(function (x) { return x.nombre; }).join(" · ");
      barra.querySelector(".pp-barra-total").textContent = (t.desde ? "desde " : "") + pesos(t.total);
      prepararEnvio(barra.querySelector(".pp-barra-enviar"));
    });
  }

  // Sección «Arma tu presupuesto»
  var ppSeccion = document.getElementById("presupuesto");
  if (ppSeccion) {
    ppSeccion.hidden = false;
    var ppBotones = ppSeccion.querySelectorAll(".pp-mas[data-pp]");
    var ppLista = ppSeccion.querySelector(".pp-lista");
    var ppVacio = ppSeccion.querySelector(".pp-vacio");
    var ppEnviar = ppSeccion.querySelector(".pp-enviar");
    var ppVaciar = ppSeccion.querySelector(".pp-vaciar");
    var ppSelect = ppSeccion.querySelector(".pp-cirugia");
    var ppMasCirugia = ppSeccion.querySelector(".pp-mas-cirugia");
    ppBotones.forEach(function (b) {
      b.addEventListener("click", function () {
        try { alternarArticulo(JSON.parse(b.getAttribute("data-pp"))); } catch (e) { /* atributo dañado */ }
      });
    });
    if (ppSelect && ppMasCirugia) {
      ppSelect.addEventListener("change", function () { ppMasCirugia.disabled = !ppSelect.value; });
      ppMasCirugia.addEventListener("click", function () {
        if (!ppSelect.value) return;
        try {
          var a = JSON.parse(ppSelect.value);
          if (!tiene(a.clave)) alternarArticulo(a);
        } catch (e) { /* opción dañada */ }
        ppSelect.value = "";
        ppMasCirugia.disabled = true;
      });
    }
    ppLista.addEventListener("click", function (e) {
      var q = e.target.closest && e.target.closest("[data-quitar]");
      if (q) quitar(q.getAttribute("data-quitar"));
    });
    ppVaciar.addEventListener("click", vaciar);
    alCambiar.push(function () {
      ppBotones.forEach(function (b) {
        var sel = false;
        try { sel = tiene(JSON.parse(b.getAttribute("data-pp")).clave); } catch (e) { sel = false; }
        b.setAttribute("aria-pressed", sel ? "true" : "false");
        b.textContent = sel ? "✓" : "+";
        b.closest(".pp-op").classList.toggle("pp-sel", sel);
      });
      var t = totales();
      ppLista.innerHTML = elegidos.map(function (x) {
        return '<li><span class="pp-item-nombre">' + escapar(x.nombre) + "</span>" +
          (x.ref && x.ref > x.precio ? '<s class="pp-item-ref">' + pesos(x.ref) + "</s>" : "") +
          '<span class="pp-item-precio">' + escapar(precioTexto(x)) + "</span>" +
          '<button type="button" class="pp-quitar" data-quitar="' + escapar(x.clave) + '" aria-label="Quitar ' + escapar(x.nombre) + '">×</button></li>';
      }).join("");
      ppVacio.hidden = elegidos.length > 0;
      ppVaciar.hidden = !elegidos.length;
      ppSeccion.querySelector(".pp-total-n").textContent = (t.desde ? "desde " : "") + pesos(t.total);
      var ahorro = ppSeccion.querySelector(".pp-ahorro");
      ahorro.hidden = !t.ahorro;
      ahorro.textContent = t.ahorro ? "Te ahorras " + pesos(Math.round(t.ahorro)) + " frente al precio en lymbika.com." : "";
      ppEnviar.setAttribute("aria-disabled", elegidos.length ? "false" : "true");
      if (elegidos.length) prepararEnvio(ppEnviar);
    });
    // Sin nada agregado el botón no abre la guía vacía: lleva a elegir.
    ppEnviar.addEventListener("click", function (e) {
      if (elegidos.length) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      ppSeccion.querySelector(".pp-ops").scrollIntoView({ behavior: "smooth", block: "center" });
    }, true);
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
            var art = r.precio !== null ? { clave: "med:" + r.nombre, nombre: r.nombre, precio: r.precio } : null;
            if (art && r.normal && r.normal > r.precio) art.ref = r.normal;
            return (
              '<li class="bm-fila"><a class="bm-item" href="' + escapar(whatsapp(texto)) + '" target="_blank" rel="noopener noreferrer">' +
              (r.foto ? '<img src="' + escapar(r.foto) + '" alt="" loading="lazy" width="56" height="56">' : '<span class="bm-sinfoto" aria-hidden="true"></span>') +
              '<span class="bm-nombre">' + escapar(r.nombre) + "</span>" +
              (r.precio !== null
                ? '<span class="bm-precio">' + pesos(r.precio) + " <small>MXN</small></span>"
                : '<span class="bm-receta">Pregunta el precio</span>') +
              '<span class="bm-pedir">Pedir</span></a>' +
              (art ? '<button type="button" class="bm-mas" data-pp="' + escapar(JSON.stringify(art)) + '" aria-pressed="' + (tiene(art.clave) ? "true" : "false") + '" aria-label="Agregar ' + escapar(r.nombre) + ' al presupuesto">' + (tiene(art.clave) ? "✓" : "+") + "</button>" : "") +
              "</li>"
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

    caja.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest(".bm-mas");
      if (!b) return;
      try { alternarArticulo(JSON.parse(b.getAttribute("data-pp"))); } catch (err) { /* atributo dañado */ }
    });
    alCambiar.push(function () {
      caja.querySelectorAll(".bm-mas").forEach(function (b) {
        var sel = false;
        try { sel = tiene(JSON.parse(b.getAttribute("data-pp")).clave); } catch (err) { sel = false; }
        b.setAttribute("aria-pressed", sel ? "true" : "false");
        b.textContent = sel ? "✓" : "+";
      });
    });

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

    // Selección de varios estudios: el "Agendar" de cada fila se vuelve un botón +/✓ que suma el
    // estudio al presupuesto. Sin JS cada fila sigue siendo su enlace.
    var filas = estudios.querySelectorAll("li[data-estudio]");
    function articuloEstudio(li) {
      return { clave: "est:" + li.getAttribute("data-estudio"), nombre: li.getAttribute("data-estudio"), precio: Number(li.getAttribute("data-precio")) };
    }
    alCambiar.push(function () {
      filas.forEach(function (li) {
        var sel = tiene("est:" + li.getAttribute("data-estudio"));
        li.classList.toggle("ei-sel", sel);
        var b = li.querySelector(".ei-mas");
        if (b) {
          b.setAttribute("aria-pressed", sel ? "true" : "false");
          b.textContent = sel ? "✓" : "+";
        }
      });
    });
    filas.forEach(function (li) {
      var enlace = li.querySelector(".ei-agendar");
      if (!enlace) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ei-mas";
      b.textContent = "+";
      b.setAttribute("aria-pressed", "false");
      b.setAttribute("aria-label", "Agregar " + li.getAttribute("data-estudio"));
      enlace.replaceWith(b);
      li.classList.add("ei-tocable");
      li.addEventListener("click", function () { alternarArticulo(articuloEstudio(li)); });
    });
  }

  guardar();
})();
