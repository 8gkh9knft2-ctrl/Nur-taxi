
/* NUR TAXI — тарифы и расчёт стоимости */

const TaxiPricing = (() => {

  const tariffs = {
    economy: {
      id: "economy",
      name: "Эконом",
      icon: "🚕",
      basePrice: 500,
      pricePerKm: 100,
      minimum: 700,
      description: "Выгодная поездка"
    },

    comfort: {
      id: "comfort",
      name: "Комфорт",
      icon: "🚙",
      basePrice: 800,
      pricePerKm: 150,
      minimum: 1100,
      description: "Больше комфорта"
    },

    business: {
      id: "business",
      name: "Бизнес",
      icon: "🚘",
      basePrice: 1300,
      pricePerKm: 220,
      minimum: 1800,
      description: "Премиальный класс"
    },

    van: {
      id: "van",
      name: "Минивэн",
      icon: "🚐",
      basePrice: 1600,
      pricePerKm: 260,
      minimum: 2200,
      description: "Для большой компании"
    }
  };

  function getTariffs() {
    return tariffs;
  }

  function getTariff(id) {
    return tariffs[id] || tariffs.economy;
  }

  function calculate(id, distanceKm) {
    const tariff = getTariff(id);
    const distance = Math.max(0, Number(distanceKm) || 0);

    const calculated =
      tariff.basePrice + distance * tariff.pricePerKm;

    return Math.round(
      Math.max(tariff.minimum, calculated) / 10
    ) * 10;
  }

  function formatPrice(price) {
    return Number(price).toLocaleString("ru-RU") + " ₸";
  }

  function estimateDuration(distanceKm) {
    const distance = Math.max(0, Number(distanceKm) || 0);
    return Math.max(4, Math.ceil(distance * 2.5));
  }

  return {
    getTariffs,
    getTariff,
    calculate,
    formatPrice,
    estimateDuration
  };

})();
