function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function showInfo(title, description) {
  document.getElementById("infoTitle").textContent = title;
  document.getElementById("infoDescription").textContent = description;
  document.getElementById("infoModal").showModal();
}

function safeText(value) { return String(value || "").trim(); }

document.addEventListener("DOMContentLoaded", () => {
  initTaxiMap();
  updatePrices();

  document.getElementById("locateButton").addEventListener("click", locateUser);

  document.querySelectorAll(".tariff-card").forEach(card =>
    card.addEventListener("click", () => chooseTariff(card.dataset.tariff))
  );

  document.querySelectorAll("[data-clear]").forEach(button => {
    button.addEventListener("click", () => {
      document.getElementById(button.dataset.clear).value = "";
      document.getElementById(button.dataset.clear).focus();
    });
  });

  document.querySelectorAll(".quick-chip").forEach(button => {
    button.addEventListener("click", async () => {
      document.getElementById("toInput").value = button.dataset.destination;
      try {
        await setDestination(button.dataset.destination);
        showToast("Маршрут построен");
      } catch (error) { showToast(error.message || "Ошибка построения маршрута"); }
    });
  });

  document.getElementById("toInput").addEventListener("change", async event => {
    const address = safeText(event.target.value);
    if (!address) return;
    try {
      await setDestination(address);
      showToast("Маршрут построен");
    } catch (error) { showToast(error.message || "Адрес не найден"); }
  });

  document.getElementById("fromInput").addEventListener("change", async event => {
    const address = safeText(event.target.value);
    if (!address) return;
    try {
      const point = await geocodeAddress(address);
      setOrigin(point);
      showToast("Точка отправления обновлена");
    } catch (error) { showToast(error.message || "Адрес не найден"); }
  });

  document.getElementById("orderButton").addEventListener("click", () => {
    const from = safeText(document.getElementById("fromInput").value);
    const to = safeText(document.getElementById("toInput").value);
    if (!from || !to || !toPoint) {
      showToast("Укажите адреса и дождитесь построения маршрута");
      return;
    }
    const order = createDemoOrder(from, to);
    document.getElementById("modalDescription").textContent =
      `${order.from} → ${order.to}. ${order.tariff}, ${order.distance}, ${order.price.toLocaleString("ru-RU")} ₸. Номер ${order.id}.`;
    document.getElementById("orderModal").showModal();
  });

  document.getElementById("closeModal").addEventListener("click", () =>
    document.getElementById("orderModal").close()
  );
  document.getElementById("closeInfo").addEventListener("click", () =>
    document.getElementById("infoModal").close()
  );

  document.getElementById("profileButton").addEventListener("click", () =>
    showInfo("Профиль", "Профиль пассажира будет добавлен в следующей версии. Сейчас это демонстрационный режим без регистрации.")
  );

  document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
      button.classList.add("active");
      if (button.dataset.tab === "orders") showOrders();
      if (button.dataset.tab === "profile") showInfo("Профиль", "В следующей версии здесь появятся имя, номер телефона и настройки.");
      if (button.dataset.tab === "ride") window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  }
});
