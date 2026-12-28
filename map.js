
let taxiMap;
let taxiRouteLayer;
let taxiStartMarker;
let taxiEndMarker;
let taxiDistanceKm = 0;

const AKTAU_CENTER = [43.6532, 51.1605];

function initTaxiMap() {
  const mapElement = document.getElementById("map");
  if (!mapElement || !window.L) {
    console.error("Карта Leaflet не загрузилась");
    return;
  }

  taxiMap = L.map("map").setView(AKTAU_CENTER, 13);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap"
  }).addTo(taxiMap);

  taxiStartMarker = L.marker(AKTAU_CENTER).addTo(taxiMap)
    .bindPopup("Точка отправления");

  taxiRouteLayer = L.layerGroup().addTo(taxiMap);

  setTimeout(() => taxiMap.invalidateSize(), 300);
}

async function findTaxiAddress(address) {
  const url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&q="
    + encodeURIComponent(address + ", Казахстан");

  const response = await fetch(url);
  if (!response.ok) throw new Error("Ошибка поиска адреса");

  const results = await response.json();
  if (!results.length) throw new Error("Адрес не найден");

  return [
    Number(results[0].lat),
    Number(results[0].lon)
  ];
}

async function buildTaxiRoute(from, to) {
  if (!taxiMap) throw new Error("Карта ещё загружается");

  const start = await findTaxiAddress(from);
  const end = await findTaxiAddress(to);

  const url = `https://router.project-osrm.org/route/v1/driving/${start[1]},${start[0]};${end[1]},${end[0]}?overview=full&geometries=geojson`;

  const response = await fetch(url);
  if (!response.ok) throw new Error("Не удалось построить маршрут");

  const data = await response.json();

  if (!data.routes || !data.routes.length) {
    throw new Error("Маршрут не найден");
  }

  const route = data.routes[0];
  taxiDistanceKm = route.distance / 1000;

  taxiRouteLayer.clearLayers();

  if (taxiEndMarker) taxiMap.removeLayer(taxiEndMarker);

  const coordinates = route.geometry.coordinates.map(point => [
    point[1], point[0]
  ]);

  L.polyline(coordinates, {
    color: "#e6b900",
    weight: 6,
    opacity: 0.9
  }).addTo(taxiRouteLayer);

  taxiEndMarker = L.marker(end).addTo(taxiMap)
    .bindPopup("Точка назначения");

  taxiStartMarker.setLatLng(start);

  taxiMap.fitBounds(L.latLngBounds(start, end), {
    padding: [35, 35]
  });

  return {
    distance: taxiDistanceKm,
    minutes: Math.round(route.duration / 60)
  };
}

function locateTaxiUser() {
  if (!navigator.geolocation) {
    alert("Геолокация не поддерживается");
    return;
  }

  navigator.geolocation.getCurrentPosition(position => {
    const point = [
      position.coords.latitude,
      position.coords.longitude
    ];

    taxiMap.setView(point, 16);
    taxiStartMarker.setLatLng(point)
      .bindPopup("Ваше местоположение")
      .openPopup();

    document.getElementById("fromInput").value = "Моё местоположение";
  }, () => {
    alert("Не удалось определить местоположение. Проверь разрешение браузера.");
  }, {
    enableHighAccuracy: true,
    timeout: 10000
  });
}

document.addEventListener("DOMContentLoaded", initTaxiMap);
