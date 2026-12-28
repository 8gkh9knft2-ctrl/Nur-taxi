
/* NUR TAXI — система заказов */

const TaxiOrders = (() => {
  const STORAGE_KEY = "nur_taxi_orders_v1";
  const ACTIVE_KEY = "nur_taxi_active_driver_order";

  function getAll() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch {
      return [];
    }
  }

  function saveAll(orders) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
    window.dispatchEvent(new Event("nurTaxiOrdersChanged"));
  }

  function create(data) {
    const orders = getAll();

    const order = {
      id: "NT-" + Date.now().toString().slice(-8),
      from: data.from,
      to: data.to,
      tariff: data.tariff,
      price: Number(data.price),
      payment: data.payment,
      status: "new",
      driver: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    orders.unshift(order);
    saveAll(orders);

    return order;
  }

  function getById(id) {
    return getAll().find(order => order.id === id) || null;
  }

  function update(id, changes) {
    const orders = getAll();
    const index = orders.findIndex(order => order.id === id);

    if (index === -1) return null;

    orders[index] = {
      ...orders[index],
      ...changes,
      updatedAt: new Date().toISOString()
    };

    saveAll(orders);
    return orders[index];
  }

  function accept(id) {
    const order = getById(id);

    if (!order || order.status !== "new") return null;

    const accepted = update(id, {
      status: "accepted",
      driver: {
        name: "Азамат С.",
        car: "Hyundai Accent",
        plate: "777 NUR 12",
        rating: 4.9
      }
    });

    if (accepted) {
      localStorage.setItem(ACTIVE_KEY, id);
    }

    return accepted;
  }

  function setStatus(id, status) {
    const allowed = [
      "new",
      "accepted",
      "arrived",
      "in_trip",
      "completed",
      "cancelled"
    ];

    if (!allowed.includes(status)) return null;

    const order = getById(id);
    if (!order) return null;

    if (order.status === "completed" || order.status === "cancelled") {
      return null;
    }

    return update(id, { status });
  }

  function getActiveDriverOrder() {
    const id = localStorage.getItem(ACTIVE_KEY);
    return id ? getById(id) : null;
  }

  function clearDriverOrder() {
    localStorage.removeItem(ACTIVE_KEY);
  }

  function cancel(id) {
    const result = setStatus(id, "cancelled");

    if (result && localStorage.getItem(ACTIVE_KEY) === id) {
      clearDriverOrder();
    }

    return result;
  }

  function getStats() {
    const orders = getAll();

    return {
      total: orders.length,
      active: orders.filter(o =>
        ["new", "accepted", "arrived", "in_trip"].includes(o.status)
      ).length,
      completed: orders.filter(o => o.status === "completed").length,
      cancelled: orders.filter(o => o.status === "cancelled").length
    };
  }

  function clearHistory() {
    localStorage.removeItem(STORAGE_KEY);
    clearDriverOrder();
    window.dispatchEvent(new Event("nurTaxiOrdersChanged"));
  }

  return {
    getAll,
    getById,
    create,
    update,
    accept,
    setStatus,
    cancel,
    getActiveDriverOrder,
    clearDriverOrder,
    getStats,
    clearHistory
  };
})();
