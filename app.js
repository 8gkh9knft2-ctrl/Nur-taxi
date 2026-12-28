
const TaxiApp = (() => {
  const $ = id => document.getElementById(id);

  let selectedTariff = "economy";
  let currentOrderId = null;
  let toastTimer;

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;",
      '"': "&quot;", "'": "&#039;"
    })[c]);
  }

  function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 3000);
  }

  window.showToast = showToast;

  function statusText(status) {
    return ({
      new: "Ищем водителя",
      accepted: "Водитель принял заказ",
      arrived: "Водитель на месте",
      in_trip: "Поездка началась",
      completed: "Поездка завершена",
      cancelled: "Заказ отменён"
    })[status] || "Неизвестный статус";
  }

  function getCurrentOrder() {
    const orders = TaxiOrders.getAll();

    if (currentOrderId) {
      const saved = orders.find(o => o.id === currentOrderId);
      if (saved) return saved;
    }

    return orders.find(o =>
      ["new", "accepted", "arrived", "in_trip"].includes(o.status)
    ) || null;
  }

  function renderPassenger() {
    const order = getCurrentOrder();

    if (!order) {
      $("passengerStatus").textContent = "Нет активного заказа";
      $("passengerTrip").innerHTML = "";
      $("cancelOrderBtn").classList.add("hidden");
      return;
    }

    currentOrderId = order.id;

    const driver = order.driver;

    $("passengerStatus").textContent = statusText(order.status);

    $("passengerTrip").innerHTML = `
      <p><b>Номер заказа:</b> ${escapeHTML(order.id)}</p>
      <p><b>Откуда:</b> ${escapeHTML(order.from)}</p>
      <p><b>Куда:</b> ${escapeHTML(order.to)}</p>
      <p><b>Тариф:</b> ${escapeHTML(order.tariff)}</p>
      <p><b>Стоимость:</b> ${Number(order.price).toLocaleString("ru-RU")} ₸</p>
      <p><b>Оплата:</b> ${escapeHTML(order.payment)}</p>
      ${driver ? `
        <p><b>Водитель:</b> ${escapeHTML(driver.name)}</p>
        <p><b>Автомобиль:</b> ${escapeHTML(driver.car)}</p>
        <p><b>Госномер:</b> ${escapeHTML(driver.plate)}</p>
      ` : ""}
    `;

    $("cancelOrderBtn").classList.toggle(
      "hidden",
      !["new", "accepted"].includes(order.status)
    );
  }

  function renderHistory() {
    const orders = TaxiOrders.getAll();
    const container = $("passengerHistory");

    if (!orders.length) {
      container.textContent = "История поездок пуста";
      return;
    }

    container.innerHTML = orders.map(order => `
      <div class="history-item">
        <b>${escapeHTML(order.from)} → ${escapeHTML(order.to)}</b>
        <p>${Number(order.price).toLocaleString("ru-RU")} ₸</p>
        <small>${statusText(order.status)}</small>
      </div>
    `).join("");
  }

  function updatePrice() {
    const tariff = TaxiPricing.getTariff(selectedTariff);
    const price = TaxiPricing.calculate(selectedTariff, 0);

    $("passengerPrice").textContent =
      Number(price).toLocaleString("ru-RU") + " ₸";

    document.querySelectorAll("[data-tariff]").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.tariff === selectedTariff
      );
    });
  }

  function setupTariffs() {
    document.querySelectorAll("[data-tariff]").forEach(button => {
      button.addEventListener("click", () => {
        selectedTariff = button.dataset.tariff;
        updatePrice();

        const tariff = TaxiPricing.getTariff(selectedTariff);
        showToast("Выбран тариф: " + tariff.name);
      });
    });
  }

  async function createOrder() {
    const from = $("fromAddress").value.trim();
    const to = $("toAddress").value.trim();

    if (!from || !to) {
      showToast("Укажите оба адреса");
      return;
    }

    if (from.toLowerCase() === to.toLowerCase()) {
      showToast("Адреса должны отличаться");
      return;
    }

    const button = $("createOrderBtn");
    button.disabled = true;
    button.textContent = "Создаём заказ...";

    try {
      let distance = 0;

      try {
        const route = await TaxiMap.buildRoute(from, to);
        distance = route.distanceKm || 0;
      } catch (error) {
        console.warn("Маршрут недоступен:", error);
      }

      const price = TaxiPricing.calculate(
        selectedTariff,
        distance
      );

      const order = TaxiOrders.create({
        from,
        to,
        tariff: TaxiPricing.getTariff(selectedTariff).name,
        price,
        payment: $("paymentMethod").value
      });

      currentOrderId = order.id;

      renderPassenger();
      renderHistory();

      if (distance > 0) {
        showToast("Заказ создан! Маршрут построен.");
      } else {
        showToast("Заказ создан. Не удалось загрузить маршрут.");
      }
    } catch (error) {
      console.error(error);
      showToast("Ошибка создания заказа");
    } finally {
      button.disabled = false;
      button.textContent = "Заказать такси";
    }
  }

  function cancelOrder() {
    const order = getCurrentOrder();
    if (!order) return;

    if (!confirm("Отменить заказ?")) return;

    TaxiOrders.cancel(order.id);
    currentOrderId = null;

    TaxiMap.stopMovement();
    TaxiMap.clearRoute();

    renderPassenger();
    renderHistory();
    showToast("Заказ отменён");
  }

  function openProfile() {
    const orders = TaxiOrders.getAll();
    const completed = orders.filter(o => o.status === "completed").length;
    const name = localStorage.getItem("nur_taxi_passenger_name") || "Пассажир";

    const oldModal = $("profileModal");
    if (oldModal) oldModal.remove();

    const modal = document.createElement("div");
    modal.id = "profileModal";

    modal.innerHTML = `
      <div class="profile-overlay">
        <div class="profile-card">
          <button class="profile-close" id="closeProfile">✕</button>
          <div class="profile-avatar">👤</div>
          <h2>Мой профиль</h2>
          <label for="profileName">Ваше имя</label>
          <input id="profileName" value="${escapeHTML(name)}"
            placeholder="Введите имя">
          <div class="profile-stats">
            <div>
              <b>${orders.length}</b>
              <span>Заказов</span>
            </div>
            <div>
              <b>${completed}</b>
              <span>Завершено</span>
            </div>
          </div>
          <button class="primary" id="saveProfile">Сохранить</button>
          <p class="profile-note">NUR TAXI · Профиль пассажира</p>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    $("closeProfile").onclick = () => modal.remove();

    modal.querySelector(".profile-overlay").onclick = event => {
      if (event.target.classList.contains("profile-overlay")) {
        modal.remove();
      }
    };

    $("saveProfile").onclick = () => {
      const newName = $("profileName").value.trim();

      if (!newName) {
        showToast("Введите имя");
        return;
      }

      localStorage.setItem("nur_taxi_passenger_name", newName);
      modal.remove();
      showToast("Профиль сохранён");
    };
  }

  function setupLocation() {
    $("myLocationBtn").addEventListener("click", () => {
      if (!navigator.geolocation) {
        showToast("Геолокация недоступна");
        return;
      }

      showToast("Определяем местоположение...");

      navigator.geolocation.getCurrentPosition(
        position => {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;

          $("fromAddress").value =
            `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

          if (TaxiMap.getMap()) {
            TaxiMap.getMap().setView([lat, lon], 16);
          }

          showToast("Координаты получены");
        },
        () => showToast("Разрешите доступ к геолокации"),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  }

  function init() {
    TaxiMap.init();

    setupTariffs();
    setupLocation();

    $("profileBtn").addEventListener("click", openProfile);
    $("createOrderBtn").addEventListener("click", createOrder);
    $("cancelOrderBtn").addEventListener("click", cancelOrder);

    window.addEventListener("nurTaxiOrdersChanged", () => {
      renderPassenger();
      renderHistory();
    });

    renderPassenger();
    renderHistory();
    updatePrice();

    setTimeout(() => TaxiMap.resize(), 500);
  }

  return { init };
})();

window.TaxiApp = TaxiApp;

document.addEventListener("DOMContentLoaded", TaxiApp.init);
