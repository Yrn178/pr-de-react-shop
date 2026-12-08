export function hasOrdersInPreviousMonth(productId, orders, today = new Date()) {
  const prevMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const targetYear = prevMonthDate.getFullYear();
  const targetMonth = prevMonthDate.getMonth();

  return orders.some((order) => {
    const orderDate = new Date(order.order_date);
    const isSamePrevMonth =
      orderDate.getFullYear() === targetYear &&
      orderDate.getMonth() === targetMonth;

    if (!isSamePrevMonth) {
      return false;
    }

    return order.items.some((item) => item.product_id === productId);
  });
}

export function enrichProduct(product, categories, orders, today = new Date()) {
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const totalStock = variants.reduce(
    (sum, variant) => sum + Number(variant.quantity || 0),
    0
  );

  const hasPrevOrders = hasOrdersInPreviousMonth(product.id, orders, today);
  const discountPercent = hasPrevOrders ? 0 : 25;

  const basePrice = Number(product.base_price ?? product.price ?? 0);
  const discountedPrice = Math.round(
    basePrice * (1 - discountPercent / 100)
  );

  const foundCategory = categories.find((cat) => cat.id === product.category_id);

  return {
    ...product,
    basePrice,
    categoryName:
      product.category_name || foundCategory?.name || "Без категории",
    totalStock,
    stockLabel: totalStock > 5 ? "много" : "мало",
    isLowStock: totalStock <= 3,
    discountPercent,
    discountedPrice,
  };
}