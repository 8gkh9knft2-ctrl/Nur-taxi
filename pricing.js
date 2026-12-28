const TARIFFS = {
  economy: { label: "Эконом", base: 700, perKm: 110, multiplier: 1 },
  comfort: { label: "Комфорт", base: 1100, perKm: 145, multiplier: 1 },
  business: { label: "Бизнес", base: 1800, perKm: 190, multiplier: 1 }
};
let selectedTariff = "economy";

function calculatePrice(key = selectedTariff) {
  const tariff = TARIFFS[key];
  const km = routeKm || 0;
  return Math.round((tariff.base + km * tariff.perKm) / 50) * 50;
}

function updatePrices() {
  Object.keys(TARIFFS).forEach(key => {
    const price = calculatePrice(key);
    const target = document.getElementById(key + "Price");
    if (target) target.textContent = routeKm ? price.toLocaleString("ru-RU") + " ₸" : "от " + TARIFFS[key].base.toLocaleString("ru-RU") + " ₸";
  });
  document.getElementById("totalPrice").textContent =
    calculatePrice().toLocaleString("ru-RU") + " ₸";
}

function chooseTariff(key) {
  if (!TARIFFS[key]) return;
  selectedTariff = key;
  document.querySelectorAll(".tariff-card").forEach(card =>
    card.classList.toggle("selected", card.dataset.tariff === key)
  );
  updatePrices();
}
