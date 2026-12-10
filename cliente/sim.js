/* PingTaxi demo - la parte que falta cuando la pagina va sola: el taxi se asigna y el viaje avanza. */
(function () {
  if (!window.TL || window.TL_FORCE !== 'cliente') return;
  var phase = null, t0 = 0;
  function hold(k, ms) { var n = Date.now(); if (phase !== k) { phase = k; t0 = n; return false; } return n - t0 >= ms; }
  setInterval(function () {
    var st = window.TL.S(), r = st.ride, now = Date.now();
    var yo = window.TL.myDriver();
    if (yo.state !== 'offline') yo.state = 'offline'; // el pasajero no conduce: su taxi es otro
    if (!r || r.status === 'finalizado') { phase = null; return; }
    if (r.status === 'buscando') {
      if (hold('busca', 5000)) {
        var libres = window.TL.freeDrivers().filter(function (d) { return d.id !== 'd1' && d.active; });
        var d = libres[0];
        if (d) { d.state = 'ocupado'; r.driverId = d.id; r.status = 'asignado'; r.acceptedAt = now; window.TL.save(); phase = null; }
      }
      return;
    }
    if (r.status === 'asignado' && r.arrivedPickup && hold('parada', 4000)) { r.status = 'en_parada'; window.TL.save(); phase = null; return; }
    if (r.status === 'en_parada' && hold('curso', 4000)) { r.status = 'en_curso'; window.TL.save(); phase = null; return; }
  }, 1200);
})();
