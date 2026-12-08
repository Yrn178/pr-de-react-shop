import { useEffect, useState } from "react";

export default function ProductDetailView({
  product,
  user,
  users,
  targetClient,
  onChangeTargetClient,
  draftItems,
  onAddDraftItem,
  onRemoveDraftItem,
  onCancelOrder,
  onConfirmOrder,
  onBack,
}) {
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const firstAvailable = variants.find((v) => Number(v.quantity) > 0) || null;

  const [selectedVariantId, setSelectedVariantId] = useState(
    firstAvailable ? firstAvailable.id : null
  );
  const [quantityInput, setQuantityInput] = useState("1");
  const [fieldError, setFieldError] = useState("");

  useEffect(() => {
    const nextAvailable =
      product.variants?.find((v) => Number(v.quantity) > 0) || null;
    setSelectedVariantId(nextAvailable ? nextAvailable.id : null);
    setQuantityInput("1");
    setFieldError("");
  }, [product]);

  const selectedVariant =
    variants.find((v) => v.id === selectedVariantId) || null;

  const imageSrc = product.image ? product.image : "/picture.png";

  const handleImageError = (event) => {
    event.currentTarget.onerror = null;
    event.currentTarget.src = "/picture.png";
  };

  const validateQuantity = (rawValue, variant) => {
    if (!variant) {
      return "Нет доступных вариантов для заказа.";
    }

    if (rawValue === "") {
      return "Введите количество.";
    }

    if (!/^\d+$/.test(rawValue)) {
      return "Введите целое положительное число без букв и знаков.";
    }

    const numericQty = Number(rawValue);
    if (numericQty <= 0) {
      return "Количество должно быть больше нуля.";
    }

    if (numericQty > Number(variant.quantity)) {
      return `Доступно не более ${variant.quantity} шт.`;
    }

    return "";
  };

  const handleQuantityChange = (event) => {
    const rawValue = event.target.value;

    if (!/^\d*$/.test(rawValue)) {
      setFieldError("Введите целое положительное число без букв и знаков.");
      return;
    }

    setQuantityInput(rawValue);

    if (selectedVariant && rawValue !== "") {
      const numericQty = Number(rawValue);
      if (numericQty <= 0) {
        setFieldError("Количество должно быть больше нуля.");
        return;
      }
      if (numericQty > Number(selectedVariant.quantity)) {
        setFieldError(`Доступно не более ${selectedVariant.quantity} шт.`);
        return;
      }
    }

    setFieldError("");
  };

  const handleSelectVariant = (variant) => {
    if (Number(variant.quantity) <= 0) {
      return;
    }
    setSelectedVariantId(variant.id);
    setQuantityInput("1");
    setFieldError("");
  };

  const handleAddClick = (event) => {
    event.preventDefault();

    if (!user) {
      setFieldError("Войдите в аккаунт, чтобы добавить товар в заказ.");
      return;
    }

    const errorMessage = validateQuantity(quantityInput, selectedVariant);
    if (errorMessage) {
      setFieldError(errorMessage);
      return;
    }

    const qty = Number(quantityInput);

    // Учитываем уже добавленное в черновик количество этого варианта
    const alreadyInDraft = draftItems
      .filter((item) => item.variant_id === selectedVariant.id)
      .reduce((sum, item) => sum + Number(item.quantity), 0);

    if (alreadyInDraft + qty > Number(selectedVariant.quantity)) {
      setFieldError(
        `В черновике уже ${alreadyInDraft} шт. Максимум доступно ${selectedVariant.quantity} шт.`
      );
      return;
    }

    onAddDraftItem({
      variant_id: selectedVariant.id,
      product_id: product.id,
      product_name: product.name,
      manufacturer_name: product.manufacturer_name,
      size: selectedVariant.size,
      quantity: qty,
      unit_price: product.discountedPrice,
    });

    setQuantityInput("1");
    setFieldError("");
  };

  const draftTotal = draftItems.reduce(
    (sum, item) => sum + Number(item.quantity) * Number(item.unit_price),
    0
  );

  const clientUsers = users.filter((u) => u.role_code === "client");
  const canPickClient =
    user && (user.role_code === "manager" || user.role_code === "admin");

  return (
    <div>
      <div className="page-bar">
        <h1>{product.name}</h1>
        <button
          type="button"
          className="btn"
          onClick={onBack}
        >
          ← Назад
        </button>
      </div>

      <div className="panel detail-grid">
        <div>
          <img
            src={imageSrc}
            alt={product.name}
            className="detail-image"
            onError={handleImageError}
          />
        </div>

        <div>
          <div className="product-meta" style={{ marginBottom: 14 }}>
            <div>
              <strong>Производитель:</strong> {product.manufacturer_name}
            </div>
            <div>
              <strong>Категория:</strong> {product.categoryName}
            </div>
            <div>
              <strong>Состав:</strong> {product.composition}
            </div>
            <div>
              <strong>Описание:</strong> {product.description}
            </div>
            <div>
              <strong>Общий остаток:</strong> {product.stockLabel} (
              {product.totalStock} шт.)
            </div>
          </div>

          <div style={{ marginBottom: 16 }}>
            {product.discountPercent > 0 && (
              <span
                className="price-old"
                style={{ marginRight: 10 }}
              >
                {product.basePrice} ₽
              </span>
            )}
            <span className="price-current">{product.discountedPrice} ₽</span>
            {product.discountPercent > 0 && (
              <span
                className="discount-badge"
                style={{ marginLeft: 10 }}
              >
                Скидка -{product.discountPercent}%
              </span>
            )}
          </div>

          <div>
            <strong>Выберите вариант / размер:</strong>
            <div className="size-buttons">
              {variants.map((variant) => {
                const isAvailable = Number(variant.quantity) > 0;
                const isActive = variant.id === selectedVariantId;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={!isAvailable}
                    className={`size-btn ${isActive ? "active" : ""}`}
                    onClick={() => handleSelectVariant(variant)}
                  >
                    {variant.size} ({variant.quantity} шт.)
                  </button>
                );
              })}
            </div>
          </div>

          {user ? (
            <form onSubmit={handleAddClick}>
              <label htmlFor="qty-input">
                <strong>Количество:</strong>
              </label>
              <input
                id="qty-input"
                type="text"
                inputMode="numeric"
                className="input"
                style={{ maxWidth: 180, display: "block", marginTop: 6 }}
                value={quantityInput}
                onChange={handleQuantityChange}
                disabled={!selectedVariant}
              />
              {fieldError && (
                <div
                  className="field-hint"
                  style={{ color: "var(--danger)", fontWeight: 600 }}
                >
                  {fieldError}
                </div>
              )}

              <div style={{ marginTop: 14 }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!selectedVariant}
                >
                  Добавить в заказ
                </button>
              </div>
            </form>
          ) : (
            <div className="field-hint">
              Чтобы оформить заказ, войдите в систему через кнопку «Войти».
            </div>
          )}
        </div>
      </div>

      {user && draftItems.length > 0 && (
        <div className="panel">
          <h2>Черновик заказа</h2>

          {canPickClient && clientUsers.length > 0 && (
            <div style={{ marginBottom: 14, maxWidth: 320 }}>
              <label htmlFor="draft-client-select">
                <strong>Клиент:</strong>
              </label>
              <select
                id="draft-client-select"
                className="select"
                style={{ marginTop: 6 }}
                value={targetClient ? targetClient.id : user.id}
                onChange={(event) => {
                  const chosen =
                    clientUsers.find(
                      (u) => String(u.id) === event.target.value
                    ) || user;
                  onChangeTargetClient(chosen);
                }}
              >
                {clientUsers.map((client) => (
                  <option
                    key={client.id}
                    value={client.id}
                  >
                    {client.full_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <table className="table">
            <thead>
              <tr>
                <th>Товар</th>
                <th>Вариант</th>
                <th>Кол-во</th>
                <th>Цена</th>
                <th>Сумма</th>
                <th>Действие</th>
              </tr>
            </thead>
            <tbody>
              {draftItems.map((item, idx) => (
                <tr key={`${item.variant_id}-${idx}`}>
                  <td>
                    {item.manufacturer_name} | {item.product_name}
                  </td>
                  <td>{item.size}</td>
                  <td>{item.quantity}</td>
                  <td>{item.unit_price} ₽</td>
                  <td>{Number(item.quantity) * Number(item.unit_price)} ₽</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => onRemoveDraftItem(idx)}
                    >
                      Убрать
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div
            style={{
              marginTop: 14,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <strong>Итого к оплате: {draftTotal} ₽</strong>

            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="button"
                className="btn"
                onClick={onCancelOrder}
              >
                Отменить заказ
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={onConfirmOrder}
              >
                Подтвердить заказ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}