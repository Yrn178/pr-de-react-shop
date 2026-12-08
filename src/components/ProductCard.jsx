export default function ProductCard({ product, onSelect }) {
  const imageSrc = product.image ? product.image : "/picture.png";
  const cardClass = product.isLowStock
    ? "product-card low-stock"
    : "product-card";

  const handleImageError = (event) => {
    event.currentTarget.onerror = null;
    event.currentTarget.src = "/picture.png";
  };

  return (
    <article
      className={cardClass}
      onClick={() => onSelect(product.id)}
    >
      <img
        className="product-thumb"
        src={imageSrc}
        alt={product.name}
        onError={handleImageError}
      />

      <div>
        <h3 className="product-title">
          {product.manufacturer_name} | {product.name}
        </h3>
        <div className="product-meta">
          <div>Категория: {product.categoryName}</div>
          <div>
            Количество: {product.stockLabel} ({product.totalStock} шт.)
          </div>
          <div>Состав: {product.composition}</div>
        </div>
      </div>

      <div className="product-price-col">
        {product.discountPercent > 0 && (
          <>
            <span className="price-old">{product.basePrice} ₽</span>
            <span className="discount-badge">-{product.discountPercent}%</span>
          </>
        )}
        <span className="price-current">{product.discountedPrice} ₽</span>
      </div>
    </article>
  );
}