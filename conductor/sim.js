/* PingTaxi demo - la parte que falta cuando la pagina va sola: llegan solicitudes de viaje. */
(function () {
  if (!window.TL || window.TL_FORCE !== 'conductor') return;
  var phase = null, t0 = 0, tries = 0;
  function hold(k, ms) { var n = Date.now(); if (phase !== k) { phase = k; t0 = n; return false; } return n - t0 >= ms; }
  setInterval(function () {
    var st = window.TL.S(), me = window.TL.myDriver();
    if (!me.active) { me.active = true; me.card = true; me.vehicle = true; me.itv = true; me.insurance = true; window.TL.save(); }
    if (me.state === 'offline') {
      // la demo arranca en servicio, como si el conductor acabara de conectar
      if (tries < 8) { tries++; var sw = document.querySelector('[data-act="online"]'); if (sw) sw.click(); }
      phase = null; return;
    }
    var r = st.ride, busy = r && r.driverId === me.id && r.status !== 'finalizado';
    if (busy || me.state !== 'libre') { phase = null; return; }
    if (hold('req', 6000)) {
      var P = window.TL.D.places;
      var a = P[Math.floor(Math.random() * P.length)];
      var b = P[(P.indexOf(a) + 3) % P.length];
      st.ui.pickup = a.id; st.ui.dest = b.id;
      var nr = window.TL.newRide();
      if (window.TL.assign(nr)) { st.ride = nr; window.TL.save(); }
      phase = null;
    }
  }, 1200);
})();
