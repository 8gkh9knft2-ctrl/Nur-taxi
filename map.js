
/* NUR TAXI — карта и демонстрационный маршрут */

const TaxiMap = (() => {
  let map = null;
  let routeLayer = null;
  let pickupMarker = null;
  let destinationMarker = null;
  let carMarker = null;
  let routePoints = [];
  let animationFrame = null;
  let currentPosition = 0;
  let lastRoute = null;

  const AKTAU = [43.6532, 51.1605];

  function init() {
    const element = document.getElementById("map");

    if (!element || !window.L || map) return;

    map = L.map("map").setView(AKTAU, 13);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
      maxZoom: 19
    }).addTo(map);

    setTimeout(() => map.invalidateSize(), 300);
  }

  // Распознавание координат и названия Актау
  async function findAddress(address) {
    const text = String(address).trim();

    // Формат: 43.67040, 51.15966
    const coordinates = text.match(
      /^(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)$/
    );

    if (coordinates) {
      const lat = Number(coordinates[1]);
      const lon = Number(coordinates[2]);

      if (
        lat >= -90 && lat <= 90 &&
        lon >= -180 && lon <= 180
      ) {
        return [lat, lon];
      }

      throw new Error("Неверные координаты");
    }

    // Если пользователь ввёл Актау
    if (/^актау$/i.test(text)) {
      return AKTAU;
    }

    // Поиск обычного адреса
    const url =
      "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" +
      encodeURIComponent(text + ", Aktau, Kazakhstan");

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Сервис поиска адресов недоступен");
    }

    const results = await response.json();

    if (!results.length) {
      throw new Error("Адрес не найден: " + text);
    }

    return [
      Number(results[0].lat),
      Number(results[0].lon)
    ];
  }

  // Настоящий дорожный маршрут через OSRM
  async function getRoadRoute(start, end) {
    const url =
      "https://router.project-osrm.org/route/v1/driving/" +
      start[1] + "," + start[0] + ";" +
      end[1] + "," + end[0] +
      "?overview=full&geometries=geojson";

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("OSRM недоступен");
    }

    const data = await response.json();

    if (!data.routes || !data.routes.length) {
      throw new Error("Дорожный маршрут не найден");
    }

    const route = data.routes[0];

    return {
      points: route.geometry.coordinates.map(point => [
        point[1],
        point[0]
      ]),
      distanceKm: route.distance / 1000,
      durationMin: Math.ceil(route.duration / 60),
      isDemo: false
    };
  }

  // Запасной прямой маршрут для демонстрации
  function makeDemoRoute(start, end) {
    const points = [];
    const steps = 30;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;

      points.push([
        start[0] + (end[0] - start[0]) * t,
        start[1] + (end[1] - start[1]) * t
      ]);
    }

    const distanceKm =
      map.distance(start, end) / 1000;

    return {
      points,
      distanceKm,
      durationMin: Math.max(
        1,
        Math.ceil(distanceKm / 30 * 60)
      ),
      isDemo: true
    };
  }

  function stopMovement() {
    if (animationFrame !== null) {
      cancelAnimationFrame(animationFrame);
      animationFrame = null;
    }
  }

  function clearRoute() {
    if (!map) return;

    stopMovement();

    [
      routeLayer,
      pickupMarker,
      destinationMarker,
      carMarker
    ].forEach(layer => {
      if (layer) map.removeLayer(layer);
    });

    routeLayer = null;
    pickupMarker = null;
    destinationMarker = null;
    carMarker = null;
    routePoints = [];
    lastRoute = null;
  }

  function drawRoute(start, end, route) {
    clearRoute();

    routePoints = route.points;
    lastRoute = route;

    routeLayer = L.polyline(route.points, {
      color: "#f5c400",
      weight: 6,
      opacity: 0.95
    }).addTo(map);

    pickupMarker = L.marker(start)
      .addTo(map)
      .bindPopup("Точка А — отправление");

    destinationMarker = L.marker(end)
      .addTo(map)
      .bindPopup("Точка Б — прибытие");

    map.fitBounds(routeLayer.getBounds(), {
      padding: [35, 35]
    });

    setTimeout(() => map.invalidateSize(), 200);
  }

  async function buildRoute(fromAddress, toAddress) {
    init();

    if (!map) {
      throw new Error("Карта не загрузилась");
    }

    const start = await findAddress(fromAddress);
    const end = await findAddress(toAddress);

    let route;

    try {
      route = await getRoadRoute(start, end);
    } catch (error) {
      console.warn(
        "Дорожный маршрут недоступен. Используем демо-маршрут:",
        error
      );

      route = makeDemoRoute(start, end);
    }

    drawRoute(start, end, route);

    return route;
  }

  function showCar(position) {
    if (!map || !routePoints.length) return;

    const point = routePoints[position];

    if (!carMarker) {
      carMarker = L.marker(point, {
        icon: L.divIcon({
          className: "taxi-map-car",
          html: '<div style="font-size:29px">🚕</div>',
          iconSize: [36, 36],
          iconAnchor: [18, 18]
        }),
        zIndexOffset: 1000
      }).addTo(map);
    } else {
      carMarker.setLatLng(point);
    }
  }

  function moveCar(options = {}) {
    stopMovement();

    if (routePoints.length < 2) return;

    const duration = options.duration || 15000;
    const startTime = performance.now();

    currentPosition = 0;

    function animate(now) {
      const progress = Math.min(
        (now - startTime) / duration,
        1
      );

      const index = Math.min(
        Math.floor(progress * (routePoints.length - 1)),
        routePoints.length - 1
      );

      if (index !== currentPosition || progress === 0) {
        currentPosition = index;
        showCar(index);
      }

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      } else {
        animationFrame = null;
        showCar(routePoints.length - 1);
      }
    }

    animationFrame = requestAnimationFrame(animate);
  }

  function setCarAtStart() {
    if (!routePoints.length) return;

    currentPosition = 0;
    showCar(0);
  }

  function setCarAtEnd() {
    if (!routePoints.length) return;

    currentPosition = routePoints.length - 1;
    showCar(currentPosition);
  }

  function resize() {
    if (map) {
      setTimeout(() => map.invalidateSize(), 200);
    }
  }

  function getMap() {
    return map;
  }

  function getLastRoute() {
    return lastRoute;
  }

  return {
    init,
    buildRoute,
    moveCar,
    stopMovement,
    setCarAtStart,
    setCarAtEnd,
    clearRoute,
    resize,
    getMap,
    getLastRoute
  };
})();

window.TaxiMap = TaxiMap;
