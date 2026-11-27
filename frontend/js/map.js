// public/js/map.js
// ---------------------------------------------------------------
// Leaflet map initialization with high‑accuracy geolocation support.
// This file is imported before app.js so that initLeafletMap() is
// available to the main application logic.
// ---------------------------------------------------------------

export function initLeafletMap() {
  const defaultCenter = [-2.3074502, 105.3191033]; // Pulau Bangka reference
  const map = L.map('map')
    .setView(defaultCenter, 12)
    .on('locationfound', onLocationFound)
    .on('locationerror', onLocationError);

  // OpenStreetMap tile layer
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);

  // Add marker for Bangka Island reference point
  const bangkaMarker = L.marker([-2.2884782, 106.0640179]).addTo(map);
  bangkaMarker.bindPopup('Bangka Island');

  map.locate({
    setView: true,
    maxZoom: 16,
    enableHighAccuracy: true,
    timeout: 10000,
    maximumAge: 0
  });

  // Store reference globally for other scripts (optional)
  window.AirPastiMap = map;
}

function onLocationFound(e) {
  const radius = e.accuracy / 2;
  L.marker(e.latlng)
    .addTo(window.AirPastiMap)
    .bindPopup(`Lokasi Anda (± ${radius.toFixed(0)} m)`)
    .openPopup();
  L.circle(e.latlng, radius).addTo(window.AirPastiMap);
}

function onLocationError(e) {
  alert('Tidak dapat mengambil lokasi: ' + e.message);
}

// If this script is loaded as a module, the consumer (app.js) will call initLeafletMap().
