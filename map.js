/* TAXI Demo: Leaflet + OpenStreetMap + public demo routing/geocoding services. */
const AKTAU = [43.6532, 51.1605];
let taxiMap, routeLayer, fromMarker, toMarker;
let fromPoint = [...AKTAU];
let toPoint = null;
let routeKm = null;

function initTaxiMap() {
  taxiMap = L.map("map", { zoomControl: false }).setView(AKTAU, 13);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(taxiMap);
  L.control.zoom({ position: "topright" }).addTo(taxiMap);
  fromMarker = L.marker(AKTAU).addTo(taxiMap).bindPopup("Точка отправления");
}

async function geocodeAddress(query) {
  const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=kz&q=" + encodeURIComponent(query + ", Актау");
  const response = await fetch(url, { headers: { "Accept": "application/json" } });
  if (!response.ok) throw new Error("Не удалось найти адрес");
  const results = await response.json();
  if (!results.length) throw new Error("Адрес не найден. Попробуйте уточнить его.");
  return [Number(results[0].lat), Number(results[0].lon)];
}

async function buildRoute(from, to) {
  const url = `https://router.project-osrm.org/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Сервис маршрутов временно недоступен");
  const data = await response.json();
  if (data.code !== "Ok" || !data.routes.length) throw new Error("Маршрут не найден");
  const route = data.routes[0];
  routeKm = route.distance / 1000;
  if (routeLayer) taxiMap.removeLayer(routeLayer);
  routeLayer = L.geoJSON(route.geometry, { style: { color: "#171717", weight: 5, opacity: .85 } }).addTo(taxiMap);
  if (toMarker) taxiMap.removeLayer(toMarker);
  toMarker = L.marker(to).addTo(taxiMap).bindPopup("Точка назначения");
  taxiMap.fitBounds(routeLayer.getBounds(), { padding: [35, 35] });
  document.getElementById("distanceValue").textContent = routeKm.toFixed(1) + " км";
  updatePrices();
}

async function setDestination(address) {
  const point = await geocodeAddress(address);
  toPoint = point;
  await buildRoute(fromPoint, toPoint);
}

function setOrigin(point) {
  fromPoint = point;
  if (fromMarker) fromMarker.setLatLng(point);
  if (toPoint) buildRoute(fromPoint, toPoint).catch(showToast);
  else taxiMap.setView(point, 14);
}

function locateUser() {
  if (!navigator.geolocation) return showToast("Геолокация не поддерживается браузером");
  navigator.geolocation.getCurrentPosition(
    position => {
      const point = [position.coords.latitude, position.coords.longitude];
      setOrigin(point);
      showToast("Местоположение определено");
    },
    () => showToast("Не удалось получить геолокацию. Разрешите доступ в Safari."),
    { enableHighAccuracy: true, timeout: 10000 }
  );
}
