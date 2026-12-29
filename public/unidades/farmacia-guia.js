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
 *
 * Cita apartada en línea (19-dic-2026): si el paso trae `reserva` (doctor de la agenda) y la
 * página trae `datos.api`, el último paso pide nombre, teléfono y consentimiento y aparta la hora:
 * - Doctor con «Agenda de citas» en Strapi (29-dic-2026): solo se ofrecen sus horas libres
 *   (`GET /api/citas/disponibilidad`) y la cita se guarda ahí (`POST /api/citas`).
 * - Sin ella: las horas de la página menos las apartadas (`GET /api/cases/cita/ocupados`) y la cita
 *   queda en un caso (`POST /api/cases/cita`), en la zona de la farmacia (`datos.zona`).
 * El WhatsApp queda como alternativa; si el backend no responde, se ofrecen todas las horas.
 *
 * Confirmación (20-dic-2026): el correo es opcional (comprobante) y la pantalla final pide
 * confirmar con «Confirmo mi cita <folio>» por WhatsApp; el conteo lo registra como
 * `confirma-<guía>`.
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
  function dos(n) {
    return (n < 10 ? "0" : "") + n;
  }
  function fechaISO(d) {
    return d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate());
  }
  function ahoraMin() {
    var d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }

  /** Opciones de una pregunta; las dinámicas se calculan al momento con la fecha del teléfono. */
  function opciones(q) {
    if (q.dinamica && estado.cargando) return [];
    if (q.dinamica && estado.libres) return deAgenda(q.dinamica);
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
        lista.push({ etiqueta: etiqueta, frase: "Día: " + largo + (i < 2 ? " (" + etiqueta.toLowerCase() + ")" : "") + ".", hoy: i === 0, fecha: fechaISO(f), largo: largo });
      }
      return lista;
    }
    if (q.dinamica === "hora") {
      var dia = estado.respuestas.filter(function (r) { return r && "hoy" in r; })[0];
      var desde = minutos(q.desde), fin = minutos(q.hasta) - q.duracion, res = [];
      if (dia && dia.hoy) desde = Math.max(desde, Math.ceil((ahoraMin() + 60) / q.duracion) * q.duracion);
      // Horas ya apartadas de ese doctor (y las que se enciman con ellas) no se ofrecen.
      var tomadas = (estado.ocupados || [])
        .filter(function (o) { return dia && o.slice(0, 10) === dia.fecha; })
        .map(function (o) { return minutos(o.slice(11)); });
      for (var m = desde; m <= fin; m += q.duracion) {
        var libre = tomadas.every(function (t) { return Math.abs(t - m) >= q.duracion; });
        // Hueco del doctor (p. ej. mañana y tarde): ninguna cita que se encime con él.
        if (q.pausa && m < minutos(q.pausa.hasta) && m + q.duracion > minutos(q.pausa.desde)) libre = false;
        if (libre) res.push({ etiqueta: hora(m), frase: "Hora: " + hora(m), hhmm: dos(Math.floor(m / 60)) + ":" + dos(m % 60) });
      }
      return res;
    }
    return q.opciones;
  }

  /** Días y horas libres que calculó Strapi con la «Agenda de citas» del doctor (hora del consultorio). */
  function deAgenda(cual) {
    if (cual === "hora") {
      var dia = estado.respuestas.filter(function (r) { return r && r.fecha; })[0];
      var libre = estado.libres.filter(function (l) { return dia && l.fecha === dia.fecha; })[0];
      return (libre ? libre.horas : []).map(function (h) { return { etiqueta: hora(minutos(h)), frase: "Hora: " + hora(minutos(h)), hhmm: h }; });
    }
    var hoy = new Date(), manana = new Date(hoy.getTime() + 864e5);
    return estado.libres.slice(0, 8).map(function (l) {
      var p = l.fecha.split("-").map(Number), f = new Date(p[0], p[1] - 1, p[2], 12);
      var cerca = l.fecha === fechaISO(hoy) ? "Hoy" : l.fecha === fechaISO(manana) ? "Mañana" : "";
      var largo = DIAS[f.getDay()] + " " + f.getDate() + " de " + MESES[f.getMonth()];
      return { etiqueta: cerca || DIAS[f.getDay()].slice(0, 3) + " " + f.getDate() + " " + MESES[f.getMonth()].slice(0, 3), frase: "Día: " + largo + (cerca ? " (" + cerca.toLowerCase() + ")" : "") + ".", hoy: cerca === "Hoy", fecha: l.fecha, largo: largo };
    });
  }

  /** La opción de domicilio pide dirección en el último paso. */
  function pideDireccion() {
    return estado.respuestas.some(function (r) { return r && r.direccion; });
  }

  /** ¿Este paso aparta la cita en línea? Necesita doctor, backend, día y hora elegidos. */
  function reserva() {
    var p = datos.pasos[estado.tipo];
    if (!p.reserva || !datos.api || !datos.zona) return null;
    var dia = estado.respuestas.filter(function (r) { return r && r.fecha; })[0];
    var hr = estado.respuestas.filter(function (r) { return r && r.hhmm; })[0];
    if (!dia || !hr) return null;
    return {
      p: p, dia: dia, hora: hr,
      /** Se la ganaron: esa hora ya no se ofrece. */
      quitar: function () {
        estado.libres.forEach(function (l) { if (l.fecha === dia.fecha) l.horas = l.horas.filter(function (h) { return h !== hr.hhmm; }); });
      },
    };
  }

  function api(ruta) {
    return String(datos.api).replace(/\/$/, "") + "/api" + ruta;
  }

  /** Vuelve a pintar si el paciente sigue en esa guía viendo días u horas. */
  function repintar(tipo) {
    var q = estado && estado.tipo === tipo && datos.pasos[tipo].preguntas[estado.paso];
    if (dialogo.open && q && q.dinamica) pintar();
  }

  /**
   * Horas del doctor: si tiene «Agenda de citas» en Strapi, sus horas libres (y la cita se guarda en
   * esa agenda); si no, las de la página menos las apartadas, como antes (la cita queda en un caso).
   */
  function cargarHoras() {
    var p = datos.pasos[estado.tipo], tipo = estado.tipo, de = estado;
    if (!p.reserva || !datos.api || !datos.zona || !window.fetch) return;
    estado.cargando = true;
    var pedido = fetch(api("/citas/disponibilidad?doctor=" + encodeURIComponent(p.reserva.doctor) + "&dias=22"), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
    // Con el backend lento no se queda en «Buscando horarios»: a los 8 s sigue como sin agenda.
    Promise.race([pedido, new Promise(function (ok) { setTimeout(function () { ok(null); }, 8000); })])
      .then(function (j) {
        if (estado !== de) return;
        estado.cargando = false;
        if (j && j.enLinea && Array.isArray(j.dias)) estado.libres = j.dias;
        else cargarOcupados();
        repintar(tipo);
      });
  }

  /** Sin agenda en Strapi: pide las horas apartadas del doctor. */
  function cargarOcupados() {
    var p = datos.pasos[estado.tipo], tipo = estado.tipo;
    if (!p.reserva || !datos.api || !datos.zona || !window.fetch) return;
    var url = api("/cases/cita") + "/ocupados?doctor=" + encodeURIComponent(p.reserva.doctor) + "&zona=" + encodeURIComponent(datos.zona) + "&desde=" + fechaISO(new Date()) + "&dias=22";
    fetch(url, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !Array.isArray(j.ocupados) || !estado || estado.tipo !== tipo) return;
        estado.ocupados = j.ocupados;
        repintar(tipo);
      })
      .catch(function () { /* sin backend: se ofrecen todas y queda el WhatsApp */ });
  }

  function apartar() {
    var r = reserva();
    var error = dialogo.querySelector(".guia-error");
    var boton = dialogo.querySelector(".guia-apartar");
    function falla(texto) {
      error.textContent = texto;
      error.hidden = false;
      boton.disabled = false;
      boton.textContent = "Apartar mi cita";
    }
    var nombre = estado.nombre.trim().replace(/\s+/g, " ");
    var tel = estado.telefono.replace(/[^\d+ ]/g, "").trim();
    var acepta = dialogo.querySelector("input[name=consentimiento]");
    if (nombre.length < 2) return falla("Escribe tu nombre.");
    if (tel.replace(/\D/g, "").length < 10) return falla("Escribe tu WhatsApp o teléfono a 10 dígitos.");
    var correo = (estado.correo || "").trim().toLowerCase();
    if (correo && !/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/.test(correo)) return falla("Revisa tu correo o déjalo vacío.");
    if (!acepta || !acepta.checked) return falla("Marca la casilla para que podamos contactarte.");
    boton.disabled = true;
    boton.textContent = "Apartando…";
    error.hidden = true;
    var quien = estado.respuestas.filter(function (x) { return x && /^Para /.test(x.etiqueta); })[0];
    var enAgenda = !!estado.libres;
    var cita = {
      doctor: r.p.reserva.doctor, fecha: r.dia.fecha, hora: r.hora.hhmm,
      nombre: nombre, telefono: tel, correo: correo || undefined, consentimiento: true, pagina: location.pathname,
      website: (dialogo.querySelector("input[name=website]") || {}).value || "",
    };
    if (enAgenda) {
      cita.origen = "farmacia";
      cita.paraQuien = quien ? (quien.etiqueta === "Para mí" ? "mi" : "familiar") : undefined;
      // La agenda solo distingue "mi" y "familiar": que sea un niño lo sabe el médico por aquí.
      if (quien && /niño/.test(quien.etiqueta)) cita.motivo = "Para un niño o niña.";
    } else {
      cita.zona = datos.zona;
      cita.duracion = r.p.reserva.duracion;
      cita.paraQuien = quien ? quien.etiqueta : null;
    }
    fetch(api(enAgenda ? "/citas" : "/cases/cita"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cita),
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (j) { return { status: res.status, j: j }; });
      })
      .then(function (x) {
        if (x.status === 201) {
          estado.hecho = { folio: x.j.folio || x.j.caseNumber, cuando: x.j.cuando, doctor: x.j.doctor, tel: tel, correo: correo };
          document.dispatchEvent(new CustomEvent("lymbika:cita-apartada", { detail: estado.tipo }));
          return pintar();
        }
        if (x.status === 409) {
          // Se la ganaron: de vuelta a las horas, sin esa.
          if (estado.libres) r.quitar();
          else estado.ocupados = (estado.ocupados || []).concat(r.dia.fecha + "T" + r.hora.hhmm);
          estado.paso = datos.pasos[estado.tipo].preguntas.findIndex(function (q) { return q.dinamica === "hora"; });
          estado.respuestas[estado.paso] = null;
          estado.aviso = "Esa hora se acaba de ocupar. Elige otra.";
          if (!estado.libres) cargarOcupados();
          return pintar();
        }
        falla((x.j && x.j.error && x.j.error.message) || "No pudimos apartar tu cita. Mándala por WhatsApp y te la confirmamos.");
      })
      .catch(function () {
        falla("No pudimos conectarnos. Mándala por WhatsApp y te la confirmamos.");
      });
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

  /**
   * Pantalla final (20-dic-2026, Dr. Parra): la cita queda apartada pero sin confirmar. El
   * botón principal abre WhatsApp con «Confirmo mi cita <folio>»: así el paciente escribe
   * primero (gratis, sin plantillas de Meta) y el número queda comprobado. El equipo, al
   * recibirlo, se lo dice al asistente y la cita queda confirmada.
   */
  function pintarListo() {
    var h = estado.hecho;
    var confirma = "Confirmo mi cita " + h.folio + ": " + h.cuando + " con " + h.doctor + ".";
    dialogo.innerHTML =
      '<div class="guia-caja guia-listo">' +
      '<div class="guia-cabeza"><p class="guia-avance">Cita apartada</p><button type="button" class="guia-cerrar" aria-label="Cerrar">×</button></div>' +
      '<div class="guia-listo-icono" aria-hidden="true">✓</div>' +
      '<h2 id="guia-titulo">¡Tu cita quedó apartada!</h2>' +
      '<p class="guia-resumen"><strong>' + escapar(h.cuando).replace(/ (a|p)\. m\./, "&nbsp;$1.&nbsp;m.") + "</strong><span>" + escapar(h.doctor) + " · " + escapar(datos.nombre) + "</span></p>" +
      '<p class="guia-falta"><b>Falta un paso:</b> confírmala por WhatsApp. Toca el botón y manda el mensaje que ya va escrito.</p>' +
      '<a class="boton guia-confirmar" target="_blank" rel="noopener noreferrer" href="https://wa.me/' + escapar(datos.whatsapp) + "?text=" + encodeURIComponent(confirma) + '">Confirmar por WhatsApp</a>' +
      "<p>Si no puedes venir, avísanos por el mismo chat para dar el lugar a alguien más.</p>" +
      (h.correo ? '<p class="guia-folio">Te mandamos el comprobante a ' + escapar(h.correo) + "</p>" : "") +
      '<p class="guia-folio">Folio ' + escapar(h.folio) + "</p>" +
      '<button type="button" class="guia-enviar-link guia-listo-ok">Cerrar</button>' +
      "</div>";
    var ok = dialogo.querySelector(".guia-confirmar");
    if (ok) ok.focus();
  }

  function pintar() {
    if (estado.hecho) return pintarListo();
    var p = datos.pasos[estado.tipo];
    var total = p.preguntas.length + 1;
    var actual = estado.paso + 1;
    var cuerpo;
    if (estado.paso < p.preguntas.length) {
      var q = p.preguntas[estado.paso];
      var ops = opciones(q);
      estado.opciones = ops;
      cuerpo =
        (estado.aviso ? '<p class="guia-aviso" role="alert">' + escapar(estado.aviso) + "</p>" : "") +
        '<p class="guia-pregunta" id="guia-pregunta">' + escapar(q.texto) + "</p>" +
        (ops.length ? "" : '<p class="guia-vacio" role="status">' + (estado.cargando ? "Buscando horarios libres…" : q.dinamica === "dia" ? "No hay horarios libres en los próximos días. Llámanos o escríbenos y buscamos uno." : "No quedan horarios para ese día. Elige otro día o escríbenos.") + "</p>") +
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
    } else if (reserva()) {
      var rv = reserva();
      cuerpo =
        '<p class="guia-resumen"><strong>' + escapar(rv.dia.largo.charAt(0).toUpperCase() + rv.dia.largo.slice(1)) + " · <span class=\"guia-hora\">" + escapar(rv.hora.etiqueta) + "</span></strong><span>" + escapar(rv.p.reserva.nombre) + "</span></p>" +
        '<label class="guia-nombre">Tu nombre<input type="text" name="nombre" maxlength="80" autocomplete="name" required value="' + escapar(estado.nombre) + '"></label>' +
        '<label class="guia-nombre">Tu WhatsApp o teléfono<input type="tel" name="telefono" maxlength="20" inputmode="tel" autocomplete="tel" required placeholder="10 dígitos" value="' + escapar(estado.telefono) + '"></label>' +
        '<label class="guia-nombre">Tu correo <small>(opcional, para mandarte el comprobante)</small><input type="email" name="correo" maxlength="120" inputmode="email" autocomplete="email" value="' + escapar(estado.correo || "") + '"></label>' +
        '<input class="guia-trampa" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">' +
        '<label class="guia-acepto"><input type="checkbox" name="consentimiento"><span>Acepto que me contacten para confirmar mi cita (<a href="/privacidad" target="_blank" rel="noopener">aviso de privacidad</a>).</span></label>' +
        '<p class="guia-error" role="alert" hidden></p>' +
        '<button type="button" class="boton guia-apartar">Apartar mi cita</button>' +
        '<a class="guia-enviar guia-enviar-link" target="_blank" rel="noopener noreferrer" href="#">Prefiero mandarla por WhatsApp</a>' +
        '<a class="guia-llamar" href="tel:+' + escapar(datos.whatsapp) + '">Prefiero llamar al ' + escapar(datos.telefono) + "</a>";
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
    var foco = dialogo.querySelector(".guia-opcion.elegida, .guia-opcion, input[name=nombre], .guia-enviar");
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
      nombre: estado ? estado.nombre : "", telefono: estado ? estado.telefono : "", correo: estado ? estado.correo : "", direccion: estado ? estado.direccion : "",
      ocupados: null, libres: null, cargando: false, aviso: "", hecho: null,
    };
    cargarHoras();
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
    if (e.target === dialogo || e.target.closest(".guia-cerrar, .guia-listo-ok")) return dialogo.close();
    if (e.target.closest(".guia-apartar")) return apartar();
    if (e.target.closest(".guia-confirmar")) document.dispatchEvent(new CustomEvent("lymbika:cita-confirma", { detail: estado.tipo }));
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
      estado.aviso = "";
      estado.paso += 1;
      pintar();
      return;
    }
    if (e.target.closest(".guia-enviar, .guia-enviar-correo")) setTimeout(function () { dialogo.close(); }, 300);
  });

  dialogo.addEventListener("input", function (e) {
    if (e.target.name === "nombre" || e.target.name === "telefono" || e.target.name === "correo" || e.target.name === "direccion") {
      estado[e.target.name] = e.target.value;
      actualizarMensaje();
    }
  });
})();
