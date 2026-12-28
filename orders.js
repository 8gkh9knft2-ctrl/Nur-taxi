const ORDER_STORAGE_KEY = "taxi_demo_orders_v01";

function getOrders() {
  try { return JSON.parse(localStorage.getItem(ORDER_STORAGE_KEY) || "[]"); }
  catch { return []; }
}

function saveOrder(order) {
  const orders = getOrders();
  orders.unshift(order);
  localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(orders.slice(0, 30)));
}

function createDemoOrder(from, to) {
  const order = {
    id: "TX-" + Date.now().toString().slice(-7),
    from, to,
    tariff: TARIFFS[selectedTariff].label,
    price: calculatePrice(),
    distance: routeKm ? routeKm.toFixed(1) + " км" : "не рассчитано",
    status: "Ожидание водителя (демо)",
    createdAt: new Date().toLocaleString("ru-RU")
  };
  saveOrder(order);
  return order;
}

function showOrders() {
  const orders = getOrders();
  if (!orders.length) {
    showInfo("Мои заказы", "Здесь будут отображаться ваши демонстрационные поездки. Пока заказов нет.");
    return;
  }
  const latest = orders.slice(0, 5).map(o =>
    `${o.id} · ${o.createdAt}\n${o.from} → ${o.to}\n${o.tariff} · ${o.price.toLocaleString("ru-RU")} ₸`
  ).join("\n\n");
  showInfo("История поездок", latest);
}
