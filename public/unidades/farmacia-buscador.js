/**
 * Buscadores de las landings de farmacia (lib/unidades/pagina-farmacia.ts):
 *
 * 1. Medicamentos: busca en el catálogo de Lymbika vía /api/unidades/medicamentos, que ya
 *    decide en el servidor qué se puede mostrar con precio (venta libre) y qué no (receta).
 *    Cada resultado abre WhatsApp con el nombre del producto. Sin JavaScript, el formulario
 *    manda lo escrito directo a WhatsApp.
 * 2. Estudios de imagen: pestañas por tipo y filtro por nombre sobre la tabla que ya pintó el
 *    servidor (sin JavaScript se ven todas las tablas completas).
 * 3. Cotización (19-dic-2026): un solo carrito para toda la página. Se suman estudios (+ en su
 *    lista) y medicamentos con precio (+ en el buscador). La barra «Tu cotización» muestra el
 *    total, se abre al tocarla para quitar cosas, salta al agregar algo y «Mandar» abre la guía con
 *    la lista. Se guarda en sessionStorage para no perderlo al recargar.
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
    return "Mi cotización: " + elegidos.map(function (x) { return x.nombre + " (" + precioTexto(x) + ")"; }).join(", ") +
      ". Total estimado " + (t.desde ? "desde " : "") + pesos(t.total) + " MXN.";
  }
  function prepararEnvio(a) {
    if (!a) return;
    var m = mensaje();
    a.setAttribute("data-guia-mensaje", m);
    a.href = whatsapp(m);
  }

  // Barra «Tu cotización»: se abre al tocarla (lista con ×), salta al agregar algo.
  var barra = document.querySelector(".pp-barra");
  if (barra) {
    var abrir = barra.querySelector(".pp-barra-abrir");
    var panel = barra.querySelector(".pp-barra-panel");
    var items = barra.querySelector(".pp-barra-items");
    var antes = elegidos.length;
    function mostrarPanel(si) {
      panel.hidden = !si;
      abrir.setAttribute("aria-expanded", si ? "true" : "false");
      barra.classList.toggle("pp-abierta", si);
    }
    abrir.addEventListener("click", function () { mostrarPanel(panel.hidden); });
    barra.querySelector(".pp-barra-vaciar").addEventListener("click", function () { vaciar(); mostrarPanel(false); });
    items.addEventListener("click", function (e) {
      var q = e.target.closest && e.target.closest("[data-quitar]");
      if (q) quitar(q.getAttribute("data-quitar"));
    });
    alCambiar.push(function () {
      barra.hidden = !elegidos.length;
      document.body.classList.toggle("con-presupuesto", elegidos.length > 0);
      if (!elegidos.length) { mostrarPanel(false); antes = 0; return; }
      if (elegidos.length > antes) {
        barra.classList.remove("pp-salta");
        void barra.offsetWidth; // reinicia la animación
        barra.classList.add("pp-salta");
      }
      antes = elegidos.length;
      var t = totales();
      barra.querySelector(".pp-barra-cuenta").textContent = String(elegidos.length);
      barra.querySelector(".pp-barra-lista").textContent = elegidos.map(function (x) { return x.nombre; }).join(" · ");
      barra.querySelector(".pp-barra-total").textContent = (t.desde ? "desde " : "") + pesos(t.total);
      items.innerHTML = elegidos.map(function (x) {
        return '<li><span class="pp-item-nombre">' + escapar(x.nombre) + "</span>" +
          (x.ref && x.ref > x.precio ? '<s class="pp-item-ref">' + pesos(x.ref) + "</s>" : "") +
          '<span class="pp-item-precio">' + escapar(precioTexto(x)) + "</span>" +
          '<button type="button" class="pp-quitar" data-quitar="' + escapar(x.clave) + '" aria-label="Quitar ' + escapar(x.nombre) + '">×</button></li>';
      }).join("");
      var ahorro = barra.querySelector(".pp-barra-ahorro");
      ahorro.hidden = !t.ahorro;
      ahorro.textContent = t.ahorro ? "Te ahorras " + pesos(Math.round(t.ahorro)) + " frente al precio en lymbika.com." : "";
      prepararEnvio(barra.querySelector(".pp-barra-enviar"));
    });
  }

  // ── Medicamentos ────────────────────────────────────────────────────────────
  var form = document.getElementById("buscador-form");
  var input = document.getElementById("buscador-q");
  var caja = document.getElementById("buscador-resultados");
  if (form && input && caja && datos.whatsapp) {
    var reloj = null, ultima = "", control = null;

    function filaMed(r) {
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
    }

    function pintar(q, resultados) {
      if (!resultados.length) {
        caja.innerHTML =
          '<p class="bm-vacio">No lo encontramos en línea, pero puede que sí lo tengamos. <a href="' +
          escapar(whatsapp("Quiero saber si tienen " + q + ".")) + '" target="_blank" rel="noopener noreferrer">Pregúntanos por WhatsApp →</a></p>';
        return;
      }
      caja.innerHTML =
        '<ul class="bm-lista">' +
        resultados.map(filaMed).join("") +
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


    // ── Foto de receta o caja (20-dic-2026, Dr. Parra: «que suban su foto, el sistema la escanee y
    // cotice»). La foto se achica en el teléfono (JPEG ~1400 px), el backend solo devuelve los
    // nombres que lee (POST /api/recomendador/receta-foto, no la guarda) y aquí cada nombre se
    // busca en el catálogo como si lo hubieran escrito: mismos precios, mismo + a la cotización.
    var etiquetaFoto = document.querySelector(".br-foto");
    var archivo = document.getElementById("receta-foto");
    if (etiquetaFoto && archivo && datos.api && window.fetch && window.FileReader) {
      etiquetaFoto.hidden = false;
      var privado = document.querySelector(".br-privado");
      if (privado) privado.hidden = false;

      var achicar = function (file) {
        return new Promise(function (ok, mal) {
          var img = new Image();
          var url = URL.createObjectURL(file);
          img.onload = function () {
            var lado = 1400, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, lado / Math.max(w, h));
            var c = document.createElement("canvas");
            c.width = Math.round(w * k);
            c.height = Math.round(h * k);
            c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
            URL.revokeObjectURL(url);
            var q = 0.82, dato = c.toDataURL("image/jpeg", q);
            while (dato.length > 880000 && q > 0.4) { q -= 0.12; dato = c.toDataURL("image/jpeg", q); }
            ok(dato);
          };
          img.onerror = function () { URL.revokeObjectURL(url); mal(new Error("imagen")); };
          img.src = url;
        });
      };
      // Qué buscar en el catálogo por cada nombre leído: la primera palabra («Tempra», «Losartán») y,
      // si hay, las dos primeras («Ácido fólico»), sin dosis; con y sin acentos, porque el catálogo
      // trae ambos («Losartán», «Losartan») y Strapi los distingue. Luego `mejores` elige.
      var busquedas = function (nombre) {
        var palabras = nombre.replace(/\(.*?\)/g, " ").split(/\s+/).filter(function (p) { return /^[a-záéíóúüñ-]{3,}$/i.test(p); });
        if (!palabras.length) return [nombre.slice(0, 40)];
        var qs = [palabras[0]];
        if (palabras[1] && nombre.indexOf(palabras[0] + " " + palabras[1]) >= 0) qs.push(palabras[0] + " " + palabras[1]);
        qs.forEach(function (q) { if (sinAcentos(q) !== q.toLowerCase()) qs.push(sinAcentos(q)); });
        return qs.filter(function (q, i) { return q.length >= 3 && qs.indexOf(q) === i; }).map(function (q) { return q.slice(0, 40); });
      };
      // Los 2 que más se parecen a lo leído: empieza con el nombre, misma dosis, no es combinación
      // (si la receta no la pide) y tiene precio. Los que solo lo llevan en la sal quedan al final.
      var mejores = function (med, termino, lista) {
        var t = sinAcentos(termino), leido = sinAcentos(med.nombre);
        var palabras = leido.split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 3 || /^\d+$/.test(w); });
        var dosis = (leido.match(/\d+([.,]\d+)?(?=\s*(mg|mcg|g|ml|ui|%))/g) || []);
        // «caja c/30» no es combinación; «Losartán/hidroclorotiazida» sí.
        var combinado = function (x) { return x.replace(/\bc\s*\/\s*\d+/g, "").indexOf("/") >= 0; };
        var puntos = function (r) {
          var n = sinAcentos(r.nombre), p = 0;
          if (n.indexOf(t) === 0) p += 4;
          else if (n.indexOf(t) >= 0) p += 2;
          dosis.forEach(function (d) { if (new RegExp("(^|[^\\d.])" + d.replace(".", "\\.") + "\\s*(mg|mcg|g|ml|ui|%)").test(n)) p += 3; });
          if (combinado(n) && !combinado(leido)) p -= 3;
          palabras.forEach(function (w) { if (n.indexOf(w) >= 0) p += 1; });
          if (r.precio !== null) p += 1;
          return p;
        };
        return lista
          .map(function (r, i) { return { r: r, p: puntos(r), i: i }; })
          .sort(function (a, b) { return b.p - a.p || a.i - b.i; })
          .slice(0, 2)
          .map(function (x) { return x.r; });
      };
      var avisoFoto = function (texto) {
        caja.hidden = false;
        caja.innerHTML = '<p class="bm-vacio">' + texto + ' <a href="' + escapar(whatsapp("Les mando la foto de mi receta para que me coticen.")) + '" target="_blank" rel="noopener noreferrer">Mándala por WhatsApp →</a></p>';
      };

      archivo.addEventListener("change", function () {
        var file = archivo.files && archivo.files[0];
        archivo.value = "";
        if (!file) return;
        if (control) control.abort();
        ultima = "";
        input.value = "";
        caja.hidden = false;
        caja.innerHTML = '<p class="bm-cargando bm-leyendo">Leyendo tu foto… <small>tarda unos segundos</small></p>';
        caja.scrollIntoView({ behavior: "smooth", block: "nearest" });
        document.dispatchEvent(new CustomEvent("lymbika:receta-foto"));
        achicar(file)
          .then(function (imagen) {
            return fetch(datos.api + "/api/recomendador/receta-foto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ imagen: imagen }) });
          })
          .then(function (r) {
            if (r.status === 429) throw new Error("limite");
            if (!r.ok) throw new Error("falla");
            return r.json();
          })
          .then(function (lectura) {
            var meds = (lectura && lectura.medicamentos) || [];
            if (!lectura.legible || !meds.length) {
              avisoFoto("No alcanzamos a leer medicamentos en la foto. Prueba con más luz y la receta derecha, o");
              return;
            }
            return Promise.all(meds.map(function (m) {
              // El catálogo trae nombres con y sin acento («Losartán», «Losartan») y Strapi distingue
              // acentos: se busca de las dos formas y se juntan.
              var variantes = busquedas(m.nombre);
              return Promise.all(variantes.map(function (q) {
                return fetch("/api/unidades/medicamentos?q=" + encodeURIComponent(q))
                  .then(function (r) { return r.json(); })
                  .then(function (j) { return j.resultados || []; })
                  .catch(function () { return []; });
              })).then(function (listas) {
                var vistos = {}, todos = [];
                listas.forEach(function (l) { l.forEach(function (r) { if (!vistos[r.nombre]) { vistos[r.nombre] = 1; todos.push(r); } }); });
                return { med: m, resultados: mejores(m, variantes[0], todos) };
              });
            })).then(pintarFoto);
          })
          .catch(function (e) {
            avisoFoto(e && e.message === "limite" ? "Ya leímos varias fotos tuyas; espera un rato o" : "No pudimos leer la foto ahora.");
          });
      });

      var pintarFoto = function (grupos) {
        var conPrecio = [];
        var html = grupos.map(function (g) {
          var primero = g.resultados.filter(function (r) { return r.precio !== null; })[0];
          if (primero) conPrecio.push(primero);
          var titulo = '<p class="bf-leido"><b>' + escapar(g.med.nombre) + "</b>" + (g.med.presentacion ? " · " + escapar(g.med.presentacion) : "") + "</p>";
          if (!g.resultados.length) {
            return '<li class="bf-grupo">' + titulo + '<p class="bm-vacio">No lo vemos en línea. <a href="' + escapar(whatsapp("¿Tienen " + g.med.nombre + "?")) + '" target="_blank" rel="noopener noreferrer">Pregúntanos →</a></p></li>';
          }
          return '<li class="bf-grupo">' + titulo + '<ul class="bm-lista">' + g.resultados.map(filaMed).join("") + "</ul></li>";
        }).join("");
        var arts = conPrecio.map(function (r) {
          var a = { clave: "med:" + r.nombre, nombre: r.nombre, precio: r.precio };
          if (r.normal && r.normal > r.precio) a.ref = r.normal;
          return a;
        });
        // Los de receta no muestran precio en la página (misma regla que el buscador): esos se
        // cotizan por WhatsApp con la lista leída, en un toque.
        var sinPrecio = grupos.filter(function (g) { return !g.resultados.some(function (r) { return r.precio !== null; }); });
        var lista = sinPrecio.map(function (g) { return "- " + g.med.nombre + (g.med.presentacion ? " (" + g.med.presentacion + ")" : ""); }).join("\n");
        caja.innerHTML =
          '<div class="bf-cabeza"><p>Leímos <b>' + grupos.length + (grupos.length === 1 ? " medicamento" : " medicamentos") + "</b> en tu foto. Revisa que coincidan con tu receta.</p>" +
          (arts.length ? '<button type="button" class="boton bf-todos" data-pp-todos="' + escapar(JSON.stringify(arts)) + '">Sumar ' + (arts.length === 1 ? "el que tiene" : "los " + arts.length + " que tienen") + " precio</button>" : "") +
          (sinPrecio.length ? '<a class="boton bf-cotizar" href="' + escapar(whatsapp("Me cotizan mi receta, por favor:\n" + lista)) + '" target="_blank" rel="noopener noreferrer">Cotizar ' + (sinPrecio.length === 1 ? "el de receta" : "los " + sinPrecio.length + " de receta") + " por WhatsApp</a>" : "") +
          "</div>" +
          '<ul class="bf-lista">' + html + "</ul>" +
          '<p class="bm-nota">Precios en MXN, sujetos a cambio y a disponibilidad. Los medicamentos con receta se surten presentándola. Si algo no coincide, mándanos la foto por WhatsApp.</p>';
      };

      caja.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest(".bf-todos");
        if (!b) return;
        var arts = [];
        try { arts = JSON.parse(b.getAttribute("data-pp-todos")); } catch (err) { arts = []; }
        var nuevos = arts.filter(function (a) { return !tiene(a.clave); });
        if (!nuevos.length) return;
        elegidos = elegidos.concat(nuevos);
        guardar();
        b.textContent = "✓ En tu cotización";
        b.disabled = true;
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
