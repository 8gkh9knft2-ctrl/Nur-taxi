
const TAXI_TARIFFS = {
  economy: { name: "Эконом", base: 700, perKm: 120 },
  comfort: { name: "Комфорт", base: 1100, perKm: 170 },
  business: { name: "Бизнес", base: 1800, perKm: 250 }
};

let selectedTariff = "economy";
let currentDistance = 0;

function calculateTaxiPrice(distance, tariff) {
  const settings = TAXI_TARIFFS[tariff];
  if (!settings) return 700;
  return Math.round(settings.base + distance * settings.perKm);
}

function formatTaxiPrice(price) {
  return Math.round(price).toLocaleString("ru-RU") + " ₸";
}

function updateTaxiPrices(distance) {
  currentDistance = distance || 0;

  Object.keys(TAXI_TARIFFS).forEach(key => {
    const element = document.getElementById(key + "Price");
    if (element) {
      element.textContent = "от " + formatTaxiPrice(
        calculateTaxiPrice(currentDistance, key)
      );
    }
  });

  const total = document.getElementById("totalPrice");
  if (total) {
    total.textContent = formatTaxiPrice(
      calculateTaxiPrice(currentDistance, selectedTariff)
    );
  }
}

function selectTaxiTariff(tariff) {
  if (!TAXI_TARIFFS[tariff]) return;
  selectedTariff = tariff;

  document.querySelectorAll(".tariff-card").forEach(card => {
    card.classList.toggle("selected", card.dataset.tariff === tariff);
  });

  updateTaxiPrices(currentDistance);
}
