import { useState } from "react";

export default function OrdersView({
  user,
  users,
  products,
  orders,
  onCreateOrder,
  onDeleteOrder,
  onUpdateOrderDate,
  onDeleteOrderItem,
  onBack,
}) {
  const isAdmin = user?.role_code === "admin";
  const clientUsers = users.filter((u) => u.role_code === "client");

  const [selectedClientId, setSelectedClientId] = useState(
    clientUsers[0]?.id || user.id
  );
  const [orderDateInput, setOrderDateInput] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [productSearch, setProductSearch] = useState("");
  const [selectedProductId, setSelectedProductId] = useState(
    products[0]?.id || ""
  );
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [qtyInput, setQtyInput] = useState("1");
  const [newOrderItems, setNewOrderItems] = useState([]);
  const [formError, setFormError] = useState("");

  const matchingProducts = products.filter((p) => {
    const q = productSearch.trim().toLowerCase();
    if (!q) {
      return true;
    }
    return (
      p.name.toLowerCase().includes(q) ||
      (p.manufacturer_name || "").toLowerCase().includes(q)
    );
  });

  const activeProduct =
    products.find((p) => String(p.id) === String(selectedProductId)) ||
    matchingProducts[0] ||
    null;

  const availableVariants = activeProduct
    ? activeProduct.variants.filter((v) => Number(v.quantity) > 0)
    : [];

  const currentVariant =
    availableVariants.find((v) => String(v.id) === String(selectedVariantId)) ||
    availableVariants[0] ||
    null;

  const handleAddItemToNewOrder = () => {
    setFormError("");

    if (!activeProduct || !currentVariant) {
      setFormError("Выберите товар и доступный вариант.");
      return;
    }

    if (!/^\d+$/.test(qtyInput)) {
      setFormError("Количество должно быть целым положительным числом.");
      return;
    }

    const qty = Number(qtyInput);
    if (qty <= 0) {
      setFormError("Количество должно быть больше нуля.");
      return;
    }

    const alreadyAdded = newOrderItems
      .filter((item) => item.variant_id === currentVariant.id)
      .reduce((sum, item) => sum + Number(item.quantity), 0);

    if (alreadyAdded + qty > Number(currentVariant.quantity)) {
      setFormError(
        `Недостаточно остатка: доступно ${currentVariant.quantity} шт.`
      );
      return;
    }

    const unitPrice = Number(activeProduct.base_price ?? activeProduct.price ?? 0);

    setNewOrderItems((prev) => [
      ...prev,
      {
        id: Date.now() + prev.length,
        variant_id: currentVariant.id,
        product_id: activeProduct.id,
        product_name: activeProduct.name,
        manufacturer_name: activeProduct.manufacturer_name,
        size: currentVariant.size,
        quantity: qty,
        unit_price: unitPrice,
      },
    ]);

    setQtyInput("1");
  };

  const handleSaveNewOrder = (event) => {
    event.preventDefault();
    setFormError("");

    if (newOrderItems.length === 0) {
      setFormError("Добавьте хотя бы одну позицию в заказ.");
      return;
    }

    const client =
      users.find((u) => String(u.id) === String(selectedClientId)) || user;

    onCreateOrder({
      user_id: client.id,
      client_full_name: client.full_name,
      order_date: orderDateInput || new Date().toISOString().slice(0, 10),
      items: newOrderItems,
    });

    setNewOrderItems([]);
  };

  const handleDeleteItemWithWarning = (orderId, item) => {
    if (!isAdmin) {
      return;
    }
    const confirmed = window.confirm(
      `Удалить позицию «${item.product_name}» (${item.size}, ${item.quantity} шт.)? Это действие необратимо, остаток вернётся на склад.`
    );
    if (confirmed) {
      onDeleteOrderItem(orderId, item.id);
    }
  };

  return (
    <div>
      <div className="page-bar">
        <h1>Управление заказами ({user.role_name})</h1>
        <button
          type="button"
          className="btn"
          onClick={onBack}
        >
          ← Назад
        </button>
      </div>

      {/* Создание нового заказа (Менеджер и Администратор) */}
      <form
        className="panel"
        onSubmit={handleSaveNewOrder}
      >
        <h2 style={{ marginTop: 0 }}>Новый заказ</h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div>
            <label htmlFor="order-client">
              <strong>Клиент:</strong>
            </label>
            <select
              id="order-client"
              className="select"
              style={{ marginTop: 6 }}
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
            >
              {users.map((u) => (
                <option
                  key={u.id}
                  value={u.id}
                >
                  {u.full_name} ({u.role_name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="order-date">
              <strong>Дата заказа:</strong>
            </label>
            <input
              id="order-date"
              type="date"
              className="input"
              style={{ marginTop: 6 }}
              value={orderDateInput}
              onChange={(e) => setOrderDateInput(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="order-product-search">
              <strong>Поиск товара:</strong>
            </label>
            <input
              id="order-product-search"
              type="text"
              className="input"
              style={{ marginTop: 6 }}
              placeholder="Название или бренд..."
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
            />
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 180px 110px auto",
            gap: 10,
            alignItems: "end",
            marginBottom: 12,
          }}
        >
          <div>
            <label htmlFor="order-product-select">
              <strong>Товар:</strong>
            </label>
            <select
              id="order-product-select"
              className="select"
              style={{ marginTop: 6 }}
              value={activeProduct ? activeProduct.id : ""}
              onChange={(e) => {
                setSelectedProductId(e.target.value);
                setSelectedVariantId("");
              }}
            >
              {matchingProducts.map((p) => (
                <option
                  key={p.id}
                  value={p.id}
                >
                  {p.manufacturer_name} | {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="order-variant-select">
              <strong>Вариант:</strong>
            </label>
            <select
              id="order-variant-select"
              className="select"
              style={{ marginTop: 6 }}
              value={currentVariant ? currentVariant.id : ""}
              onChange={(e) => setSelectedVariantId(e.target.value)}
            >
              {availableVariants.length === 0 ? (
                <option value="">Нет в наличии</option>
              ) : (
                availableVariants.map((v) => (
                  <option
                    key={v.id}
                    value={v.id}
                  >
                    {v.size} (ост. {v.quantity})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="order-qty-input">
              <strong>Кол-во:</strong>
            </label>
            <input
              id="order-qty-input"
              type="text"
              inputMode="numeric"
              className="input"
              style={{ marginTop: 6 }}
              value={qtyInput}
              onChange={(e) => setQtyInput(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="btn"
            onClick={handleAddItemToNewOrder}
          >
            + Добавить позицию
          </button>
        </div>

        {formError && (
          <div
            className="field-hint"
            style={{ color: "var(--danger)", fontWeight: 600, marginBottom: 10 }}
          >
            {formError}
          </div>
        )}

        {newOrderItems.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <strong>Позиции в новом заказе:</strong>
            <ul style={{ margin: "6px 0 0", paddingLeft: 20 }}>
              {newOrderItems.map((item, idx) => (
                <li key={`${item.variant_id}-${idx}`}>
                  {item.manufacturer_name} | {item.product_name} — {item.size},{" "}
                  {item.quantity} шт. × {item.unit_price} ₽
                </li>
              ))}
            </ul>
          </div>
        )}

        <button
          type="submit"
          className="btn btn-primary"
        >
          Создать заказ
        </button>
      </form>

      {/* Список существующих заказов */}
      <div className="panel">
        <h2 style={{ marginTop: 0 }}>Список заказов ({orders.length})</h2>

        {orders.length === 0 ? (
          <p className="field-hint">Заказов пока нет.</p>
        ) : (
          orders.map((order) => {
            const totalSum = order.items.reduce(
              (sum, item) =>
                sum + Number(item.quantity) * Number(item.unit_price),
              0
            );

            return (
              <div
                key={order.id}
                className="panel"
                style={{ background: "#f8fafc", marginBottom: 14 }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    flexWrap: "wrap",
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <strong>Заказ №{order.id}</strong> — Клиент:{" "}
                    <strong>{order.client_full_name}</strong>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      flexWrap: "wrap",
                    }}
                  >
                    <label>
                      <span style={{ marginRight: 6 }}>Дата:</span>
                      {isAdmin ? (
                        <input
                          type="date"
                          className="input"
                          style={{ width: "auto", display: "inline-block" }}
                          value={order.order_date}
                          onChange={(e) =>
                            onUpdateOrderDate(order.id, e.target.value)
                          }
                        />
                      ) : (
                        <strong>{order.order_date}</strong>
                      )}
                    </label>

                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => onDeleteOrder(order.id)}
                    >
                      Удалить заказ
                    </button>
                  </div>
                </div>

                <table className="table">
                  <thead>
                    <tr>
                      <th>Модель</th>
                      <th>Параметр</th>
                      <th>Кол-во</th>
                      <th>Цена за ед.</th>
                      <th>Сумма</th>
                      {isAdmin && <th>Управление</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((item) => (
                      <tr key={item.id}>
                        <td>
                          {item.manufacturer_name} | {item.product_name}
                        </td>
                        <td>{item.size}</td>
                        <td>{item.quantity}</td>
                        <td>{item.unit_price} ₽</td>
                        <td>
                          {Number(item.quantity) * Number(item.unit_price)} ₽
                        </td>
                        {isAdmin && (
                          <td>
                            <button
                              type="button"
                              className="btn btn-danger"
                              onClick={() =>
                                handleDeleteItemWithWarning(order.id, item)
                              }
                            >
                              Удалить позицию
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div style={{ textAlign: "right", marginTop: 10 }}>
                  <strong>Итого по заказу: {totalSum} ₽</strong>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}