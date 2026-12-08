import { useEffect, useState } from "react";
import rawMockData from "./data/mockData.json";
import { loadFromStorage, saveToStorage } from "./services/storage";
import { enrichProduct } from "./utils/catalogLogic";
import ProductCard from "./components/ProductCard";
import ProductDetailView from "./components/ProductDetailView";
import OrdersView from "./components/OrdersView";

// Выберите ваш вариант: "variantA" (обувь) или "variantB" (спортинвентарь)
const ACTIVE_VARIANT = "variantA";
const STORAGE_KEY = `pr_de_state_${ACTIVE_VARIANT}`;

const initialDataset = rawMockData[ACTIVE_VARIANT];
const COMPANY_NAME = initialDataset.companyName;

const PAGE_TITLES = {
  catalog: `${COMPANY_NAME} — ${initialDataset.catalogTitle}`,
  detail: `${COMPANY_NAME} — Карточка товара`,
  login: `${COMPANY_NAME} — Авторизация`,
  orders: `${COMPANY_NAME} — Управление заказами`,
};

const NOTICE_ICONS = {
  error: "⛔",
  warning: "⚠️",
  info: "ℹ️",
};

function adjustVariantQuantities(productsList, itemsList, deltaSign) {
  const deltaByVariantId = new Map();

  itemsList.forEach((item) => {
    const prev = deltaByVariantId.get(item.variant_id) || 0;
    deltaByVariantId.set(item.variant_id, prev + Number(item.quantity || 0));
  });

  return productsList.map((product) => ({
    ...product,
    variants: product.variants.map((variant) => {
      const changeQty = deltaByVariantId.get(variant.id) || 0;
      if (changeQty === 0) {
        return variant;
      }
      const nextQty = Math.max(
        0,
        Number(variant.quantity) + deltaSign * changeQty
      );
      return {
        ...variant,
        quantity: nextQty,
      };
    }),
  }));
}

export default function App() {
  const [initialState] = useState(() =>
    loadFromStorage(STORAGE_KEY, {
      products: initialDataset.products,
      orders: initialDataset.orders,
    })
  );

  const [products, setProducts] = useState(initialState.products);
  const [orders, setOrders] = useState(initialState.orders);
  const users = initialDataset.users;
  const categories = initialDataset.categories;

  const [user, setUser] = useState(null);
  const [loginInput, setLoginInput] = useState("");

  const [screen, setScreen] = useState("catalog");
  const [prevScreen, setPrevScreen] = useState("catalog");
  const [selectedProductId, setSelectedProductId] = useState(null);

  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [sortBy, setSortBy] = useState("");

  const [draftItems, setDraftItems] = useState([]);
  const [targetClient, setTargetClient] = useState(null);

  const [notice, setNotice] = useState(null);

  useEffect(() => {
    document.title = PAGE_TITLES[screen] || COMPANY_NAME;
  }, [screen]);

  useEffect(() => {
    saveToStorage(STORAGE_KEY, { products, orders });
  }, [products, orders]);

  const navigateTo = (nextScreen) => {
    setPrevScreen(screen);
    setScreen(nextScreen);
  };

  const handleBack = () => {
    if (prevScreen && prevScreen !== screen) {
      setScreen(prevScreen);
    } else {
      setScreen("catalog");
    }
  };

  const handleOpenProduct = (productId) => {
    setSelectedProductId(productId);
    navigateTo("detail");
  };

  const handleLogin = (event) => {
    event.preventDefault();
    const cleanedLogin = loginInput.trim();

    if (!cleanedLogin) {
      setNotice({
        type: "error",
        title: "Ошибка авторизации",
        message: "Введите логин пользователя.",
      });
      return;
    }

    const foundUser = users.find((item) => item.login === cleanedLogin);

    if (!foundUser) {
      setNotice({
        type: "error",
        title: "Ошибка авторизации",
        message: "Пользователь с таким логином не найден.",
      });
      return;
    }

    setUser(foundUser);
    setTargetClient(foundUser);
    setLoginInput("");
    setScreen("catalog");
    setNotice({
      type: "info",
      title: "Вход выполнен",
      message: `Добро пожаловать, ${foundUser.full_name} (${foundUser.role_name}).`,
    });
  };

  const handleLogout = () => {
    setUser(null);
    setTargetClient(null);
    setDraftItems([]);
    setSearch("");
    setCategoryId("all");
    setSortBy("");
    setScreen("catalog");
    setNotice({
      type: "info",
      title: "Выход выполнен",
      message: "Вы перешли в гостевой режим просмотра каталога.",
    });
  };

  const handleAddDraftItem = (newItem) => {
    setDraftItems((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.variant_id === newItem.variant_id &&
          item.unit_price === newItem.unit_price
      );

      if (existingIndex === -1) {
        return [...prev, newItem];
      }

      return prev.map((item, idx) =>
        idx === existingIndex
          ? { ...item, quantity: Number(item.quantity) + Number(newItem.quantity) }
          : item
      );
    });

    setNotice({
      type: "info",
      title: "Добавлено в черновик",
      message: `${newItem.product_name} (${newItem.size}) — ${newItem.quantity} шт.`,
    });
  };

  const handleRemoveDraftItem = (indexToRemove) => {
    setDraftItems((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleCancelOrder = () => {
    setDraftItems([]);
    setTargetClient(user);
    setScreen("catalog");
    setNotice({
      type: "warning",
      title: "Заказ отменён",
      message: "Черновик заказа очищен, остатки товаров не изменены.",
    });
  };

  const handleConfirmOrder = () => {
    const orderOwner = targetClient || user;
    if (!orderOwner || draftItems.length === 0) {
      return;
    }

    const nextOrderId =
      orders.length > 0
        ? Math.max(...orders.map((order) => Number(order.id))) + 1
        : 1;

    const newOrder = {
      id: nextOrderId,
      user_id: orderOwner.id,
      client_full_name: orderOwner.full_name,
      order_date: new Date().toISOString().slice(0, 10),
      items: draftItems.map((item, index) => ({
        id: Date.now() + index,
        variant_id: item.variant_id,
        product_id: item.product_id,
        product_name: item.product_name,
        manufacturer_name: item.manufacturer_name,
        size: item.size,
        quantity: Number(item.quantity),
        unit_price: Number(item.unit_price),
      })),
    };

    setProducts((prevProducts) =>
      adjustVariantQuantities(prevProducts, newOrder.items, -1)
    );
    setOrders((prevOrders) => [newOrder, ...prevOrders]);
    setDraftItems([]);
    setTargetClient(user);
    setScreen("catalog");
    setNotice({
      type: "info",
      title: "Заказ оформлен",
      message: `Заказ №${newOrder.id} сохранён, остатки пересчитаны.`,
    });
  };

  const handleCreateOrderFromManager = (payload) => {
    const nextOrderId =
      orders.length > 0
        ? Math.max(...orders.map((order) => Number(order.id))) + 1
        : 1;

    const createdOrder = {
      id: nextOrderId,
      user_id: payload.user_id,
      client_full_name: payload.client_full_name,
      order_date: payload.order_date,
      items: payload.items,
    };

    setProducts((prevProducts) =>
      adjustVariantQuantities(prevProducts, createdOrder.items, -1)
    );
    setOrders((prevOrders) => [createdOrder, ...prevOrders]);
    setNotice({
      type: "info",
      title: "Заказ создан",
      message: `Заказ №${createdOrder.id} добавлен, остатки списаны.`,
    });
  };

  const handleDeleteOrder = (orderId) => {
    const targetOrder = orders.find((order) => order.id === orderId);
    if (!targetOrder) {
      return;
    }

    setProducts((prevProducts) =>
      adjustVariantQuantities(prevProducts, targetOrder.items, +1)
    );
    setOrders((prevOrders) =>
      prevOrders.filter((order) => order.id !== orderId)
    );
    setNotice({
      type: "warning",
      title: "Заказ удалён",
      message: `Заказ №${orderId} удалён, остатки возвращены на склад.`,
    });
  };

  const handleUpdateOrderDate = (orderId, nextDate) => {
    if (!user || user.role_code !== "admin" || !nextDate) {
      return;
    }

    setOrders((prevOrders) =>
      prevOrders.map((order) =>
        order.id === orderId ? { ...order, order_date: nextDate } : order
      )
    );
    setNotice({
      type: "info",
      title: "Дата обновлена",
      message: `Для заказа №${orderId} установлена дата ${nextDate}.`,
    });
  };

  const handleDeleteOrderItem = (orderId, itemId) => {
    if (!user || user.role_code !== "admin") {
      return;
    }

    const targetOrder = orders.find((order) => order.id === orderId);
    const targetItem = targetOrder?.items.find((item) => item.id === itemId);

    if (!targetOrder || !targetItem) {
      return;
    }

    setProducts((prevProducts) =>
      adjustVariantQuantities(prevProducts, [targetItem], +1)
    );

    setOrders((prevOrders) =>
      prevOrders
        .map((order) =>
          order.id === orderId
            ? {
                ...order,
                items: order.items.filter((item) => item.id !== itemId),
              }
            : order
        )
        .filter((order) => order.items.length > 0)
    );

    setNotice({
      type: "warning",
      title: "Позиция удалена",
      message: `Позиция «${targetItem.product_name}» удалена, остаток возвращён.`,
    });
  };

  const canManageOrders =
    user !== null &&
    (user.role_code === "manager" || user.role_code === "admin");

  const enrichedProducts = products.map((item) =>
    enrichProduct(item, categories, orders)
  );

  const visibleProducts = enrichedProducts
    .filter((item) => {
      if (categoryId !== "all" && String(item.category_id) !== categoryId) {
        return false;
      }

      const query = search.trim().toLowerCase();
      if (!query) {
        return true;
      }

      return (
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.manufacturer_name.toLowerCase().includes(query)
      );
    })
    .sort((a, b) => {
      if (sortBy === "price_asc") {
        return a.discountedPrice - b.discountedPrice;
      }
      if (sortBy === "price_desc") {
        return b.discountedPrice - a.discountedPrice;
      }
      return 0;
    });

  const selectedProduct =
    enrichedProducts.find((item) => item.id === selectedProductId) || null;

  return (
    <div>
      <header className="app-header">
        <div
          className="brand"
          onClick={() => navigateTo("catalog")}
        >
          <img
            src="/logo.png"
            alt="Логотип"
          />
          <div>
            <div className="brand-title">{COMPANY_NAME}</div>
            <div className="brand-subtitle">Система оформления заказов</div>
          </div>
        </div>

        <div className="header-actions">
          {canManageOrders && (
            <button
              type="button"
              className="btn"
              onClick={() => navigateTo("orders")}
            >
              Заказы
            </button>
          )}

          {user ? (
            <>
              <div className="user-badge">
                <div className="user-fio">{user.full_name}</div>
                <div className="user-role">{user.role_name}</div>
              </div>
              <button
                type="button"
                className="btn"
                onClick={handleLogout}
              >
                Выйти
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigateTo("login")}
            >
              Войти
            </button>
          )}
        </div>
      </header>

      <main className="container">
        {notice && (
          <div className={`notice notice-${notice.type}`}>
            <div className="notice-body">
              <span className="notice-icon">
                {NOTICE_ICONS[notice.type] || "ℹ️"}
              </span>
              <div>
                <strong>{notice.title}: </strong>
                <span>{notice.message}</span>
              </div>
            </div>
            <button
              type="button"
              className="btn"
              onClick={() => setNotice(null)}
            >
              Закрыть
            </button>
          </div>
        )}

        {screen === "login" && (
          <div className="panel login-box">
            <div className="page-bar">
              <h1>Авторизация</h1>
              <button
                type="button"
                className="btn"
                onClick={handleBack}
              >
                ← Назад
              </button>
            </div>
            <form onSubmit={handleLogin}>
              <label htmlFor="login-input">
                <strong>Логин пользователя:</strong>
              </label>
              <input
                id="login-input"
                className="input"
                style={{ marginTop: 6 }}
                value={loginInput}
                onChange={(event) => setLoginInput(event.target.value)}
                placeholder="Например: client1, manager1, admin1"
              />
              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: "100%", marginTop: 12 }}
              >
                Войти
              </button>
            </form>
          </div>
        )}

        {screen === "catalog" && (
          <div>
            <div className="page-bar">
              <h1>{initialDataset.catalogTitle}</h1>
              {user && draftItems.length > 0 && selectedProduct && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => navigateTo("detail")}
                >
                  Черновик ({draftItems.length})
                </button>
              )}
            </div>

            {user !== null && (
              <div className="filters-bar">
                <input
                  type="text"
                  className="input"
                  placeholder="Поиск по названию и описанию..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />

                <select
                  className="select"
                  value={categoryId}
                  onChange={(event) => setCategoryId(event.target.value)}
                >
                  <option value="all">Все категории</option>
                  {categories.map((category) => (
                    <option
                      key={category.id}
                      value={String(category.id)}
                    >
                      {category.name}
                    </option>
                  ))}
                </select>

                <select
                  className="select"
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                >
                  <option value="">Без сортировки</option>
                  <option value="price_asc">Цена: по возрастанию</option>
                  <option value="price_desc">Цена: по убыванию</option>
                </select>
              </div>
            )}

            <div className="catalog-list">
              {visibleProducts.length === 0 ? (
                <div className="panel">
                  По заданным условиям товары не найдены.
                </div>
              ) : (
                visibleProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelect={handleOpenProduct}
                  />
                ))
              )}
            </div>
          </div>
        )}

        {screen === "detail" && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            user={user}
            users={users}
            targetClient={targetClient}
            onChangeTargetClient={setTargetClient}
            draftItems={draftItems}
            onAddDraftItem={handleAddDraftItem}
            onRemoveDraftItem={handleRemoveDraftItem}
            onCancelOrder={handleCancelOrder}
            onConfirmOrder={handleConfirmOrder}
            onBack={handleBack}
          />
        )}

        {screen === "orders" && canManageOrders && (
          <OrdersView
            user={user}
            users={users}
            products={products}
            orders={orders}
            onCreateOrder={handleCreateOrderFromManager}
            onDeleteOrder={handleDeleteOrder}
            onUpdateOrderDate={handleUpdateOrderDate}
            onDeleteOrderItem={handleDeleteOrderItem}
            onBack={handleBack}
          />
        )}
      </main>
    </div>
  );
}