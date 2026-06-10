import { assets } from "../assets/assets";
import { useAppContext } from "../context/appContext";

const ProductCard = ({ product }) => {
  const { addToCart, removeFromCart, cartItems, navigate } = useAppContext();
  const hasDiscount = product.offerPrice !== product.price;
  return (
    product && (
      <div
        onClick={() => {
          navigate(
            `/product/${product.category.toLowerCase()}/${product?._id}`
          );
          scrollTo(0, 0);
        }}
        className="border border-[#d7e3df] rounded-xl md:px-4 px-3 py-3 bg-white min-w-56 max-w-56 w-full shadow-sm hover:shadow-md transition"
      >
        <div className="group cursor-pointer flex items-center justify-center px-2">
          <img
            className="group-hover:scale-105 transition max-w-26 md:max-w-36"
            src={`http://localhost:5000/images/${product.image[0]}`}
            alt={product.name}
          />
        </div>
        <div className="text-gray-500/60 text-sm">
          <p>{product.category} Department</p>
          <p className="text-gray-700 font-medium text-lg truncate w-full">
            {product.name}
          </p>
          <div className="flex items-center gap-0.5">
            {Array(5)
              .fill("")
              .map((_, i) => (
                <img
                  key={i}
                  src={i < 4 ? assets.star_icon : assets.star_dull_icon}
                  alt="rating"
                  className="w-3 md:w-3.5"
                />
              ))}
            <p>(4)</p>
          </div>
          <div className="flex items-end justify-between mt-3">
              <p className="md:text-xl text-base font-medium text-primary">
                {hasDiscount ? `$${product.offerPrice} ` : `$${product.price}`}
                {hasDiscount && (
                  <span className="text-gray-500/60 md:text-sm text-xs line-through">
                    ${product.price}
                  </span>
                )}
            </p>
            <div
              onClick={(e) => e.stopPropagation()}
              className="text-primary"
            >
              {!cartItems?.[product?._id] ? (
                <button
                  onClick={() => addToCart(product?._id)}
                  className="flex items-center justify-center gap-1 bg-[#dbf0ea] border border-[#9ccabf] md:w-[96px] w-[78px] h-[34px] rounded text-primary font-medium cursor-pointer"
                >
                  <img src={assets.cart_icon} alt="cart icon" />
                  Queue
                </button>
              ) : (
                <div className="flex items-center justify-center gap-2 md:w-20 w-16 h-[34px] bg-[#dbf0ea] rounded select-none">
                  <button
                    onClick={() => removeFromCart(product?._id)}
                    className="cursor-pointer text-md px-2 h-full"
                  >
                    -
                  </button>
                  <span className="w-5 text-center">
                    {cartItems[product?._id]}
                  </span>
                  <button
                    onClick={() => addToCart(product?._id)}
                    className="cursor-pointer text-md px-2 h-full"
                  >
                    +
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  );
};
export default ProductCard;
