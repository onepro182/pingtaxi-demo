/* TaxiLink demo — datos de configuración.
   Cambia aquí la marca, la ciudad y la tarifa. Nada de esto es código de negocio. */

window.TL_DATA = {
  brand: {
    name: "PingTaxi",
    tagline: "Demo · marca configurable",
    logoLetter: "P"
  },

  city: { name: "Málaga", lat: 36.7213, lng: -4.4213, zoom: 14 },

  /* Tarifa urbana oficial de Málaga.
     Fuente: Ayuntamiento de Málaga, "Tarifas urbanas e interurbanas", actualizado 11/03/2026,
     con la resolución de la Junta de Andalucía de 09/02/2026 (BOJA).
     Valores con IVA incluido. */
  tariff: {
    city: "Málaga",
    sourceLabel: "Tarifa oficial de Málaga (BOJA, res. 09/02/2026)",
    sourceUrl: "https://movilidad.malaga.eu/opencms/export/sites/movilidad/.content/galerias/taxi/3-Tarifas-urbanas-e-interurbanas-actualizado-a-marzo-2026.pdf",
    bands: {
      t1: { id: "t1", name: "Tarifa 1 · laborables 06–22 h", flag: 1.88, km: 1.05, hour: 24.15, min: 4.61 },
      t2: { id: "t2", name: "Tarifa 2 · noches y fin de semana", flag: 2.27, km: 1.25, hour: 28.98, min: 5.61 },
      t3: { id: "t3", name: "Tarifa 3 · madrugada de fin de semana", flag: 2.59, km: 1.43, hour: 31.05, min: 6.40 }
    },
    supplements: {
      airport: 6.49,      // servicio con destino aeropuerto
      night: 2.23,        // recargo 00:00–06:00
      luggage: 0.58       // por maleta en el maletero
    },
    flagMaxKm: 12,        // la bajada de bandera solo aplica por debajo de 12 km
    roadFactor: 1.32      // factor de conversión de línea recta a recorrido por calle (estimación)
  },

  /* Puntos de Málaga usados en la demo. Coordenadas aproximadas. */
  places: [
    { id: "centro",   name: "Centro histórico · Alcazaba", lat: 36.7213, lng: -4.4167 },
    { id: "marina",   name: "Plaza de la Marina",          lat: 36.7170, lng: -4.4190 },
    { id: "muelle",   name: "Muelle Uno",                  lat: 36.7166, lng: -4.4153 },
    { id: "estacion", name: "Estación María Zambrano",     lat: 36.7117, lng: -4.4325 },
    { id: "aero",     name: "Aeropuerto Málaga (AGP)",     lat: 36.6749, lng: -4.4991, airport: true },
    { id: "malagueta",name: "La Malagueta",                lat: 36.7215, lng: -4.4100 },
    { id: "univ",     name: "Universidad de Málaga",       lat: 36.7194, lng: -4.4780 },
    { id: "palo",     name: "El Palo",                     lat: 36.7176, lng: -4.3633 },
    { id: "pedre",    name: "Pedregalejo",                 lat: 36.7192, lng: -4.3861 },
    { id: "civil",    name: "Hospital Civil",              lat: 36.7272, lng: -4.4288 },
    { id: "maritima", name: "Estación Marítima (puerto)",  lat: 36.7130, lng: -4.4210, seaport: true }
  ],

  /* Flota de demostración. El primer conductor es "tú" en la pestaña Conductor. */
  drivers: [
    { id: "d1", name: "Tú (conductor demo)", plate: "4821 KLM", rating: 4.9, trips: 1840, lat: 36.7199, lng: -4.4201, licence: "M-11482", card: true, vehicle: true, itv: true, insurance: true, active: false },
    { id: "d2", name: "Rachid B.",   plate: "7315 JHF", rating: 4.8, trips: 2310, lat: 36.7236, lng: -4.4245, licence: "M-09877", card: true, vehicle: true, itv: true, insurance: true, active: true },
    { id: "d3", name: "Lucía M.",    plate: "2048 KRT", rating: 4.9, trips: 980,  lat: 36.7161, lng: -4.4132, licence: "M-13021", card: true, vehicle: true, itv: true, insurance: true, active: true },
    { id: "d4", name: "Antonio R.",  plate: "6690 JLS", rating: 4.7, trips: 3120, lat: 36.7135, lng: -4.4301, licence: "M-07740", card: true, vehicle: true, itv: true, insurance: true, active: true },
    { id: "d5", name: "Youssef A.",  plate: "5512 KBC", rating: 4.6, trips: 640,  lat: 36.7255, lng: -4.4152, licence: "M-14108", card: true, vehicle: false, itv: true, insurance: true, active: false },
    { id: "d6", name: "Marta S.",    plate: "8891 JNP", rating: 5.0, trips: 1520, lat: 36.7203, lng: -4.4062, licence: "M-12655", card: true, vehicle: true, itv: false, insurance: true, active: false }
  ],

  costs: { fuelPrice: 1.52, consumption: 7.0, commission: 0.08 }
};
