
const TAXI_ORDERS_KEY = "nurTaxiOrders";

function getTaxiOrders() {
  try {
    return JSON.parse(localStorage.getItem(TAXI_ORDERS_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveTaxiOrder(order) {
  const orders = getTaxiOrders();
  orders.unshift(order);
  localStorage.setItem(TAXI_ORDERS_KEY, JSON.stringify(orders));
}

function createTaxiOrder(from, to, tariff, price, distance) {
  const order = {
    id: Date.now(),
    from,
    to,
    tariff: TAXI_TARIFFS[tariff].name,
    price,
    distance,
    date: new Date().toLocaleString("ru-RU"),
    status: "Создан · демо"
  };

  saveTaxiOrder(order);
  return order;
}

function showTaxiOrders() {
  const orders = getTaxiOrders();

  const description = orders.length
    ? orders.map(order =>
        `${order.date}\n${order.from} → ${order.to}\n${order.tariff} · ${formatTaxiPrice(order.price)}`
      ).join("\n\n")
    : "У вас пока нет заказов.";

  document.getElementById("infoTitle").textContent = "Мои заказы";
  document.getElementById("infoDescription").textContent = description;
  document.getElementById("infoModal").showModal();
}
