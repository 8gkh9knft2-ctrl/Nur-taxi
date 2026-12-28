
const TaxiMap = (() => {
  const AKTAU = [43.6532, 51.1605];

  let map = null;
  let routeLayer = null;
  let fromMarker = null;
  let toMarker = null;
  let carMarker = null;
  let routeCoordinates = [];
  let animationFrame = null;

  let lastRoute = null;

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

    setTimeout(resize, 400);
  }

  function resize() {
    if (map) map.invalidateSize();
  }

  function isCoordinates(text) {
    return /^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(text);
  }

  async function findAddress(address) {
    const text = String(address).trim();

    if (isCoordinates(text)) {
      const parts = text.split(",");
      const lat = Number(parts[0]);
      const lon = Number(parts[1]);

      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 || lat > 90 ||
        lon < -180 || lon > 180
      ) {
        throw new Error("Некорректные координаты");
      }

      return [lat, lon];
    }

    if (/^актау$/i.test(text)) {
      return AKTAU;
    }

    const query = text + ", Актау, Казахстан";

    const url =
      "https://nominatim.openstreetmap.org/search?" +
      new URLSearchParams({
        format: "jsonv2",
        limit: "1",
        countrycodes: "kz",
        q: query
      });

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Поиск адресов временно недоступен");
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

  function clearRoute() {
    stopMovement();

    if (routeLayer) map.removeLayer(routeLayer);
    if (fromMarker) map.removeLayer(fromMarker);
    if (toMarker) map.removeLayer(toMarker);
    if (carMarker) map.removeLayer(carMarker);

    routeLayer = null;
    fromMarker = null;
    toMarker = null;
    carMarker = null;
    routeCoordinates = [];
    lastRoute = null;
  }

  function drawRoute(points, start, finish, isDemo) {
    clearRoute();

    routeCoordinates = points;

    fromMarker = L.marker(start)
      .addTo(map)
      .bindPopup("А — Отправление");

    toMarker = L.marker(finish)
      .addTo(map)
      .bindPopup("Б — Назначение");

    routeLayer = L.polyline(points, {
      color: "#f5c400",
      weight: 7,
      opacity: 0.95,
      lineCap: "round"
    }).addTo(map);

    map.fitBounds(routeLayer.getBounds(), {
      padding: [35, 35]
    });

    if (isDemo) {
      routeLayer.bindPopup("Демонстрационный маршрут");
    }
  }

  function makeDemoRoute(start, finish) {
    const points = [];

    const latDiff = finish[0] - start[0];
    const lonDiff = finish[1] - start[1];

    const distance = Math.sqrt(
      latDiff * latDiff + lonDiff * lonDiff
    );

    const steps = Math.max(
      20,
      Math.min(100, Math.round(distance * 10000))
    );

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;

      const curve = Math.sin(t * Math.PI) * 0.0015;

      points.push([
        start[0] + latDiff * t + curve,
        start[1] + lonDiff * t + curve
      ]);
    }

    return points;
  }

  async function getRoadRoute(start, finish) {
    const url =
      "https://router.project-osrm.org/route/v1/driving/" +
      `${start[1]},${start[0]};${finish[1]},${finish[0]}` +
      "?overview=full&geometries=geojson";

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Сервис маршрутов недоступен");
    }

    const data = await response.json();

    if (
      data.code !== "Ok" ||
      !data.routes ||
      !data.routes.length
    ) {
      throw new Error("Дорожный маршрут не найден");
    }

    const route = data.routes[0];

    return {
      points: route.geometry.coordinates.map(point => [
        point[1],
        point[0]
      ]),
      distanceKm: route.distance / 1000,
      durationMin: route.duration / 60
    };
  }

  async function buildRoute(from, to) {
    if (!map) init();

    const start = await findAddress(from);
    const finish = await findAddress(to);

    let result;
    let demo = false;

    try {
      result = await getRoadRoute(start, finish);
    } catch (error) {
      console.warn("OSRM:", error);

      demo = true;

      const points = makeDemoRoute(start, finish);

      let distance = 0;

      for (let i = 1; i < points.length; i++) {
        distance += map.distance(
          points[i - 1],
          points[i]
        );
      }

      result = {
        points,
        distanceKm: distance / 1000,
        durationMin: distance / 1000 / 30 * 60
      };
    }

    drawRoute(
      result.points,
      start,
      finish,
      demo
    );

    lastRoute = {
      ...result,
      isDemo: demo
    };

    return lastRoute;
  }

  function setCarAtStart() {
    if (!map || !routeCoordinates.length) return;

    if (carMarker) map.removeLayer(carMarker);

    carMarker = L.marker(routeCoordinates[0], {
      icon: L.divIcon({
        className: "taxi-car-icon",
        html: '<div style="font-size:30px">🚕</div>',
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
      const progress = Math.min(
        (now - started) / duration,
        1
      );

      const index = Math.min(
        Math.floor(
          progress * (routeCoordinates.length - 1)
        ),
        routeCoordinates.length - 1
      );

      if (carMarker) {
        carMarker.setLatLng(routeCoordinates[index]);
      }

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      } else {
        animationFrame = null;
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

  function getMap() {
    return map;
  }

  function getLastRoute() {
    return lastRoute;
  }

  return {
    init,
    resize,
    buildRoute,
    findAddress,
    moveCar,
    stopMovement,
    setCarAtStart,
    setCarAtEnd,
    clearRoute,
    getMap,
    getLastRoute
  };
})();

window.TaxiMap = TaxiMap;
