/* PingTaxi demo — vistas e interacción. */
(function () {
  var TL = window.TL, D = TL.D;
  var markerStores = {};
  var lastKey = null;

  function S() { return TL.S(); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  /* ---------------- mapa de flota ---------------- */
  function mapFleet(elId, center, zoom, letters) {
    var m = TL.buildMap(elId, center, zoom);
    if (!m) return null;
    var store = {};
    S().drivers.forEach(function (d) {
      if (d.state === 'offline') return;
      var c = d.state === 'ocupado' ? '#C0392B' : (d.id === S().myDriver ? '#0F6E5C' : '#1E8E5A');
      store[d.id] = L.marker([d.lat, d.lng], { icon: TL.icon('', letters ? d.name.charAt(0) : '', c) }).addTo(m).bindTooltip(d.name + ' · ' + d.plate);
    });
    markerStores[elId] = { map: m, store: store };
    return m;
  }
  function moveMarkers() {
    Object.keys(markerStores).forEach(function (k) {
      var e = markerStores[k];
      if (!e || !e.map) return;
      S().drivers.forEach(function (d) { if (e.store[d.id]) e.store[d.id].setLatLng([d.lat, d.lng]); });
    });
  }

  /* ---------------- cliente ---------------- */
  function viewCliente() {
    var st = S(), r = st.ride;
    if (r && r.status === 'finalizado') return viewReceipt(r);
    if (r) return viewTrack(r);
    return viewOrder();
  }

  function viewOrder() {
    var st = S(), pk = TL.place(st.ui.pickup), ds = TL.place(st.ui.dest);
    var km = TL.roadKm(pk, ds), mins = Math.max(4, Math.round(km * 2.6 + 2));
    var f = TL.computeFare(km, mins, pk, ds, new Date());
    var online = st.drivers.filter(function (d) { return d.state !== 'offline'; }).length;
    var h = [];
    h.push('<div class="tl-card">');
    h.push('<div class="tl-row"><h2>Pedir un taxi</h2><span class="tl-pill accent">' + online + ' en servicio</span></div>');
    h.push('<p class="tl-sub">Elige recogida y destino. El precio se calcula con el taxímetro oficial antes de pedir: no se negocia.</p>');
    if (!st.me.verified) {
      h.push('<div class="tl-hr"></div>');
      h.push('<h3>Verifica tu cuenta</h3>');
      h.push('<p class="tl-sub" style="margin-bottom:8px">El conductor solo recibe viajes de pasajeros verificados. Es una de las protecciones del producto.</p>');
      h.push('<div class="tl-field"><input id="inPhone" inputmode="tel" placeholder="Teléfono móvil" value="' + esc(st.me.phone) + '"></div>');
      h.push('<button class="tl-btn soft" data-act="verify" type="button">Verificar con SMS · código demo 1234</button>');
    } else {
      h.push('<p style="margin:8px 0 0"><span class="tl-pill ok">✓ Cuenta verificada</span> <span class="tl-mini">' + esc(st.me.phone || 'teléfono demo') + '</span></p>');
    }
    h.push('</div>');

    h.push('<div class="tl-card" style="padding:10px">');
    h.push('<div class="tl-map" id="mapa-cli"><span class="tl-mapbadge">Flota en vivo · datos simulados</span></div>');
    h.push('</div>');

    h.push('<div class="tl-card">');
    h.push('<div class="tl-field withdot"><label class="tl-lbl" for="selPick">Recogida</label><span class="tl-dot" style="background:#0F6E5C"></span>');
    h.push('<select id="selPick" data-act="pick">');
    D.places.forEach(function (p) { h.push('<option value="' + p.id + '"' + (p.id === st.ui.pickup ? ' selected' : '') + '>' + esc(p.name) + '</option>'); });
    h.push('</select></div>');
    h.push('<div class="tl-field withdot"><label class="tl-lbl" for="selDest">Destino</label><span class="tl-dot" style="background:#11161A"></span>');
    h.push('<select id="selDest" data-act="dest">');
    D.places.forEach(function (p) { h.push('<option value="' + p.id + '"' + (p.id === st.ui.dest ? ' selected' : '') + '>' + esc(p.name) + '</option>'); });
    h.push('</select></div>');

    h.push('<div class="tl-fare">');
    h.push('<div class="tl-row"><div><div class="tl-mini">Precio estimado</div><div class="tl-total">' + TL.money(f.total) + '</div></div><div style="text-align:right"><div class="tl-mini">' + TL.km1(km) + ' · ' + TL.min1(mins) + '</div><span class="tl-pill neutral">' + esc(f.band.name.split('·')[0].trim()) + '</span></div></div>');
    h.push('<div class="tl-hr"></div>');
    h.push('<div class="tl-break"><span>Bajada de bandera' + (f.flag ? '' : ' (no aplica ≥12 km)') + '</span><b>' + TL.money(f.flag) + '</b></div>');
    h.push('<div class="tl-break"><span>Kilómetros · ' + TL.km1(km) + ' × ' + TL.money(f.band.km) + '</span><b>' + TL.money(f.kmCost) + '</b></div>');
    f.supp.forEach(function (s) { h.push('<div class="tl-break"><span>' + esc(s[0]) + '</span><b>' + TL.money(s[1]) + '</b></div>'); });
    if (f.appliedMin) h.push('<div class="tl-break"><span>Carrera mínima aplicada</span><b>' + TL.money(f.band.min) + '</b></div>');
    h.push('<p class="tl-note">' + esc(D.tariff.sourceLabel) + '. El taxímetro cobra por distancia y, con el coche parado, por tiempo; aquí se calcula por distancia.</p>');
    h.push('</div>');

    h.push('<div class="tl-hr"></div>');
    h.push('<label class="tl-lbl">Pago</label><div class="tl-btns">');
    h.push('<button class="tl-btn ' + (st.ui.pay === 'efectivo' ? '' : 'ghost') + ' sm" data-act="pay" data-v="efectivo" type="button" style="flex:1">Efectivo</button>');
    h.push('<button class="tl-btn ' + (st.ui.pay === 'tarjeta' ? '' : 'ghost') + ' sm" data-act="pay" data-v="tarjeta" type="button" style="flex:1">Tarjeta</button>');
    h.push('</div>');
    h.push('<div style="height:10px"></div>');
    h.push('<button class="tl-btn" data-act="request" type="button"' + (st.me.verified ? '' : ' disabled') + '>Pedir taxi</button>');
    if (!st.me.verified) h.push('<p class="tl-note">Verifica tu cuenta para poder pedir.</p>');
    h.push('</div>');
    return h.join('');
  }

  function viewTrack(r) {
    var st = S(), d = TL.driverById(r.driverId);
    var steps = ['Solicitado', 'Asignado', 'En camino', 'En curso', 'Fin'];
    var idx = { buscando: 0, asignado: 1, en_parada: 2, en_curso: 3, finalizado: 4 }[r.status];
    if (r.status === 'asignado' && r.accepted) idx = 2;
    var h = [];
    h.push('<div class="tl-card" style="padding:10px"><div class="tl-map" id="mapa-cli"><span class="tl-mapbadge">Ruta estimada · seguimiento simulado</span></div></div>');
    h.push('<div class="tl-card">');
    if (r.status === 'buscando') {
      h.push('<h2>Buscando conductor…</h2><p class="tl-sub">Avisando a los taxis más cercanos. Si uno rechaza, el viaje pasa al siguiente y el rechazo queda registrado.</p>');
      h.push('<div class="tl-hr"></div><button class="tl-btn ghost" data-act="cancel" type="button">Cancelar</button>');
    } else {
      var title = !r.accepted ? 'Avisando al conductor…' : (r.status === 'en_curso' ? 'En camino al destino' : (r.arrivedPickup ? 'Tu taxi ha llegado' : 'Tu taxi viene'));
      h.push('<div class="tl-row"><h2>' + title + '</h2><span class="tl-pill accent" id="etaText">' + etaText(r) + '</span></div>');
      h.push('<div class="tl-steps">' + steps.map(function (_, i) { return '<span class="' + (i <= idx ? 'on' : '') + '"></span>'; }).join('') + '</div>');
      h.push('<div class="tl-steplbl"><span>' + steps[Math.min(idx, 4)] + '</span><span>' + TL.money(r.fare.total) + ' · ' + r.pay + '</span></div>');
      h.push('<div class="tl-hr"></div>');
      h.push('<div class="tl-driver"><div class="tl-avatar">' + (d ? esc(d.name.charAt(0)) : '?') + '</div><div class="tl-meta"><strong>' + (d ? esc(d.name) : '—') + '</strong><small>★ ' + (d ? d.rating : '—') + ' · ' + (d ? d.trips : 0) + ' viajes · licencia ' + (d ? esc(d.licence) : '—') + '</small></div><span class="tl-plate">' + (d ? esc(d.plate) : '—') + '</span></div>');
      h.push('<div class="tl-hr"></div>');
      h.push('<div class="tl-break"><span>Recogida</span><b>' + esc(r.pickup.name) + '</b></div>');
      h.push('<div class="tl-break"><span>Destino</span><b>' + esc(r.dest.name) + '</b></div>');
      h.push('<div class="tl-break"><span>Pasajero</span><b>' + (r.passenger.verified ? 'Verificado ✓' : 'Sin verificar') + '</b></div>');
      h.push('<div style="height:10px"></div>');
      if (r.status === 'en_curso') h.push('<button class="tl-btn" data-act="finish" type="button">Finalizar viaje</button>');
      else h.push('<button class="tl-btn ghost" data-act="cancel" type="button">Cancelar viaje</button>');
      h.push('<p class="tl-note">La posición del coche se mueve en el mapa con datos simulados.</p>');
    }
    h.push('</div>');
    return h.join('');
  }

  function etaText(r) {
    var d = TL.driverById(r.driverId);
    if (!d) return '—';
    var tgt = r.status === 'en_curso' ? r.dest : r.pickup;
    var dist = TL.hav(d, tgt);
    var mins = Math.max(1, Math.round(dist / 25 * 60));
    return r.status === 'en_curso' ? TL.min1(mins) + ' al destino' : TL.min1(mins);
  }

  function receiptLines(r) {
    var d = TL.driverById(r.driverId), f = r.fare;
    var L = [];
    L.push('PINGTAXI · RECIBO DE VIAJE');
    L.push('Viaje ' + r.id);
    L.push('Fecha ' + new Date(r.finishedAt || Date.now()).toLocaleString('es-ES'));
    L.push('');
    L.push('Origen   ' + r.pickup.name);
    L.push('Destino  ' + r.dest.name);
    L.push('Distancia ' + TL.km1(r.km) + '   Duración ' + TL.min1(r.mins));
    L.push('--------------------------------');
    L.push('Bajada de bandera        ' + TL.money(f.flag));
    L.push('Kilómetros               ' + TL.money(f.kmCost));
    f.supp.forEach(function (s) { L.push(s[0] + '   ' + TL.money(s[1])); });
    if (f.appliedMin) L.push('Carrera mínima           ' + TL.money(f.band.min));
    L.push('TOTAL                    ' + TL.money(f.total));
    L.push('Pago                     ' + (r.pay === 'tarjeta' ? 'Tarjeta' : 'Efectivo'));
    L.push('--------------------------------');
    L.push('Conductor ' + (d ? d.name : '—') + '   Matrícula ' + (d ? d.plate : '—'));
    L.push('Licencia municipal ' + (d ? d.licence : '—'));
    L.push('Pasajero verificado: ' + (r.passenger.verified ? 'sí' : 'no'));
    L.push('');
    L.push(D.tariff.sourceLabel);
    return L.join('\n');
  }

  function viewReceipt(r) {
    var h = [];
    h.push('<div class="tl-card"><h2>Viaje completado</h2><p class="tl-sub">Recibo digital con el desglose de la tarifa oficial.</p><div class="tl-hr"></div>');
    h.push('<div class="tl-receipt">' + esc(receiptLines(r)) + '</div>');
    h.push('<div style="height:10px"></div>');
    h.push('<div class="tl-btns"><button class="tl-btn ghost sm" data-act="receipt" type="button" style="flex:1">Descargar recibo</button><button class="tl-btn sm" data-act="again" type="button" style="flex:1">Nuevo viaje</button></div>');
    h.push('</div>');
    return h.join('');
  }

  /* ---------------- conductor ---------------- */
  function viewConductor() {
    var st = S(), d = TL.myDriver(), r = st.ride;
    var mine = r && r.driverId === d.id && r.status !== 'finalizado';
    var today = st.log.filter(function (x) { return x.driverId === d.id; });
    var km = today.reduce(function (a, x) { return a + x.km; }, 0);
    var gross = today.reduce(function (a, x) { return a + x.total; }, 0);
    var commission = gross * st.costs.commission;
    var fuel = km * (st.costs.consumption / 100) * st.costs.fuelPrice;
    var net = gross - commission - fuel;
    var h = [];

    h.push('<div class="tl-toggle"><div style="flex:1"><strong>' + (d.state === 'offline' ? 'Desconectado' : 'En servicio') + '</strong><div class="tl-mini">' + (d.active ? 'Cuenta activada por la central' : 'Cuenta pendiente de activación') + '</div></div><button class="tl-switch" role="switch" aria-checked="' + (d.state !== 'offline') + '" data-act="online" type="button" aria-label="En servicio"></button></div>');

    if (!d.active) {
      h.push('<div class="tl-card"><h2>Falta la verificación</h2><p class="tl-sub">La central revisa licencia municipal, carné profesional, autorización del vehículo, ITV y seguro antes de activar la cuenta. Sin eso no se puede circular en la app.</p><button class="tl-btn ghost sm" data-act="go-central" type="button">Abrir la central</button></div>');
    }

    if (mine && !r.accepted) {
      h.push('<div class="tl-card" style="border:2px solid #0F6E5C">');
      h.push('<div class="tl-row"><h2>Solicitud de viaje</h2><span class="tl-pill warn">15 s</span></div>');
      h.push('<div class="tl-break"><span>Recogida</span><b>' + esc(r.pickup.name) + '</b></div>');
      h.push('<div class="tl-break"><span>Destino</span><b>' + esc(r.dest.name) + '</b></div>');
      h.push('<div class="tl-break"><span>Distancia</span><b>' + TL.km1(r.km) + ' · ' + TL.min1(r.mins) + '</b></div>');
      h.push('<div class="tl-break"><span>Importe (tarifa oficial)</span><b>' + TL.money(r.fare.total) + '</b></div>');
      h.push('<div class="tl-break"><span>Pasajero</span><b>' + (r.passenger.verified ? 'Verificado ✓' : 'Sin verificar') + '</b></div>');
      h.push('<div style="height:10px"></div><div class="tl-btns"><button class="tl-btn" data-act="accept" type="button" style="flex:1">Aceptar</button><button class="tl-btn ghost" data-act="refuse" type="button" style="flex:1">Rechazar</button></div>');
      h.push('</div>');
    } else if (mine) {
      h.push('<div class="tl-card"><h2>Viaje en curso</h2>');
      h.push('<div class="tl-break"><span>Recogida</span><b>' + esc(r.pickup.name) + '</b></div>');
      h.push('<div class="tl-break"><span>Destino</span><b>' + esc(r.dest.name) + '</b></div>');
      h.push('<div class="tl-break"><span>Importe</span><b>' + TL.money(r.fare.total) + ' · ' + r.pay + '</b></div>');
      h.push('<div style="height:10px"></div>');
      if (r.status === 'asignado') h.push('<div class="tl-btns"><button class="tl-btn" data-act="arrived" type="button" style="flex:1">He llegado</button><button class="tl-btn ghost sm" data-act="nav" type="button" style="flex:0 0 auto">Navegar</button></div>');
      if (r.status === 'en_parada') h.push('<button class="tl-btn" data-act="start" type="button">Iniciar viaje</button>');
      if (r.status === 'en_curso') h.push('<div class="tl-btns"><button class="tl-btn" data-act="finish" type="button" style="flex:1">Finalizar viaje</button><button class="tl-btn ghost sm" data-act="nav" type="button" style="flex:0 0 auto">Navegar</button></div>');
      h.push('</div>');
    }

    h.push('<div class="tl-card" style="padding:10px"><div class="tl-map" id="mapa-drv" style="height:200px"><span class="tl-mapbadge">Tu posición y la flota</span></div></div>');
    h.push('<div class="tl-card"><div class="tl-row"><h2>Hoy</h2><span class="tl-pill neutral">' + today.length + ' viajes</span></div>');
    h.push('<div class="tl-kpis" style="margin-top:8px">');
    h.push('<div class="tl-kpi"><b>' + TL.money(gross) + '</b><small>Bruto</small></div>');
    h.push('<div class="tl-kpi"><b>' + TL.money(net) + '</b><small>Neto después de comisión y gasolina</small></div>');
    h.push('</div>');
    h.push('<div class="tl-hr"></div>');
    h.push('<div class="tl-break"><span>Comisión plataforma (' + Math.round(st.costs.commission * 100) + '%)</span><b>−' + TL.money(commission) + '</b></div>');
    h.push('<div class="tl-break"><span>Gasolina · ' + TL.km1(km) + ' a ' + st.costs.consumption.toFixed(1).replace('.', ',') + ' L/100</span><b>−' + TL.money(fuel) + '</b></div>');
    var mins = today.reduce(function (a, x) { return a + x.mins; }, 0);
    h.push('<div class="tl-break"><span>Neto por hora de servicio (' + mins + ' min)</span><b>' + (mins ? TL.money(net / (mins / 60)) : '—') + '</b></div>');
    h.push('<div class="tl-hr"></div>');
    h.push('<div class="tl-btns"><div class="tl-field" style="flex:1;margin:0"><label class="tl-lbl">Gasolina €/L</label><input inputmode="decimal" data-act="fuel" value="' + st.costs.fuelPrice + '"></div>');
    h.push('<div class="tl-field" style="flex:1;margin:0"><label class="tl-lbl">Consumo L/100</label><input inputmode="decimal" data-act="cons" value="' + st.costs.consumption + '"></div></div>');
    h.push('<div style="height:8px"></div>');
    h.push('<button class="tl-btn ghost sm" data-act="export-driver" type="button">Extracto mensual (CSV)</button>');
    h.push('</div>');

    h.push('<button class="tl-panic" data-act="panic" type="button">Botón de pánico · enviar alerta con mi posición</button>');
    return h.join('');
  }

  /* ---------------- central ---------------- */
  function viewCentral() {
    var st = S(), tab = st.ui.adminTab;
    var today = st.log;
    var gross = today.reduce(function (a, x) { return a + x.total; }, 0);
    var active = st.drivers.filter(function (d) { return d.state !== 'offline'; }).length;
    var h = [];
    h.push('<div class="tl-kpis">');
    h.push('<div class="tl-kpi"><b>' + today.length + '</b><small>Viajes registrados</small></div>');
    h.push('<div class="tl-kpi"><b>' + TL.money(gross) + '</b><small>Importe facturado</small></div>');
    h.push('<div class="tl-kpi"><b>' + st.refusals.length + '</b><small>Rechazos registrados</small></div>');
    h.push('<div class="tl-kpi"><b>' + active + '/' + st.drivers.length + '</b><small>Conductores en servicio</small></div>');
    h.push('</div>');

    h.push('<div class="tl-card" style="padding:10px"><div class="tl-map" id="mapa-cen"><span class="tl-mapbadge">Flota en vivo</span></div></div>');

    h.push('<div class="tl-tabs">');
    [['flota', 'Flota'], ['viajes', 'Viajes'], ['rechazos', 'Rechazos'], ['alertas', 'Alertas'], ['informe', 'Informe']].forEach(function (t) {
      h.push('<button data-act="atab" data-v="' + t[0] + '" aria-current="' + (tab === t[0]) + '" type="button">' + t[1] + '</button>');
    });
    h.push('</div>');

    if (tab === 'flota') {
      st.drivers.forEach(function (d) {
        var ok = d.card && d.vehicle && d.itv && d.insurance && d.licence;
        h.push('<div class="tl-card"><div class="tl-row"><div class="tl-driver"><div class="tl-avatar">' + esc(d.name.charAt(0)) + '</div><div class="tl-meta"><strong>' + esc(d.name) + '</strong><small>' + esc(d.plate) + ' · ★ ' + d.rating + ' · licencia ' + esc(d.licence) + '</small></div></div><span class="tl-pill ' + (d.active ? 'ok' : 'warn') + '">' + (d.active ? 'Activo' : 'Sin activar') + '</span></div>');
        h.push('<div class="tl-hr"></div>');
        h.push(checkRow(d, 'card', 'Carné de conductor profesional', 'En vigor y a nombre del conductor'));
        h.push(checkRow(d, 'vehicle', 'Autorización del vehículo', 'Tarjeta de transporte y matrícula asociada'));
        h.push(checkRow(d, 'itv', 'ITV en vigor', 'Inspección técnica del vehículo'));
        h.push(checkRow(d, 'insurance', 'Seguro de responsabilidad civil', 'Póliza con cobertura de viajeros'));
        h.push('<div style="height:8px"></div>');
        h.push('<button class="tl-btn ' + (ok ? (d.active ? 'ghost' : '') : 'soft') + ' sm" data-act="toggle-driver" data-v="' + d.id + '" type="button"' + (ok ? '' : ' disabled') + '>' + (d.active ? 'Desactivar' : 'Activar conductor') + '</button>');
        if (!ok) h.push('<p class="tl-note">Falta documentación: no se puede activar.</p>');
        h.push('</div>');
      });
    }

    if (tab === 'viajes') {
      h.push('<div class="tl-card"><h2>Registro de viajes</h2><p class="tl-sub">Cada viaje con su importe, conductor y método de pago.</p><div class="tl-hr"></div>');
      if (!st.log.length) h.push('<div class="tl-empty">Todavía no hay viajes.</div>');
      else {
        h.push('<table class="tl-table"><thead><tr><th>Hora</th><th>Recorrido</th><th>Importe</th><th>Conductor</th></tr></thead><tbody>');
        st.log.forEach(function (x) {
          h.push('<tr><td>' + TL.hhmm(x.ts) + '</td><td>' + esc(x.from) + ' → ' + esc(x.to) + '<br><span class="tl-mini">' + TL.km1(x.km) + ' · ' + x.pay + '</span></td><td>' + TL.money(x.total) + '</td><td>' + esc(x.driver) + '</td></tr>');
        });
        h.push('</tbody></table>');
      }
      h.push('</div>');
    }

    if (tab === 'rechazos') {
      h.push('<div class="tl-card"><h2>Rechazos</h2><p class="tl-sub">El viaje rechazado pasa al siguiente conductor y queda registrado con motivo, hora e importe. Es el dato que un taxista no puede esconder.</p><div class="tl-hr"></div>');
      if (!st.refusals.length) h.push('<div class="tl-empty">Ningún rechazo registrado.</div>');
      else {
        h.push('<table class="tl-table"><thead><tr><th>Hora</th><th>Conductor</th><th>Motivo</th><th>Importe</th></tr></thead><tbody>');
        st.refusals.forEach(function (x) {
          h.push('<tr><td>' + TL.hhmm(x.ts) + '</td><td>' + esc(x.driver) + '</td><td>' + esc(x.reason) + '<br><span class="tl-mini">' + esc(x.from) + ' → ' + esc(x.to) + '</span></td><td>' + TL.money(x.total) + '</td></tr>');
        });
        h.push('</tbody></table>');
      }
      h.push('</div>');
    }

    if (tab === 'alertas') {
      h.push('<div class="tl-card"><h2>Alertas de seguridad</h2><p class="tl-sub">Cada pulsación del botón de pánico llega aquí con posición y hora.</p><div class="tl-hr"></div>');
      if (!st.alerts.length) h.push('<div class="tl-empty">Sin alertas.</div>');
      else {
        st.alerts.forEach(function (a) {
          h.push('<div class="tl-check"><div class="tl-cl"><strong>' + esc(a.driver) + '</strong><small>' + TL.hhmm(a.ts) + ' · ' + a.lat.toFixed(4) + ', ' + a.lng.toFixed(4) + '</small></div><span class="tl-pill bad">Pánico</span></div>');
          h.push('<a class="tl-mini" href="https://www.google.com/maps?q=' + a.lat + ',' + a.lng + '" target="_blank" rel="noopener">Abrir posición en el mapa</a><div class="tl-hr"></div>');
        });
      }
      h.push('</div>');
    }

    if (tab === 'informe') {
      var refRate = (st.log.length + st.refusals.length) ? Math.round(st.refusals.length / (st.log.length + st.refusals.length) * 100) : 0;
      var verified = st.drivers.filter(function (d) { return d.active; }).length;
      h.push('<div class="tl-card"><h2>Informe para la autoridad</h2><p class="tl-sub">Resumen exportable del servicio: actividad, rechazos y conductores verificados.</p><div class="tl-hr"></div>');
      h.push('<div class="tl-break"><span>Viajes realizados</span><b>' + st.log.length + '</b></div>');
      h.push('<div class="tl-break"><span>Importe total</span><b>' + TL.money(gross) + '</b></div>');
      h.push('<div class="tl-break"><span>Rechazos</span><b>' + st.refusals.length + ' (' + refRate + '%)</b></div>');
      h.push('<div class="tl-break"><span>Conductores verificados y activos</span><b>' + verified + '</b></div>');
      h.push('<div class="tl-break"><span>Alertas de seguridad</span><b>' + st.alerts.length + '</b></div>');
      h.push('<div style="height:10px"></div><div class="tl-btns">');
      h.push('<button class="tl-btn sm" data-act="export-admin" type="button" style="flex:1">Descargar CSV</button>');
      h.push('<button class="tl-btn ghost sm" data-act="print" type="button" style="flex:1">Imprimir</button>');
      h.push('</div></div>');
    }
    return h.join('');
  }

  function checkRow(d, key, label, hint) {
    return '<label class="tl-check"><input type="checkbox" data-act="doc" data-id="' + d.id + '" data-key="' + key + '"' + (d[key] ? ' checked' : '') + '><span class="tl-cl">' + label + '<small>' + hint + '</small></span></label>';
  }

  /* ---------------- render ---------------- */
  function render() {
    var st = S();
    document.getElementById('brandName').textContent = D.brand.name;
    document.getElementById('brandTag').textContent = D.brand.tagline;
    document.getElementById('brandLogo').textContent = D.brand.logoLetter;
    TL.$$('#roles button').forEach(function (b) {
      b.setAttribute('aria-current', String(b.getAttribute('data-role') === st.role));
    });
    document.getElementById('footNote').textContent = 'Demo · datos simulados · ' + D.tariff.sourceLabel;
    var v = document.getElementById('view');
    var html = st.role === 'cliente' ? viewCliente() : (st.role === 'conductor' ? viewConductor() : viewCentral());
    v.innerHTML = html;

    if (st.role === 'cliente') {
      var pk = TL.place(st.ui.pickup), ds = TL.place(st.ui.dest);
      var m = mapFleet('mapa-cli', pk, 14);
      if (m) {
        if (st.ride && st.ride.status !== 'buscando') TL.drawRoute(m, st.ride.pickup, st.ride.dest);
        else TL.drawRoute(m, pk, ds);
      }
    }
    if (st.role === 'central') mapFleet('mapa-cen', D.city, 13);
    if (st.role === 'conductor') { var me = TL.myDriver(); mapFleet('mapa-drv', { lat: me.lat, lng: me.lng }, 15); }
    lastKey = stateKey();
  }
  function stateKey() {
    var r = S().ride;
    return S().role + '|' + (r ? r.id + ':' + r.status + ':' + (r.accepted ? 1 : 0) + ':' + (r.arrivedPickup ? 1 : 0) + ':' + r.driverId : 'none');
  }
  function tickRender() {
    TL.step();
    var k = stateKey();
    if (k !== lastKey) { render(); return; }
    moveMarkers();
    var e = document.getElementById('etaText');
    var r = S().ride;
    if (e && r) e.textContent = etaText(r);
  }

  /* ---------------- acciones ---------------- */
  function onAction(act, el) {
    var st = S();
    if (act === 'verify') {
      var v = (document.getElementById('inPhone') || {}).value || '';
      st.me.phone = v.trim() || '600 000 000';
      st.me.verified = true; TL.save(); render(); return;
    }
    if (act === 'pay') { st.ui.pay = el.getAttribute('data-v'); TL.save(); render(); return; }
    if (act === 'request') {
      if (!st.me.verified) return;
      st.ride = TL.newRide();
      var ok = TL.assign(st.ride);
      if (!ok) { st.ride = null; toast('No hay conductores libres ahora mismo. Activa uno en la Central.'); return; }
      TL.save(); render(); return;
    }
    if (act === 'cancel') { TL.cancelRide(); TL.save(); render(); return; }
    if (act === 'finish') { TL.completeRide(); TL.save(); render(); return; }
    if (act === 'again') { st.ride = null; TL.save(); render(); return; }
    if (act === 'receipt') { TL.download('recibo-' + st.ride.id + '.txt', receiptLines(st.ride), 'text/plain;charset=utf-8'); return; }
    if (act === 'online') {
      var d = TL.myDriver();
      if (!d.active) { toast('La central tiene que activar tu cuenta primero.'); return; }
      d.state = d.state === 'offline' ? 'libre' : 'offline';
      TL.save(); render(); return;
    }
    if (act === 'accept') { if (st.ride) st.ride.accepted = true; TL.save(); render(); return; }
    if (act === 'refuse') { refuseSheet(); return; }
    if (act === 'arrived') { if (st.ride) { st.ride.status = 'en_parada'; } TL.save(); render(); return; }
    if (act === 'start') { if (st.ride) { st.ride.status = 'en_curso'; } TL.save(); render(); return; }
    if (act === 'nav') {
      var r = st.ride;
      if (r) window.open('https://www.google.com/maps/dir/?api=1&destination=' + (r.status === 'en_curso' ? r.dest.lat + ',' + r.dest.lng : r.pickup.lat + ',' + r.pickup.lng), '_blank');
      return;
    }
    if (act === 'panic') { panicSheet(); return; }
    if (act === 'go-central') { st.role = 'central'; TL.save(); render(); return; }
    if (act === 'export-driver') {
      var d2 = TL.myDriver();
      var rows = [['Fecha', 'Viaje', 'Recorrido', 'km', 'Bruto EUR', 'Comision EUR', 'Gasolina EUR', 'Neto EUR']];
      st.log.filter(function (x) { return x.driverId === d2.id; }).forEach(function (x) {
        var com = x.total * st.costs.commission, fuel = x.km * (st.costs.consumption / 100) * st.costs.fuelPrice;
        rows.push([new Date(x.ts).toLocaleString('es-ES'), x.id, x.from + ' - ' + x.to, x.km.toFixed(2), x.total.toFixed(2), com.toFixed(2), fuel.toFixed(2), (x.total - com - fuel).toFixed(2)]);
      });
      TL.download('extracto-' + d2.id + '.csv', TL.csv(rows), 'text/csv;charset=utf-8'); return;
    }
    if (act === 'atab') { st.ui.adminTab = el.getAttribute('data-v'); TL.save(); render(); return; }
    if (act === 'toggle-driver') {
      var dd = TL.driverById(el.getAttribute('data-v'));
      if (!dd) return;
      var ok = dd.card && dd.vehicle && dd.itv && dd.insurance && dd.licence;
      if (!ok) return;
      dd.active = !dd.active;
      dd.state = dd.active ? 'libre' : 'offline';
      TL.save(); render(); return;
    }
    if (act === 'export-admin') {
      var rows2 = [['Tipo', 'Hora', 'Conductor', 'Detalle', 'Importe EUR']];
      st.log.forEach(function (x) { rows2.push(['Viaje', new Date(x.ts).toLocaleString('es-ES'), x.driver, x.from + ' - ' + x.to + ' (' + x.km.toFixed(1) + ' km)', x.total.toFixed(2)]); });
      st.refusals.forEach(function (x) { rows2.push(['Rechazo', new Date(x.ts).toLocaleString('es-ES'), x.driver, x.reason + ' - ' + x.from + ' - ' + x.to, x.total.toFixed(2)]); });
      st.drivers.forEach(function (x) { rows2.push(['Conductor', '', x.name, 'licencia ' + x.licence + ' · ' + (x.active ? 'activo' : 'inactivo'), '']); });
      TL.download('informe-central.csv', TL.csv(rows2), 'text/csv;charset=utf-8'); return;
    }
    if (act === 'print') { try { window.print(); } catch (e) {} return; }
  }

  function toast(msg) {
    TL.openSheet('<button class="tl-close" data-act="close" type="button">×</button><h2>Aviso</h2><p class="tl-sub">' + esc(msg) + '</p>');
  }
  function refuseSheet() {
    var reasons = ['Muy lejos', 'Estoy terminando otro servicio', 'Zona sin cobertura', 'Descanso', 'Otro motivo'];
    var h = ['<button class="tl-close" data-act="close" type="button">×</button><h2>Motivo del rechazo</h2><p class="tl-sub">El viaje pasa al siguiente conductor y el motivo queda en el registro de la central.</p><div style="height:6px"></div>'];
    reasons.forEach(function (r, i) { h.push('<button class="tl-btn ghost sm" style="width:100%;margin-bottom:8px" data-act="refuse-reason" data-v="' + esc(r) + '" type="button">' + esc(r) + '</button>'); });
    TL.openSheet(h.join(''));
  }
  function panicSheet() {
    TL.openSheet('<button class="tl-close" data-act="close" type="button">×</button><h2>Botón de pánico</h2><p class="tl-sub">Envía a la central tu posición, la hora y el viaje en curso. En una versión real avisaría también a tu contacto de confianza y a la policía local.</p><div style="height:10px"></div><button class="tl-btn danger" data-act="panic-send" type="button">Enviar alerta ahora</button>');
  }

  function infoSheet() {
    var h = [];
    h.push('<button class="tl-close" data-act="close" type="button">×</button><h2>Qué demuestra esta demo</h2>');
    h.push('<p class="tl-sub">Cinco puntos que un taxista o una asociación reconoce como sus problemas de cada día.</p>');
    h.push('<ol class="tl-list">');
    h.push('<li><b>Precio claro y no negociable.</b> El importe sale del taxímetro oficial antes de pedir, con desglose. Nadie rebaja el precio al conductor. <i>Cliente.</i></li>');
    h.push('<li><b>Rentabilidad del conductor.</b> Panel del día con bruto, comisión, gasolina y neto real. <i>Conductor.</i></li>');
    h.push('<li><b>Seguridad.</b> Pasajero verificado y botón de pánico con posición. <i>Conductor y Central.</i></li>');
    h.push('<li><b>Conformidad.</b> Licencia municipal, carné profesional, autorización del vehículo, ITV y seguro antes de activar a un conductor. <i>Central.</i></li>');
    h.push('<li><b>Recibo y trazabilidad.</b> Recibo digital para el pasajero, registro de viajes y rechazos, e informe exportable para la autoridad. <i>Cliente y Central.</i></li>');
    h.push('</ol>');
    h.push('<div class="tl-hr"></div><h2>Qué es real y qué está simulado</h2>');
    h.push('<ul class="tl-list">');
    h.push('<li><b>Real:</b> la tarifa (tarifas urbanas oficiales de Málaga, BOJA 09/02/2026) y el mapa (OpenStreetMap).</li>');
    h.push('<li><b>Simulado:</b> los taxis y sus movimientos, el GPS, los pagos, los SMS, la asignación y la base de datos. Todo vive en este navegador; no hay servidor.</li>');
    h.push('<li><b>Falta para una empresa real:</b> backend con cuentas y viajes en servidor, pasarela de pago, notificaciones push, verificación real de documentos, contratos y protección de datos.</li>');
    h.push('</ul>');
    h.push('<div class="tl-hr"></div><p class="tl-mini">Marca y colores se cambian en <code>data.js</code>. La demo es de una sola pantalla: cliente, conductor y central comparten el mismo estado en este dispositivo.</p>');
    TL.openSheet(h.join(''));
  }

  /* ---------------- eventos ---------------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (el) {
      var act = el.getAttribute('data-act');
      if (act === 'close') { TL.closeSheet(); return; }
      if (act === 'refuse-reason') { TL.refuseRide(el.getAttribute('data-v')); TL.closeSheet(); TL.save(); render(); return; }
      if (act === 'panic-send') {
        var d = TL.myDriver();
        TL.S().alerts.unshift({ id: TL.uid('A'), ts: Date.now(), driver: d.name, driverId: d.id, lat: d.lat, lng: d.lng });
        TL.closeSheet(); TL.save(); render();
        TL.openSheet('<button class="tl-close" data-act="close" type="button">×</button><h2>Alerta enviada</h2><p class="tl-sub">La central tiene tu posición y la hora. Aparece en la pestaña Alertas.</p>');
        return;
      }
      onAction(act, el);
      return;
    }
    var role = e.target.closest('#roles button');
    if (role) { S().role = role.getAttribute('data-role'); TL.save(); render(); return; }
    if (e.target.id === 'btnInfo') { infoSheet(); return; }
    if (e.target.id === 'btnReset') { TL.reset(); render(); return; }
    if (e.target.id === 'sheet') { TL.closeSheet(); return; }
  });

  document.addEventListener('change', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act'), st = S();
    if (act === 'pick') { st.ui.pickup = el.value; TL.save(); render(); return; }
    if (act === 'dest') { st.ui.dest = el.value; TL.save(); render(); return; }
    if (act === 'fuel') { var v = parseFloat(String(el.value).replace(',', '.')); if (v > 0) st.costs.fuelPrice = v; TL.save(); render(); return; }
    if (act === 'cons') { var c = parseFloat(String(el.value).replace(',', '.')); if (c > 0) st.costs.consumption = c; TL.save(); render(); return; }
    if (act === 'doc') {
      var d = TL.driverById(el.getAttribute('data-id'));
      if (d) { d[key(el)] = el.checked; TL.save(); render(); }
      return;
    }
  });
  function key(el) { return el.getAttribute('data-key'); }

  /* ---------------- escenario de demo ---------------- */
  function seed(mode) {
    var st = S();
    st.me.verified = true; st.me.phone = '6·· ··· 446';
    var d1 = TL.driverById('d1');
    d1.active = true; d1.state = 'libre'; d1.card = true; d1.vehicle = true; d1.itv = true; d1.insurance = true;
    var pairs = [['centro', 'estacion', 34], ['marina', 'aero', 96], ['malagueta', 'univ', 18]];
    pairs.forEach(function (p) {
      st.ui.pickup = p[0]; st.ui.dest = p[1];
      var r = TL.newRide();
      st.ride = r;
      if (TL.assign(r)) {
        r.accepted = true; r.status = 'en_curso';
        TL.completeRide();
        st.log[0].ts = Date.now() - p[2] * 60000;
      }
    });
    st.ride = null;
    TL.refuseRide && (function () {
      st.ui.pickup = 'palo'; st.ui.dest = 'centro';
      var r = TL.newRide(); st.ride = r;
      if (TL.assign(r)) {
        var d2 = TL.driverById('d2');
        st.refusals.unshift({ id: TL.uid('R'), ts: Date.now() - 12 * 60000, driverId: d2.id, driver: d2.name, reason: 'Muy lejos', km: r.km, total: r.fare.total, from: r.pickup.name, to: r.dest.name });
        TL.cancelRide();
      }
      st.ride = null;
    })();
    st.alerts.unshift({ id: TL.uid('A'), ts: Date.now() - 41 * 60000, driver: TL.driverById('d3').name, driverId: 'd3', lat: 36.7161, lng: -4.4132 });
    st.ui.pickup = 'centro'; st.ui.dest = 'aero';
    if (mode === '3') { st.ride = null; st.role = 'cliente'; TL.save(); return; }
    var pending = TL.newRide();
    st.ride = pending;
    TL.assign(pending);
    if (mode === '2') pending.accepted = true;
    if (mode === '4') { pending.accepted = true; pending.status = 'en_curso'; TL.completeRide(); }
    st.role = 'cliente';
    TL.save();
  }

  /* ---------------- control de version en el navegador ---------------- */
  function versionCheck() {
    if (!window.TL_BUILD || !/^https?:$/.test(location.protocol)) return;
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (v) {
      if (v && v.build && v.build !== window.TL_BUILD) {
        var bar = document.createElement('div');
        bar.className = 'tl-newver';
        bar.innerHTML = '<span>Hay una version nueva (' + (v.version || '') + ' - ' + (v.build || '') + ')</span><button type="button">Recargar</button>';
        bar.querySelector('button').onclick = function () { location.reload(true); };
        document.body.appendChild(bar);
      }
    }).catch(function () {});
  }

  /* ---------------- arranque ---------------- */
  function boot() {
    var q = new URLSearchParams(location.search);
    var demo = q.get('demo');
    if (demo) { try { seed(demo); } catch (e) { console.warn(e); } }
    var role = q.get('rol') || (location.hash || '').replace('#', '');
    if (role === 'conductor' || role === 'central' || role === 'cliente') S().role = role;
    var tab = q.get('tab');
    if (tab) S().ui.adminTab = tab;
    render();
    TL.startTick(tickRender);
    versionCheck();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
