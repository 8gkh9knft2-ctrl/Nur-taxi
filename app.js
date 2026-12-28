
const TaxiApp = (() => {
  const $ = id => document.getElementById(id);

  let selectedTariff = "economy";
  let currentOrderId = null;
  let toastTimer = null;

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function showToast(message) {
    const toast = $("toast");
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 3000);
  }

  window.showToast = showToast;

  function statusText(status) {
    const statuses = {
      new: "Ищем водителя",
      accepted: "Водитель принял заказ",
      arrived: "Водитель ожидает вас",
      in_trip: "Вы едете",
      completed: "Поездка завершена",
      cancelled: "Заказ отменён"
    };

    return statuses[status] || "Статус неизвестен";
  }

  function getCurrentOrder() {
    const orders = TaxiOrders.getAll();

    if (currentOrderId) {
      const found = orders.find(order => order.id === currentOrderId);
      if (found) return found;
    }

    return orders.find(order =>
      ["new", "accepted", "arrived", "in_trip"].includes(order.status)
    ) || null;
  }

  function renderPassenger() {
    const order = getCurrentOrder();
    const status = $("passengerStatus");
    const trip = $("passengerTrip");
    const cancel = $("cancelOrderBtn");

    if (!order) {
      status.textContent = "Нет активного заказа";
      trip.innerHTML = "";
      cancel.classList.add("hidden");
      return;
    }

    currentOrderId = order.id;

    status.textContent = statusText(order.status);

    trip.innerHTML = `
      <p><b>Откуда:</b> ${escapeHTML(order.from)}</p>
      <p><b>Куда:</b> ${escapeHTML(order.to)}</p>
      <p><b>Тариф:</b> ${escapeHTML(order.tariff)}</p>
      <p><b>Стоимость:</b> ${escapeHTML(order.price)} ₸</p>
      <p><b>Оплата:</b> ${escapeHTML(order.payment)}</p>
      ${order.driver ? `<p><b>Водитель:</b> ${escapeHTML(order.driver)}</p>` : ""}
      ${order.car ? `<p><b>Автомобиль:</b> ${escapeHTML(order.car)}</p>` : ""}
      ${order.plate ? `<p><b>Номер:</b> ${escapeHTML(order.plate)}</p>` : ""}
    `;

    if (["new", "accepted"].includes(order.status)) {
      cancel.classList.remove("hidden");
    } else {
      cancel.classList.add("hidden");
    }
  }

  function renderHistory() {
    const container = $("passengerHistory");
    const orders = TaxiOrders.getAll();

    if (!orders.length) {
      container.textContent = "Пока поездок нет";
      return;
    }

    container.innerHTML = orders.map(order => `
      <div class="history-item">
        <b>${escapeHTML(order.from)} → ${escapeHTML(order.to)}</b>
        <p>${escapeHTML(order.price)} ₸</p>
        <small>${statusText(order.status)}</small>
      </div>
    `).join("");
  }

  function updatePrice() {
    const from = $("fromAddress").value.trim();
    const to = $("toAddress").value.trim();

    const price = TaxiPricing.calculate(
      selectedTariff,
      from,
      to
    );

    $("passengerPrice").textContent =
      TaxiPricing.formatPrice(price) + " ₸";
  }

  function setupTariffs() {
    document.querySelectorAll("[data-tariff]").forEach(button => {
      button.addEventListener("click", () => {
        selectedTariff = button.dataset.tariff;

        document.querySelectorAll("[data-tariff]").forEach(item => {
          item.classList.toggle("active", item === button);
        });

        updatePrice();
      });
    });
  }

  async function createOrder() {
    const from = $("fromAddress").value.trim();
    const to = $("toAddress").value.trim();

    if (!from || !to) {
      showToast("Введите адрес отправления и назначения");
      return;
    }

    if (from.toLowerCase() === to.toLowerCase()) {
      showToast("Адреса должны отличаться");
      return;
    }

    const button = $("createOrderBtn");
    button.disabled = true;
    button.textContent = "Создаём заказ...";

    let route = null;

    try {
      route = await TaxiMap.buildRoute(from, to);
    } catch (error) {
      console.warn("Маршрут не построен:", error);
    }

    const price = route && route.distanceKm
      ? TaxiPricing.calculate(selectedTariff, route.distanceKm)
      : TaxiPricing.calculate(selectedTariff, from, to);

    const order = TaxiOrders.create({
      from,
      to,
      tariff: selectedTariff,
      price,
      payment: $("paymentMethod").value
    });

    currentOrderId = order.id;

    renderPassenger();
    renderHistory();

    if (route) {
      showToast("Заказ создан! Ищем водителя.");
    } else {
      showToast("Заказ создан. Маршрут карты не загрузился.");
    }

    button.disabled = false;
    button.textContent = "Заказать такси";
  }

  function cancelOrder() {
    const order = getCurrentOrder();

    if (!order) return;

    if (!confirm("Вы действительно хотите отменить заказ?")) return;

    TaxiOrders.cancel(order.id);
    currentOrderId = null;

    TaxiMap.stopMovement();
    TaxiMap.clearRoute();

    renderPassenger();
    renderHistory();
    showToast("Заказ отменён");
  }

  function setupProfile() {
    $("profileBtn").addEventListener("click", () => {
      const orders = TaxiOrders.getAll();
      const completed = orders.filter(o => o.status === "completed").length;

      alert(
        "ПРОФИЛЬ ПАССАЖИРА\n\n" +
        "NUR TAXI\n" +
        "Завершённых поездок: " + completed + "\n\n" +
        "Демо-профиль"
      );
    });
  }

  function setupLocation() {
    $("myLocationBtn").addEventListener("click", () => {
      if (!navigator.geolocation) {
        showToast("Геолокация не поддерживается");
        return;
      }

      showToast("Определяем местоположение...");

      navigator.geolocation.getCurrentPosition(
        position => {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;

          $("fromAddress").value =
            `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

          if (window.TaxiMap && TaxiMap.getMap()) {
            TaxiMap.getMap().setView([lat, lon], 16);
          }

          updatePrice();
          showToast("Местоположение определено");
        },
        () => showToast("Не удалось определить местоположение"),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  }

  function startCarMovement() {
    TaxiMap.setCarAtStart();
    TaxiMap.moveCar({ duration: 15000 });
  }

  function stopCarMovement() {
    TaxiMap.stopMovement();
  }

  function init() {
    TaxiMap.init();

    setupTariffs();
    setupProfile();
    setupLocation();

    $("createOrderBtn").addEventListener("click", createOrder);
    $("cancelOrderBtn").addEventListener("click", cancelOrder);

    $("fromAddress").addEventListener("input", updatePrice);
    $("toAddress").addEventListener("input", updatePrice);

    window.addEventListener("nurTaxiOrdersChanged", () => {
      renderPassenger();
      renderHistory();
    });

    renderPassenger();
    renderHistory();
    updatePrice();

    setTimeout(() => TaxiMap.resize(), 300);
  }

  return {
    init,
    renderPassenger,
    renderHistory,
    startCarMovement,
    stopCarMovement
  };
})();

window.TaxiApp = TaxiApp;

document.addEventListener("DOMContentLoaded", TaxiApp.init);
