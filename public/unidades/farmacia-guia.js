/**
 * Guía antes de WhatsApp para las landings de farmacia (lib/unidades/pagina-farmacia.ts).
 * Al tocar un botón con data-guia, en lugar de abrir WhatsApp de inmediato hace 1 o 2
 * preguntas cortas (para quién, cuándo, especialidad…) y un nombre opcional, muestra el
 * mensaje que se va a mandar y entonces abre WhatsApp. Sin JavaScript, o si algo falla,
 * cada botón sigue siendo su enlace directo a WhatsApp.
 *
 * Las preguntas vienen del servidor (window.FARMACIA_GUIA). Nunca se pide ni se manda nada
 * clínico: el mensaje viaja en la URL de WhatsApp.
 */
(function () {
  "use strict";
  var datos = window.FARMACIA_GUIA;
  var dialogo = document.getElementById("guia");
  if (!datos || !dialogo || typeof dialogo.showModal !== "function") return;

  var estado = null; // { tipo, paso, respuestas: [], nombre }

  function escapar(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /** "¿Qué necesitas?": solo lleva a otra guía, no cuenta como paso. */
  function esMenu(p) {
    return p.preguntas.length === 1 && p.preguntas[0].opciones.every(function (o) { return o.tipo; });
  }

  function mensaje() {
    var p = datos.pasos[estado.tipo];
    var nombre = estado.nombre.trim().replace(/\s+/g, " ").slice(0, 40);
    var lineas = ["Hola, " + datos.nombre + "." + (nombre ? " Soy " + nombre + "." : ""), estado.mensaje || p.mensaje];
    estado.respuestas.forEach(function (r) {
      if (r) lineas.push(r.frase);
    });
    return lineas.join("\n");
  }

  function enlace() {
    return "https://wa.me/" + datos.whatsapp + "?text=" + encodeURIComponent(mensaje());
  }

  function pintar() {
    var p = datos.pasos[estado.tipo];
    var total = p.preguntas.length + 1;
    var actual = estado.paso + 1;
    var cuerpo;
    if (estado.paso < p.preguntas.length) {
      var q = p.preguntas[estado.paso];
      cuerpo =
        '<p class="guia-pregunta" id="guia-pregunta">' + escapar(q.texto) + "</p>" +
        '<div class="guia-opciones' + (q.opciones.length > 4 ? " guia-chips" : "") + '" role="group" aria-labelledby="guia-pregunta">' +
        q.opciones
          .map(function (o, i) {
            var elegida = estado.respuestas[estado.paso] === o;
            return '<button type="button" class="guia-opcion' + (elegida ? " elegida" : "") + '" data-opcion="' + i + '">' + escapar(o.etiqueta) + "</button>";
          })
          .join("") +
        "</div>";
    } else {
      cuerpo =
        '<label class="guia-nombre">¿Cómo te llamas? <small>(opcional)</small><input type="text" name="nombre" maxlength="40" autocomplete="given-name" value="' + escapar(estado.nombre) + '"></label>' +
        '<p class="guia-pregunta">Este es tu mensaje:</p>' +
        '<blockquote class="guia-mensaje"></blockquote>' +
        '<a class="boton guia-enviar" target="_blank" rel="noopener noreferrer" href="#">Enviar por WhatsApp</a>' +
        '<a class="guia-llamar" href="tel:+' + escapar(datos.whatsapp) + '">Prefiero llamar al ' + escapar(datos.telefono) + "</a>";
    }
    dialogo.innerHTML =
      '<div class="guia-caja">' +
      '<div class="guia-cabeza"><p class="guia-avance">' + (esMenu(p) ? "Elige una opción" : "Paso " + actual + " de " + total) + '</p><button type="button" class="guia-cerrar" aria-label="Cerrar">×</button></div>' +
      (esMenu(p) ? "" : '<div class="guia-barra" aria-hidden="true"><span style="width:' + Math.round((actual / total) * 100) + '%"></span></div>') +
      '<h2 id="guia-titulo">' + escapar(p.titulo) + "</h2>" +
      cuerpo +
      (estado.paso > 0 ? '<button type="button" class="guia-atras">← Atrás</button>' : "") +
      '<p class="guia-911">¿Es una emergencia? <a href="tel:911">Llama al 911</a></p>' +
      "</div>";
    if (estado.paso >= p.preguntas.length) actualizarMensaje();
    var foco = dialogo.querySelector(".guia-opcion.elegida, .guia-opcion, .guia-enviar");
    if (foco) foco.focus();
  }

  function actualizarMensaje() {
    var cita = dialogo.querySelector(".guia-mensaje");
    var boton = dialogo.querySelector(".guia-enviar");
    if (cita) cita.textContent = mensaje();
    if (boton) boton.href = enlace();
  }

  /** `mensaje`: el de un botón con data-guia-mensaje (p. ej. la tarjeta de una cirugía). */
  function abrir(tipo, mensaje) {
    estado = { tipo: tipo, mensaje: mensaje || "", paso: 0, respuestas: [], nombre: estado ? estado.nombre : "" };
    pintar();
    if (!dialogo.open) dialogo.showModal();
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-guia]");
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var tipo = a.getAttribute("data-guia");
    if (!datos.pasos[tipo]) return;
    e.preventDefault();
    abrir(tipo, a.getAttribute("data-guia-mensaje"));
  });

  dialogo.addEventListener("click", function (e) {
    if (e.target === dialogo || e.target.closest(".guia-cerrar")) return dialogo.close();
    if (e.target.closest(".guia-atras")) {
      estado.paso -= 1;
      return pintar();
    }
    var b = e.target.closest(".guia-opcion");
    if (b) {
      var opcion = datos.pasos[estado.tipo].preguntas[estado.paso].opciones[Number(b.getAttribute("data-opcion"))];
      // "¿Qué necesitas?": la opción lleva a la guía de ese servicio.
      if (opcion.tipo && datos.pasos[opcion.tipo]) return abrir(opcion.tipo);
      estado.respuestas[estado.paso] = opcion;
      estado.paso += 1;
      pintar();
      return;
    }
    if (e.target.closest(".guia-enviar")) setTimeout(function () { dialogo.close(); }, 300);
  });

  dialogo.addEventListener("input", function (e) {
    if (e.target.name === "nombre") {
      estado.nombre = e.target.value;
      actualizarMensaje();
    }
  });
})();
