
/* NUR TAXI — карта, маршрут и движение автомобиля */

const TaxiMap = (() => {
  let map = null;
  let routeLayer = null;
  let pickupMarker = null;
  let destinationMarker = null;
  let carMarker = null;
  let routePoints = [];
  let animationFrame = null;
  let currentPosition = 0;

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

  async function findAddress(address) {
    const response = await fetch(
      "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" +
      encodeURIComponent(address + ", Aktau, Kazakhstan")
    );

    if (!response.ok) throw new Error("Ошибка поиска адреса");

    const results = await response.json();

    if (!results.length) {
      throw new Error("Адрес не найден: " + address);
    }

    return [
      Number(results[0].lat),
      Number(results[0].lon)
    ];
  }

  async function getRoute(start, end) {
    const url =
      "https://router.project-osrm.org/route/v1/driving/" +
      start[1] + "," + start[0] + ";" +
      end[1] + "," + end[0] +
      "?overview=full&geometries=geojson";

    const response = await fetch(url);

    if (!response.ok) throw new Error("Не удалось построить маршрут");

    const data = await response.json();

    if (!data.routes || !data.routes.length) {
      throw new Error("Маршрут не найден");
    }

    const route = data.routes[0];

    return {
      points: route.geometry.coordinates.map(point => [
        point[1],
        point[0]
      ]),
      distanceKm: route.distance / 1000,
      durationMin: Math.ceil(route.duration / 60)
    };
  }

  function clearRoute() {
    if (!map) return;

    [routeLayer, pickupMarker, destinationMarker, carMarker].forEach(layer => {
      if (layer) map.removeLayer(layer);
    });

    routeLayer = null;
    pickupMarker = null;
    destinationMarker = null;
    carMarker = null;
    routePoints = [];
    stopMovement();
  }

  async function buildRoute(fromAddress, toAddress) {
    init();

    if (!map) throw new Error("Карта не загрузилась");

    const start = await findAddress(fromAddress);
    const end = await findAddress(toAddress);

    const route = await getRoute(start, end);

    clearRoute();

    routePoints = route.points;

    routeLayer = L.polyline(route.points, {
      color: "#e6b800",
      weight: 6,
      opacity: 0.9
    }).addTo(map);

    pickupMarker = L.marker(start).addTo(map)
      .bindPopup("📍 Отправление");

    destinationMarker = L.marker(end).addTo(map)
      .bindPopup("🏁 Прибытие");

    map.fitBounds(routeLayer.getBounds(), {
      padding: [30, 30]
    });

    return route;
  }

  function showCar(position) {
    if (!map || !routePoints.length) return;

    const point = routePoints[position];

    if (!carMarker) {
      carMarker = L.marker(point, {
        icon: L.divIcon({
          className: "taxi-map-car",
          html: '<div style="font-size:29px;text-shadow:0 2px 5px #fff">🚕</div>',
          iconSize: [36, 36],
          iconAnchor: [18, 18]
        }),
        zIndexOffset: 1000
      }).addTo(map);
    } else {
      carMarker.setLatLng(point);
    }

    map.panTo(point, { animate: true, duration: 0.3 });
  }

  function moveCar(options = {}) {
    stopMovement();

    if (!routePoints.length || routePoints.length < 2) return;

    const duration = options.duration || 15000;
    const startTime = performance.now();

    currentPosition = 0;

    function animate(now) {
      const progress = Math.min((now - startTime) / duration, 1);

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

  function stopMovement() {
    if (animationFrame !== null) {
      cancelAnimationFrame(animationFrame);
      animationFrame = null;
    }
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

  return {
    init,
    buildRoute,
    moveCar,
    stopMovement,
    setCarAtStart,
    setCarAtEnd,
    clearRoute,
    resize,
    getMap
  };
})();
