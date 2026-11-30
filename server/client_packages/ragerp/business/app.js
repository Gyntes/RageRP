(function () {
  const nameElement = document.getElementById('business-name');
  const subtitleElement = document.getElementById('business-subtitle');
  const summaryElement = document.getElementById('business-summary');
  const financeElement = document.getElementById('business-finance');
  const fuelStationElement = document.getElementById('business-fuel-station');
  const productsSectionElement = document.getElementById('business-products-section');
  const productsElement = document.getElementById('business-products');
  const statisticsElement = document.getElementById('business-statistics');
  const noticeElement = document.getElementById('business-notice');
  let state = null;
  let noticeTimer = null;

  function formatMoney(amount) {
    return `${Math.trunc(Number(amount) || 0).toLocaleString('ru-RU')} ₽`;
  }

  function send(action, payload) {
    if (typeof mp === 'undefined' || !mp || typeof mp.trigger !== 'function') {
      setNotice('Это окно доступно только на игровом сервере.');
      return;
    }
    mp.trigger('ragerp:business:action', action, JSON.stringify(payload || {}));
  }

  function setNotice(text) {
    noticeElement.textContent = String(text || '');
    if (noticeTimer !== null) window.clearTimeout(noticeTimer);
    if (noticeElement.textContent) {
      noticeTimer = window.setTimeout(function () {
        noticeTimer = null;
        noticeElement.textContent = '';
      }, 3500);
    }
  }

  function makeField(labelText, type, value, min, max) {
    const label = document.createElement('label');
    label.className = 'field';
    const title = document.createElement('span');
    title.textContent = labelText;
    const input = document.createElement('input');
    input.type = type;
    input.value = String(value);
    if (min !== undefined) input.min = String(min);
    if (max !== undefined) input.max = String(max);
    input.step = '1';
    label.append(title, input);
    return { label, input };
  }

  function makePaymentSelect() {
    const label = document.createElement('label');
    label.className = 'field';
    const title = document.createElement('span');
    title.textContent = 'Оплата';
    const select = document.createElement('select');
    select.innerHTML = '<option value="cash">Наличные</option><option value="bank">Банк</option>';
    label.append(title, select);
    return { label, select };
  }

  function makeButton(text, handler, primary) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `button${primary ? ' primary' : ''}`;
    button.textContent = text;
    button.addEventListener('click', handler);
    return button;
  }

  function isFuelStation() {
    return state && state.business.type === 'gas-station';
  }

  function makeSummary() {
    summaryElement.replaceChildren();
    const copy = document.createElement('div');
    const heading = document.createElement('h2');
    heading.className = 'summary-title';
    heading.textContent = isFuelStation()
      ? state.business.owned ? 'Ваша АЗС' : 'АЗС'
      : state.business.owned ? 'Ваш бизнес' : 'Торговая точка';
    const detail = document.createElement('p');
    detail.className = 'summary-copy';
    detail.textContent = state.business.owned
      ? `Владелец: ${state.business.ownerName || 'вы'}`
      : state.business.ownerName
        ? `Владелец: ${state.business.ownerName}`
        : isFuelStation()
          ? 'АЗС выставлена на продажу.'
          : 'Бизнес выставлен на продажу.';
    copy.append(heading, detail);

    const price = document.createElement('strong');
    price.className = 'summary-price';
    if (state.business.owned) {
      price.textContent = `Счёт: ${formatMoney(state.business.balance)}`;
      summaryElement.append(copy, price);
      return;
    }

    price.textContent = formatMoney(state.business.purchasePrice);
    if (state.business.canPurchase) {
      const payment = makePaymentSelect();
      const button = makeButton(isFuelStation() ? 'Купить АЗС' : 'Купить бизнес', function () {
        send('purchase', { paymentMethod: payment.select.value });
      }, true);
      const actions = document.createElement('div');
      actions.className = 'product-controls';
      actions.append(payment.label, button);
      summaryElement.append(copy, price, actions);
    } else {
      const status = document.createElement('span');
      status.className = 'product-meta';
      status.textContent = state.business.ownerName
        ? 'Бизнес уже принадлежит владельцу.'
        : `Лимит владения достигнут (${state.business.ownedCount}/${state.business.ownerLimit}).`;
      summaryElement.append(copy, price, status);
    }
  }

  function makeFinance() {
    financeElement.replaceChildren();
    financeElement.hidden = !state.business.owned;
    if (!state.business.owned) return;

    const heading = document.createElement('div');
    heading.className = 'section-heading';
    const titleBlock = document.createElement('div');
    const eyebrow = document.createElement('p');
    eyebrow.className = 'eyebrow';
    eyebrow.textContent = 'УПРАВЛЕНИЕ СЧЁТОМ';
    const title = document.createElement('h2');
    title.textContent = 'Средства бизнеса';
    titleBlock.append(eyebrow, title);
    const balance = document.createElement('strong');
    balance.className = 'balance';
    balance.textContent = formatMoney(state.business.balance);
    heading.append(titleBlock, balance);

    const grid = document.createElement('div');
    grid.className = 'finance-grid';
    ['deposit', 'withdraw'].forEach(function (action) {
      const form = document.createElement('div');
      const amount = makeField('Сумма, ₽', 'number', 100, 1, 1000000);
      const payment = makePaymentSelect();
      const button = makeButton(action === 'deposit' ? 'Внести' : 'Снять', function () {
        const value = Number(amount.input.value);
        if (!Number.isSafeInteger(value) || value < 1 || value > 1000000) {
          setNotice('Укажи целую сумму от 1 до 1 000 000 ₽.');
          return;
        }
        send(action, { amount: value, paymentMethod: payment.select.value });
      }, action === 'deposit');
      form.className = 'finance-actions';
      form.append(amount.label, payment.label, button);
      grid.appendChild(form);
    });
    financeElement.append(heading, grid);
  }

  function makeProduct(product) {
    const card = document.createElement('article');
    card.className = 'product-card';
    const details = document.createElement('div');
    const name = document.createElement('p');
    name.className = 'product-name';
    name.textContent = product.name;
    const meta = document.createElement('span');
    meta.className = 'product-meta';
    meta.textContent = `На складе: ${product.stock}`;
    details.append(name, meta);

    const price = document.createElement('div');
    price.className = 'product-price';
    price.textContent = `${formatMoney(product.price)} / шт.`;
    const controls = document.createElement('div');
    controls.className = 'product-controls';

    if (state.business.owned) {
      const setPrice = makeField('Новая цена', 'number', product.price, 1, 1000000);
      controls.append(
        setPrice.label,
        makeButton('Сохранить цену', function () {
          const value = Number(setPrice.input.value);
          if (!Number.isSafeInteger(value) || value < 1 || value > 1000000) {
            setNotice('Цена должна быть целым числом от 1 до 1 000 000 ₽.');
            return;
          }
          send('set-price', { productId: product.id, price: value });
        })
      );

      const quantity = makeField('Поставка, шт.', 'number', 10, 1, 100);
      controls.append(
        quantity.label,
        makeButton(`Заказать · ${formatMoney(product.wholesalePrice)}/шт.`, function () {
          const value = Number(quantity.input.value);
          if (!Number.isSafeInteger(value) || value < 1 || value > 100) {
            setNotice('Количество поставки должно быть от 1 до 100.');
            return;
          }
          send('order-stock', { productId: product.id, quantity: value });
        })
      );
    }

    const quantity = makeField('Купить, шт.', 'number', 1, 1, 20);
    const payment = makePaymentSelect();
    controls.append(
      quantity.label,
      payment.label,
      makeButton('Купить товар', function () {
        const value = Number(quantity.input.value);
        if (!Number.isSafeInteger(value) || value < 1 || value > 20) {
          setNotice('Можно купить от 1 до 20 единиц за операцию.');
          return;
        }
        send('buy-product', {
          productId: product.id,
          quantity: value,
          paymentMethod: payment.select.value
        });
      }, true)
    );
    card.append(details, price, controls);
    return card;
  }

  function makeStatistics() {
    statisticsElement.replaceChildren();
    statisticsElement.hidden = !state.business.owned;
    if (!state.business.owned) return;

    const title = document.createElement('h2');
    title.textContent = 'Статистика и операции';
    const stats = document.createElement('div');
    stats.className = 'stats-grid';
    const sales = document.createElement('div');
    sales.innerHTML = `<span class="product-meta">Продаж</span><strong class="stat-value">${Number(state.business.statistics.salesCount) || 0}</strong>`;
    const revenue = document.createElement('div');
    revenue.innerHTML = `<span class="product-meta">Выручка</span><strong class="stat-value">${formatMoney(state.business.statistics.salesRevenue)}</strong>`;
    stats.append(sales, revenue);

    const customers = new Map();
    state.business.transactions.forEach(function (entry) {
      if (entry.type !== 'sale' || !entry.actorStaticId) return;
      customers.set(entry.actorStaticId, (customers.get(entry.actorStaticId) || 0) + entry.amount);
    });
    const top = Array.from(customers.entries())
      .sort(function (first, second) { return second[1] - first[1]; })
      .slice(0, 5);
    if (top.length) {
      const topTitle = document.createElement('p');
      topTitle.className = 'product-name';
      topTitle.textContent = 'Клиенты за последние операции';
      const topList = document.createElement('div');
      topList.className = 'transaction-list';
      top.forEach(function (entry, index) {
        const row = document.createElement('div');
        row.className = 'transaction';
        const customer = document.createElement('span');
        customer.textContent = `${index + 1}. Статик ID ${entry[0]}`;
        const amount = document.createElement('strong');
        amount.textContent = formatMoney(entry[1]);
        row.append(customer, amount);
        topList.appendChild(row);
      });
      statisticsElement.append(title, stats, topTitle, topList);
    } else {
      statisticsElement.append(title, stats);
    }

    const recent = document.createElement('div');
    recent.className = 'transaction-list';
    state.business.transactions.slice(0, 10).forEach(function (entry) {
      const row = document.createElement('div');
      row.className = 'transaction';
      const description = document.createElement('span');
      description.textContent = entry.description;
      const amount = document.createElement('strong');
      amount.textContent = formatMoney(entry.amount);
      row.append(description, amount);
      recent.appendChild(row);
    });
    if (!state.business.transactions.length) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = 'Операций пока нет.';
      recent.appendChild(empty);
    }
    statisticsElement.appendChild(recent);
  }

  function makeFuelStation() {
    fuelStationElement.replaceChildren();
    fuelStationElement.hidden = !isFuelStation();
    productsSectionElement.hidden = isFuelStation();
    if (!isFuelStation()) return;

    const fuel = state.business.fuel;
    const heading = document.createElement('div');
    heading.className = 'section-heading';
    const titleBlock = document.createElement('div');
    const eyebrow = document.createElement('p');
    eyebrow.className = 'eyebrow';
    eyebrow.textContent = 'ЗАПАС ТОПЛИВА';
    const title = document.createElement('h2');
    title.textContent = `${Number(fuel.stockLiters).toLocaleString('ru-RU')} / ${Number(fuel.capacityLiters).toLocaleString('ru-RU')} л`;
    titleBlock.append(eyebrow, title);
    heading.append(titleBlock);

    const description = document.createElement('p');
    description.className = 'summary-copy';
    description.textContent = state.business.owned
      ? `Ручной заказ: ${fuel.orderLiters.toLocaleString('ru-RU')} л. ${formatMoney(fuel.wholesaleCost)} — топливо, ${formatMoney(fuel.truckerReward)} — оплата дальнобойщику.`
      : 'Пополнение станции выполняется владельцем через заказы бензовоза.';
    fuelStationElement.append(heading, description);
    if (!state.business.owned) return;

    const actions = document.createElement('div');
    actions.className = 'product-controls';
    const pendingLiters = fuel.pendingOrders.reduce(function (total, order) {
      return total + (order.status === 'open' || order.status === 'assigned'
        ? Number(order.liters) || 0
        : 0);
    }, 0);
    const canOrder = fuel.stockLiters + pendingLiters + fuel.orderLiters <= fuel.capacityLiters;
    const orderButton = makeButton(
      `Заказать бензовоз · ${formatMoney(fuel.orderReserve)}`,
      function () { send('order-fuel', {}); },
      true
    );
    orderButton.disabled = !canOrder || state.business.balance < fuel.orderReserve;
    actions.appendChild(orderButton);
    if (!canOrder) {
      const capacityNotice = document.createElement('span');
      capacityNotice.className = 'product-meta';
      capacityNotice.textContent = 'Нет места для новой поставки.';
      actions.appendChild(capacityNotice);
    }
    fuelStationElement.appendChild(actions);

    const orders = document.createElement('div');
    orders.className = 'transaction-list';
    fuel.pendingOrders.forEach(function (order) {
      const row = document.createElement('div');
      row.className = 'transaction';
      const label = document.createElement('span');
      label.textContent = order.status === 'assigned'
        ? `Бензовоз в пути · ${Number(order.liters).toLocaleString('ru-RU')} л`
        : `Ожидает водителя · ${Number(order.liters).toLocaleString('ru-RU')} л`;
      row.appendChild(label);
      if (order.status === 'open') {
        row.appendChild(makeButton('Отменить · вернуть резерв', function () {
          send('cancel-fuel-order', { orderId: order.orderId });
        }));
      }
      orders.appendChild(row);
    });
    if (!fuel.pendingOrders.length) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = 'Активных поставок нет.';
      orders.appendChild(empty);
    }
    fuelStationElement.appendChild(orders);
  }

  function setState(payload) {
    let value = payload;
    if (typeof value === 'string') {
      try {
        value = JSON.parse(value);
      } catch (error) {
        console.error('[RageRP businesses] Could not parse UI state:', error);
        setNotice('Не удалось загрузить данные бизнеса.');
        return;
      }
    }
    if (!value || typeof value !== 'object' || !value.business ||
        !Array.isArray(value.business.products) || !value.player) {
      console.error('[RageRP businesses] Invalid UI state received.');
      setNotice('Сервер прислал некорректные данные бизнеса.');
      return;
    }
    state = value;
    nameElement.textContent = state.business.name;
    subtitleElement.textContent = isFuelStation()
      ? state.business.owned
        ? 'Управление запасом топлива и поставками'
        : 'Покупка АЗС и управление запасом топлива'
      : state.business.owned
        ? 'Управление магазином и обслуживание покупателей'
        : 'Покупка бизнеса и ассортимент магазина';
    makeSummary();
    makeFinance();
    makeFuelStation();
    productsElement.replaceChildren();
    state.business.products.forEach(function (product) {
      productsElement.appendChild(makeProduct(product));
    });
    makeStatistics();
  }

  document.getElementById('close-business').addEventListener('click', function () {
    if (typeof mp !== 'undefined' && mp && typeof mp.trigger === 'function') {
      mp.trigger('ragerp:business:close-request');
    }
  });

  window.ragerpBusiness = { setState, setNotice };
}());
