
const TaxiMap = (() => {
  const AKTAU = [43.6532, 51.1605];

  let map = null;
  let routeLayer = null;
  let fromMarker = null;
  let toMarker = null;
  let carMarker = null;
  let routeCoordinates = [];
  let animationFrame = null;

  function init() {
    if (map) return;

    map = L.map("map").setView(AKTAU, 13);

    L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution: "© OpenStreetMap"
      }
    ).addTo(map);

    fromMarker = L.marker(AKTAU)
      .addTo(map)
      .bindPopup("Точка отправления");

    setTimeout(resize, 300);
  }

  function resize() {
    if (map) map.invalidateSize();
  }

  async function findAddress(address) {
    const query = address + ", Актау, Казахстан";

    const url =
      "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=kz&q=" +
      encodeURIComponent(query);

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Сервис поиска адресов недоступен");
    }

    const results = await response.json();

    if (!results.length) {
      throw new Error("Адрес не найден. Уточните адрес в Актау.");
    }

    return [
      Number(results[0].lat),
      Number(results[0].lon)
    ];
  }

  async function buildRoute(from, to) {
    if (!map) init();

    const start = await findAddress(from);
    const finish = await findAddress(to);

    const url =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${start[1]},${start[0]};${finish[1]},${finish[0]}` +
      `?overview=full&geometries=geojson`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Не удалось построить маршрут");
    }

    const data = await response.json();

    if (data.code !== "Ok" || !data.routes.length) {
      throw new Error("Маршрут между адресами не найден");
    }

    const route = data.routes[0];

    routeCoordinates = route.geometry.coordinates.map(point => [
      point[1],
      point[0]
    ]);

    if (routeLayer) map.removeLayer(routeLayer);
    if (toMarker) map.removeLayer(toMarker);

    fromMarker.setLatLng(start);

    toMarker = L.marker(finish)
      .addTo(map)
      .bindPopup("Точка Б — назначение");

    routeLayer = L.geoJSON(route.geometry, {
      style: {
        color: "#f5cf25",
        weight: 7,
        opacity: 1
      }
    }).addTo(map);

    map.fitBounds(routeLayer.getBounds(), {
      padding: [35, 35]
    });

    if (carMarker) {
      map.removeLayer(carMarker);
      carMarker = null;
    }

    const distanceKm = route.distance / 1000;
    const durationMin = route.duration / 60;

    return {
      points: routeCoordinates,
      distanceKm,
      durationMin
    };
  }

  function setCarAtStart() {
    if (!map || !routeCoordinates.length) return;

    if (carMarker) map.removeLayer(carMarker);

    carMarker = L.marker(routeCoordinates[0], {
      icon: L.divIcon({
        className: "taxi-car-marker",
        html: "🚕",
        iconSize: [35, 35],
        iconAnchor: [17, 17]
      })
    }).addTo(map);
  }

  function moveCar(options = {}) {
    stopMovement();

    if (!routeCoordinates.length) return;

    setCarAtStart();

    const duration = options.duration || 15000;
    const started = performance.now();

    function animate(now) {
      const progress = Math.min((now - started) / duration, 1);
      const index = Math.min(
        Math.floor(progress * (routeCoordinates.length - 1)),
        routeCoordinates.length - 1
      );

      if (carMarker) {
        carMarker.setLatLng(routeCoordinates[index]);
      }

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      }
    }

    animationFrame = requestAnimationFrame(animate);
  }

  function stopMovement() {
    if (animationFrame !== null) {
      cancelAnimationFrame(animationFrame);
      animationFrame = null;
    }
  }

  function setCarAtEnd() {
    if (!carMarker || !routeCoordinates.length) return;

    carMarker.setLatLng(
      routeCoordinates[routeCoordinates.length - 1]
    );
  }

  function clearRoute() {
    stopMovement();

    if (routeLayer) map.removeLayer(routeLayer);
    if (toMarker) map.removeLayer(toMarker);
    if (carMarker) map.removeLayer(carMarker);

    routeLayer = null;
    toMarker = null;
    carMarker = null;
    routeCoordinates = [];
  }

  function getMap() {
    return map;
  }

  return {
    init,
    resize,
    buildRoute,
    moveCar,
    stopMovement,
    setCarAtStart,
    setCarAtEnd,
    clearRoute,
    getMap
  };
})();
