/**
 * Guía antes de WhatsApp para las landings de farmacia (lib/unidades/pagina-farmacia.ts).
 * Al tocar un botón con data-guia, en lugar de abrir WhatsApp de inmediato hace 1 o 2
 * preguntas cortas (para quién, cuándo, especialidad…) y un nombre opcional, muestra el
 * mensaje que se va a mandar y entonces abre WhatsApp. Sin JavaScript, o si algo falla,
 * cada botón sigue siendo su enlace directo a WhatsApp.
 *
 * Las preguntas vienen del servidor (window.FARMACIA_GUIA). Nunca se pide ni se manda nada
 * clínico: el mensaje viaja en la URL de WhatsApp.
 *
 * Citas con doctor: una pregunta con `dinamica: "dia"` ofrece los próximos días en que atiende
 * (`dias`, 0 = domingo) y una con `dinamica: "hora"` los horarios de ese día (`desde`, `hasta`,
 * `duracion`), sin los que ya pasaron si el día es hoy. Una opción con `direccion: true`
 * (enfermería a domicilio) pide la dirección en el último paso. Con `datos.correo`, el último
 * paso ofrece también mandar la solicitud por correo (mailto), con un teléfono para confirmar.
 */
(function () {
  "use strict";
  var datos = window.FARMACIA_GUIA;
  var dialogo = document.getElementById("guia");
  if (!datos || !dialogo || typeof dialogo.showModal !== "function") return;

  var estado = null; // { tipo, paso, respuestas: [], nombre, telefono, direccion }
  var DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

  function minutos(hhmm) {
    var p = String(hhmm).split(":");
    return Number(p[0]) * 60 + Number(p[1] || 0);
  }
  function hora(min) {
    var h = Math.floor(min / 60), m = min % 60;
    return (h > 12 ? h - 12 : h) + ":" + (m < 10 ? "0" : "") + m + (h >= 12 ? " p. m." : " a. m.");
  }
  function ahoraMin() {
    var d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }

  /** Opciones de una pregunta; las dinámicas se calculan al momento con la fecha del teléfono. */
  function opciones(q) {
    if (q.dinamica === "dia") {
      var lista = [], d = new Date();
      d.setHours(12, 0, 0, 0);
      // Hoy solo si aún queda una cita con al menos una hora de margen.
      var ultima = minutos(q.hasta) - q.duracion;
      for (var i = 0; i < 21 && lista.length < 8; i++) {
        var f = new Date(d.getTime() + i * 864e5);
        if (q.dias.indexOf(f.getDay()) < 0) continue;
        if (i === 0 && ahoraMin() + 60 > ultima) continue;
        var etiqueta = i === 0 ? "Hoy" : i === 1 ? "Mañana" : DIAS[f.getDay()].slice(0, 3) + " " + f.getDate() + " " + MESES[f.getMonth()].slice(0, 3);
        var largo = DIAS[f.getDay()] + " " + f.getDate() + " de " + MESES[f.getMonth()];
        lista.push({ etiqueta: etiqueta, frase: "Día: " + largo + (i < 2 ? " (" + etiqueta.toLowerCase() + ")" : "") + ".", hoy: i === 0 });
      }
      return lista;
    }
    if (q.dinamica === "hora") {
      var dia = estado.respuestas.filter(function (r) { return r && "hoy" in r; })[0];
      var desde = minutos(q.desde), fin = minutos(q.hasta) - q.duracion, res = [];
      if (dia && dia.hoy) desde = Math.max(desde, Math.ceil((ahoraMin() + 60) / q.duracion) * q.duracion);
      for (var m = desde; m <= fin; m += q.duracion) res.push({ etiqueta: hora(m), frase: "Hora: " + hora(m) });
      return res;
    }
    return q.opciones;
  }

  /** La opción de domicilio pide dirección en el último paso. */
  function pideDireccion() {
    return estado.respuestas.some(function (r) { return r && r.direccion; });
  }

  function escapar(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /** "¿Qué necesitas?": solo lleva a otra guía, no cuenta como paso. */
  function esMenu(p) {
    return p.preguntas.length === 1 && !!p.preguntas[0].opciones && p.preguntas[0].opciones.every(function (o) { return o.tipo; });
  }

  function mensaje() {
    var p = datos.pasos[estado.tipo];
    var nombre = estado.nombre.trim().replace(/\s+/g, " ").slice(0, 40);
    var lineas = ["Hola, " + datos.nombre + "." + (nombre ? " Soy " + nombre + "." : ""), estado.mensaje || p.mensaje];
    estado.respuestas.forEach(function (r) {
      if (r) lineas.push(r.frase);
    });
    var dir = estado.direccion.trim().replace(/\s+/g, " ").slice(0, 200);
    if (pideDireccion() && dir) lineas.push("Dirección: " + dir);
    return lineas.join("\n");
  }

  function enlaceCorreo() {
    var p = datos.pasos[estado.tipo];
    var tel = estado.telefono.replace(/[^\d+ ]/g, "").slice(0, 20);
    var cuerpo = mensaje() + (tel ? "\nMi teléfono: " + tel : "");
    return "mailto:" + datos.correo + "?subject=" + encodeURIComponent(datos.nombre + ": " + p.titulo) + "&body=" + encodeURIComponent(cuerpo);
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
      var ops = opciones(q);
      estado.opciones = ops;
      cuerpo =
        '<p class="guia-pregunta" id="guia-pregunta">' + escapar(q.texto) + "</p>" +
        (ops.length ? "" : '<p class="guia-vacio">No quedan horarios para ese día. Elige otro día o escríbenos.</p>') +
        // Con `detalle` (menú de inicio) las opciones van como tarjetas de dos líneas, no como chips.
        '<div class="guia-opciones' + (ops.some(function (o) { return o.detalle; }) ? " guia-menu" : ops.length > 8 ? " guia-chips guia-horas" : ops.length > 4 ? " guia-chips" : "") + '" role="group" aria-labelledby="guia-pregunta">' +
        ops
          .map(function (o, i) {
            var r = estado.respuestas[estado.paso];
            var elegida = r === o || (r && r.frase === o.frase);
            return '<button type="button" class="guia-opcion' + (elegida ? " elegida" : "") + '" data-opcion="' + i + '">' +
              (o.detalle ? "<strong>" + escapar(o.etiqueta) + "</strong><small>" + escapar(o.detalle) + "</small>" : escapar(o.etiqueta)) + "</button>";
          })
          .join("") +
        "</div>";
    } else {
      cuerpo =
        '<label class="guia-nombre">¿Cómo te llamas? <small>(opcional)</small><input type="text" name="nombre" maxlength="40" autocomplete="given-name" value="' + escapar(estado.nombre) + '"></label>' +
        (pideDireccion()
          ? '<label class="guia-nombre">Dirección del domicilio <small>(calle, número, colonia y una referencia)</small><textarea name="direccion" rows="2" maxlength="200" autocomplete="street-address">' + escapar(estado.direccion) + "</textarea></label>"
          : "") +
        '<p class="guia-pregunta">Este es tu mensaje:</p>' +
        '<blockquote class="guia-mensaje"></blockquote>' +
        '<a class="boton guia-enviar" target="_blank" rel="noopener noreferrer" href="#">Enviar por WhatsApp</a>' +
        (datos.correo
          ? '<details class="guia-correo"><summary>Prefiero mandarlo por correo</summary><label class="guia-nombre">Tu teléfono, para confirmarte<input type="tel" name="telefono" maxlength="20" autocomplete="tel" value="' + escapar(estado.telefono) + '"></label><a class="boton-sec guia-enviar-correo" href="#">Enviar por correo a ' + escapar(datos.correo) + "</a></details>"
          : "") +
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
    var correo = dialogo.querySelector(".guia-enviar-correo");
    if (cita) cita.textContent = mensaje();
    if (boton) boton.href = enlace();
    if (correo) correo.href = enlaceCorreo();
  }

  /** `mensaje`: el de un botón con data-guia-mensaje (p. ej. la tarjeta de una cirugía). */
  function abrir(tipo, mensaje) {
    estado = {
      tipo: tipo, mensaje: mensaje || "", paso: 0, respuestas: [], opciones: [],
      nombre: estado ? estado.nombre : "", telefono: estado ? estado.telefono : "", direccion: estado ? estado.direccion : "",
    };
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
      var opcion = estado.opciones[Number(b.getAttribute("data-opcion"))];
      // "¿Qué necesitas?": la opción lleva a la guía de ese servicio.
      if (opcion.tipo && datos.pasos[opcion.tipo]) return abrir(opcion.tipo);
      estado.respuestas[estado.paso] = opcion;
      estado.paso += 1;
      pintar();
      return;
    }
    if (e.target.closest(".guia-enviar, .guia-enviar-correo")) setTimeout(function () { dialogo.close(); }, 300);
  });

  dialogo.addEventListener("input", function (e) {
    if (e.target.name === "nombre" || e.target.name === "telefono" || e.target.name === "direccion") {
      estado[e.target.name] = e.target.value;
      actualizarMensaje();
    }
  });
})();
