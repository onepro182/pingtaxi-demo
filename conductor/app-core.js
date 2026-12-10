/* PingTaxi demo — núcleo: estado, tarifa, mapa, simulación, utilidades. */
(function () {
  var D = window.TL_DATA;
  var KEY = 'pingtaxi.demo.conductor.v1';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function money(n) { return (Math.round(n * 100) / 100).toFixed(2).replace('.', ',') + ' €'; }
  function km1(n) { return (Math.round(n * 10) / 10).toFixed(1).replace('.', ',') + ' km'; }
  function min1(n) { return Math.max(1, Math.round(n)) + ' min'; }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function hhmm(ts) { var d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function nowTs() { return Date.now(); }
  function uid(p) { return (p || 'ID') + '-' + String(Date.now()).slice(-6) + String(Math.floor(Math.random() * 90) + 10); }

  function hav(a, b) {
    var R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLng = (b.lng - a.lng) * Math.PI / 180;
    var la1 = a.lat * Math.PI / 180, la2 = b.lat * Math.PI / 180;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function roadKm(a, b) { return hav(a, b) * D.tariff.roadFactor; }
  function place(id) { for (var i = 0; i < D.places.length; i++) if (D.places[i].id === id) return D.places[i]; return D.places[0]; }
  function coords(p) { return { lat: p.lat, lng: p.lng }; }

  /* ---- tarifa oficial ---- */
  function band(now) {
    var d = now.getDay(), h = now.getHours(), B = D.tariff.bands;
    if (d >= 1 && d <= 5) { if (h >= 6 && h < 22) return B.t1; if (d === 5 && h >= 22) return B.t3; return B.t2; }
    if (h >= 6 && h < 22) return B.t2;
    if (h >= 22 || h < 6) return B.t3;
    return B.t2;
  }
  function computeFare(km, mins, pickup, dest, now) {
    var T = D.tariff, b = band(now || new Date());
    var flag = km < T.flagMaxKm ? b.flag : 0;
    var kmCost = km * b.km;
    var supp = [];
    if (dest && dest.airport) supp.push(['Destino aeropuerto', T.supplements.airport]);
    var h = (now || new Date()).getHours();
    if (h < 6) supp.push(['Recargo nocturno 00–06 h', T.supplements.night]);
    var total = flag + kmCost;
    supp.forEach(function (s) { total += s[1]; });
    var appliedMin = false;
    if (total < b.min) { total = b.min; appliedMin = true; }
    return { band: b, flag: flag, kmCost: kmCost, supp: supp, total: total, appliedMin: appliedMin, mins: mins, km: km };
  }

  /* ---- estado ---- */
  function freshDrivers() {
    return D.drivers.map(function (d) {
      var o = JSON.parse(JSON.stringify(d));
      o.state = o.active ? 'libre' : 'offline';
      o.verified = !!(o.card && o.vehicle && o.itv && o.insurance && o.licence);
      return o;
    });
  }
  function fresh() {
    return {
      role: 'cliente',
      me: { verified: false, phone: '', name: 'Pasajero demo' },
      drivers: freshDrivers(),
      myDriver: 'd1',
      ride: null,
      log: [],
      refusals: [],
      alerts: [],
      costs: JSON.parse(JSON.stringify(D.costs)),
      ui: { pickup: 'centro', dest: 'estacion', pay: 'efectivo', tab: 'flota', adminTab: 'flota', step: 0 },
      boot: nowTs()
    };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return fresh();
      var s = JSON.parse(raw);
      if (!s || !s.drivers || !s.ui) return fresh();
      return s;
    } catch (e) { return fresh(); }
  }
  var S = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function reset() { S = fresh(); save(); }

  function myDriver() {
    for (var i = 0; i < S.drivers.length; i++) if (S.drivers[i].id === S.myDriver) return S.drivers[i];
    return S.drivers[0];
  }
  function driverById(id) {
    for (var i = 0; i < S.drivers.length; i++) if (S.drivers[i].id === id) return S.drivers[i];
    return null;
  }
  function freeDrivers() {
    return S.drivers.filter(function (d) { return d.state === 'libre' && d.id !== S.myDriver; });
  }
  function nearestFree(from) {
    var list = freeDrivers(), best = null, bd = 1e9;
    list.forEach(function (d) {
      var dist = hav(from, d);
      if (dist < bd) { bd = dist; best = d; }
    });
    return best;
  }

  /* ---- viaje ---- */
  function newRide() {
    var pk = place(S.ui.pickup), ds = place(S.ui.dest);
    var km = roadKm(pk, ds);
    var mins = Math.max(4, Math.round(km * 2.6 + 2));
    var fare = computeFare(km, mins, pk, ds, new Date());
    return {
      id: uid('V'), createdAt: nowTs(), pickup: { id: pk.id, name: pk.name, lat: pk.lat, lng: pk.lng, airport: !!pk.airport },
      dest: { id: ds.id, name: ds.name, lat: ds.lat, lng: ds.lng, airport: !!ds.airport },
      km: km, mins: mins, fare: fare, status: 'buscando', driverId: null, pay: S.ui.pay,
      passenger: { name: S.me.name, verified: S.me.verified }, acceptedAt: null, arrivedPickup: false, finishedAt: null
    };
  }
  function assign(ride) {
    var me = myDriver();
    var d = null;
    if (me.state === 'libre' && me.verified && me.active) d = me;
    if (!d) d = nearestFree(ride.pickup);
    if (!d) return false;
    d.state = 'ocupado';
    ride.driverId = d.id;
    ride.status = 'asignado';
    ride.acceptedAt = nowTs();
    return true;
  }
  function completeRide() {
    var r = S.ride;
    if (!r || r.status === 'finalizado') return;
    r.status = 'finalizado';
    r.finishedAt = nowTs();
    var d = driverById(r.driverId);
    if (d) { d.state = d.active ? 'libre' : 'offline'; d.trips = (d.trips || 0) + 1; }
    S.log.unshift({
      id: r.id, ts: r.finishedAt, from: r.pickup.name, to: r.dest.name, km: r.km, mins: r.mins,
      total: r.fare.total, driverId: r.driverId, driver: d ? d.name : '—', plate: d ? d.plate : '—', pay: r.pay,
      passengerVerified: r.passenger.verified
    });
  }
  function cancelRide() {
    var r = S.ride;
    if (!r) return;
    var d = driverById(r.driverId);
    if (d) d.state = d.active ? 'libre' : 'offline';
    S.ride = null;
  }
  function refuseRide(reason) {
    var r = S.ride;
    if (!r) return;
    var d = driverById(r.driverId) || myDriver();
    S.refusals.unshift({ id: uid('R'), ts: nowTs(), driverId: d.id, driver: d.name, reason: reason, km: r.km, total: r.fare.total, from: r.pickup.name, to: r.dest.name });
    d.state = d.active ? 'libre' : 'offline';
    r.driverId = null; r.status = 'buscando';
    var next = nearestFree(r.pickup);
    if (next) { next.state = 'ocupado'; r.driverId = next.id; r.status = 'asignado'; r.acceptedAt = nowTs(); }
  }

  /* ---- simulación ---- */
  var tick = null;
  function startTick(render) {
    if (tick) clearInterval(tick);
    tick = setInterval(function () { step(); if (render) render(); }, 1400);
  }
  function step() {
    var r = S.ride;
    S.drivers.forEach(function (d) {
      if (d.state === 'offline') return;
      var tgt = null;
      if (r && r.driverId === d.id && (r.status === 'asignado')) tgt = r.pickup;
      if (r && r.driverId === d.id && (r.status === 'en_curso')) tgt = r.dest;
      if (tgt) {
        var dist = hav(d, tgt);
        if (dist > 0.08) {
          var f = Math.min(0.45, 0.09 + dist * 0.06);
          d.lat += (tgt.lat - d.lat) * f;
          d.lng += (tgt.lng - d.lng) * f;
        } else {
          if (r.status === 'asignado') r.arrivedPickup = true;
          if (r.status === 'en_curso') { r.arrivedDest = true; completeRide(); }
        }
      } else if (d.state === 'libre') {
        d.lat += (Math.random() - 0.5) * 0.0009;
        d.lng += (Math.random() - 0.5) * 0.0009;
      }
    });
  }

  /* ---- mapa ---- */
  var maps = {};
  function icon(kind, label, color) {
    return L.divIcon({
      className: 'tl-pin',
      html: '<div style="width:26px;height:26px;border-radius:50%;background:' + color + ';border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);display:grid;place-items:center;color:#fff;font:700 11px/1 -apple-system,sans-serif">' + (label || '') + '</div>',
      iconSize: [26, 26], iconAnchor: [13, 13]
    });
  }
  function buildMap(elId, center, zoom) {
    var el = document.getElementById(elId);
    if (!el || !window.L) return null;
    if (maps[elId]) { try { maps[elId].remove(); } catch (e) {} delete maps[elId]; }
    var m = L.map(el, { zoomControl: false, attributionControl: true, dragging: true }).setView([center.lat, center.lng], zoom || D.city.zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
    maps[elId] = m;
    setTimeout(function () { try { m.invalidateSize(); } catch (e) {} }, 120);
    return m;
  }
  function drawFleet(m, opts) {
    if (!m) return;
    opts = opts || {};
    S.drivers.forEach(function (d) {
      if (d.state === 'offline') return;
      var c = d.state === 'ocupado' ? '#C0392B' : (d.id === S.myDriver ? '#0F6E5C' : '#1E8E5A');
      L.marker([d.lat, d.lng], { icon: icon('taxi', opts.letters ? d.name.charAt(0) : '', c) }).addTo(m).bindTooltip(d.name + ' · ' + d.plate);
    });
  }
  function drawRoute(m, a, b) {
    if (!m) return;
    L.marker([a.lat, a.lng], { icon: icon('pickup', 'A', '#0F6E5C') }).addTo(m);
    L.marker([b.lat, b.lng], { icon: icon('dest', 'B', '#11161A') }).addTo(m);
    L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { color: '#0F6E5C', weight: 4, opacity: .75, dashArray: '7 7' }).addTo(m);
  }

  /* ---- utilidades UI ---- */
  function download(name, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 600);
    } catch (e) {}
  }
  function csv(rows) {
    return rows.map(function (r) {
      return r.map(function (c) {
        var s = String(c == null ? '' : c);
        return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(';');
    }).join('\r\n');
  }
  function openSheet(html) {
    var s = document.getElementById('sheet');
    document.getElementById('sheetBox').innerHTML = html;
    s.hidden = false;
  }
  function closeSheet() { document.getElementById('sheet').hidden = true; }

  window.TL = {
    D: D, S: function () { return S; }, setS: function (n) { S = n; }, save: save, reset: reset,
    money: money, km1: km1, min1: min1, hhmm: hhmm, uid: uid, hav: hav, roadKm: roadKm,
    place: place, coords: coords, band: band, computeFare: computeFare,
    myDriver: myDriver, driverById: driverById, nearestFree: nearestFree, freeDrivers: freeDrivers,
    newRide: newRide, assign: assign, completeRide: completeRide, cancelRide: cancelRide, refuseRide: refuseRide,
    startTick: startTick, step: step, buildMap: buildMap, drawFleet: drawFleet, drawRoute: drawRoute, icon: icon,
    download: download, csv: csv, openSheet: openSheet, closeSheet: closeSheet, $: $, $$: $$
  };
})();
