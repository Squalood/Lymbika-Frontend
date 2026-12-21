/**
 * Especialistas de la red en Lymbika Centro de Atención (21-dic-2026): busca por especialidad o
 * necesidad («rodilla», «embarazo»…) y filtra por especialidad. Sin JavaScript se ven todos.
 */
(function () {
  var caja = document.querySelector(".red-buscar");
  var q = document.getElementById("red-q");
  if (!caja || !q) return;
  var tarjetas = [].slice.call(document.querySelectorAll(".esp-card"));
  var chips = [].slice.call(document.querySelectorAll("[data-filtro]"));
  var vacio = document.querySelector(".red-vacio");
  var filtro = "";
  var grid = document.querySelector(".esp-grid");
  var ver = document.querySelector(".esp-ver");
  caja.hidden = false;
  // En celular la lista va corta (4) con «Ver los N especialistas»; buscar o filtrar la abre.
  if (ver && grid) {
    grid.classList.add("corto");
    ver.hidden = false;
    ver.addEventListener("click", function () {
      grid.classList.remove("corto");
      ver.hidden = true;
    });
  }
  function abrir() {
    if (grid) grid.classList.remove("corto");
    if (ver) ver.hidden = true;
  }

  function normal(t) {
    return (t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  }

  function aplicar() {
    if (filtro || q.value) abrir();
    var palabras = normal(q.value).split(/\s+/).filter(Boolean);
    var visibles = 0;
    tarjetas.forEach(function (c) {
      var texto = c.getAttribute("data-buscar") || "";
      var ok = (!filtro || c.getAttribute("data-esp") === filtro) && palabras.every(function (p) { return texto.indexOf(p) >= 0; });
      c.hidden = !ok;
      if (ok) visibles++;
    });
    if (vacio) vacio.hidden = visibles > 0;
  }

  q.addEventListener("input", function () {
    // Al escribir se busca en todas las especialidades.
    if (filtro && q.value) {
      filtro = "";
      chips.forEach(function (x) { x.setAttribute("aria-pressed", x.getAttribute("data-filtro") === "" ? "true" : "false"); });
    }
    aplicar();
  });
  chips.forEach(function (b) {
    b.addEventListener("click", function () {
      filtro = b.getAttribute("data-filtro") || "";
      q.value = "";
      chips.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      aplicar();
    });
  });
})();
