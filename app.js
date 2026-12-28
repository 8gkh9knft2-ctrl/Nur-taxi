
function showTaxiToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(window.taxiToastTimer);
  window.taxiToastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

function openTaxiInfo(title, description) {
  document.getElementById("infoTitle").textContent = title;
  document.getElementById("infoDescription").textContent = description;
  document.getElementById("infoModal").showModal();
}

document.addEventListener("DOMContentLoaded", () => {
  const fromInput = document.getElementById("fromInput");
  const toInput = document.getElementById("toInput");
  const orderButton = document.getElementById("orderButton");

  document.querySelectorAll(".tariff-card").forEach(card => {
    card.addEventListener("click", () => {
      selectTaxiTariff(card.dataset.tariff);
    });
  });

  document.querySelectorAll("[data-clear]").forEach(button => {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.clear);
      input.value = "";
      input.focus();
    });
  });

  document.querySelectorAll("[data-destination]").forEach(button => {
    button.addEventListener("click", () => {
      toInput.value = button.dataset.destination;
      showTaxiToast("Адрес назначения выбран");
    });
  });

  document.getElementById("locateButton").addEventListener("click", () => {
    locateTaxiUser();
  });

  document.getElementById("profileButton").addEventListener("click", () => {
    openTaxiInfo(
      "Профиль",
      "Добро пожаловать в NUR TAXI!\n\nГород: Актау\nВерсия: Demo 0.1\n\nЭто демонстрационный профиль."
    );
  });

  document.getElementById("closeModal").addEventListener("click", () => {
    document.getElementById("orderModal").close();
  });

  document.getElementById("closeInfo").addEventListener("click", () => {
    document.getElementById("infoModal").close();
  });

  document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".nav-item").forEach(item => {
        item.classList.remove("active");
      });

      button.classList.add("active");

      if (button.dataset.tab === "orders") {
        showTaxiOrders();
      }

      if (button.dataset.tab === "profile") {
        openTaxiInfo(
          "Профиль",
          "NUR TAXI\nГород: Актау\nВерсия: Demo 0.1"
        );
      }

      if (button.dataset.tab === "ride") {
        document.querySelector(".booking-panel").scrollIntoView({
          behavior: "smooth"
        });
      }
    });
  });

  orderButton.addEventListener("click", async () => {
    const from = fromInput.value.trim();
    const to = toInput.value.trim();

    if (!from || !to) {
      showTaxiToast("Укажи адрес отправления и назначения");
      return;
    }

    if (from.toLowerCase() === to.toLowerCase()) {
      showTaxiToast("Адреса отправления и назначения совпадают");
      return;
    }

    orderButton.disabled = true;
    orderButton.textContent = "Строим маршрут...";

    try {
      const route = await buildTaxiRoute(from, to);

      const price = calculateTaxiPrice(
        route.distance,
        selectedTariff
      );

      updateTaxiPrices(route.distance);

      const order = createTaxiOrder(
        from,
        to,
        selectedTariff,
        price,
        route.distance.toFixed(1)
      );

      document.getElementById("modalDescription").textContent =
        `${order.from} → ${order.to}. ` +
        `${order.tariff}. Расстояние: ${route.distance.toFixed(1)} км. ` +
        `Стоимость: ${formatTaxiPrice(price)}.`;

      document.getElementById("orderModal").showModal();

    } catch (error) {
      showTaxiToast(error.message || "Не удалось построить маршрут");
    } finally {
      orderButton.disabled = false;
      orderButton.innerHTML = 'Заказать такси <span>→</span>';
    }
  });

  updateTaxiPrices(0);
});
