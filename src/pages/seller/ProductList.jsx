import toast from "react-hot-toast";
import { useAppContext } from "../../context/AppContext";
import { useMemo, useState } from "react";

const ProductList = () => {
  const { products, fetchProducts, axios } = useAppContext();
  const [activeCategory, setActiveCategory] = useState("All");
  const [editingId, setEditingId] = useState(null);
  const [draftPrice, setDraftPrice] = useState("");

  const categories = useMemo(() => {
    const unique = new Set(products.map((item) => item.category));
    return ["All", ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (activeCategory === "All") {
      return products;
    }
    return products.filter((item) => item.category === activeCategory);
  }, [activeCategory, products]);

  const toggleStock = async (id, inStock) => {
    try {
      const { data } = await axios.post("/api/product/stock", { id, inStock });
      if (data.success) {
        fetchProducts();
        toast.success(data.message);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.success(error.message);
    }
  };

  const startEditing = (product) => {
    setEditingId(product._id);
    setDraftPrice(product.price);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setDraftPrice("");
  };

  const savePrice = async (id) => {
    try {
      const { data } = await axios.post("/api/product/update-product", {
        id,
        price: draftPrice,
      });
      if (data.success) {
        fetchProducts();
        toast.success(data.message);
        cancelEditing();
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  };

  const deleteItem = async (id) => {
    const confirmed = window.confirm("Delete this item from inventory?");
    if (!confirmed) return;

    try {
      const { data } = await axios.post("/api/product/delete-product", { id });
      if (data.success) {
        fetchProducts();
        toast.success(data.message);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  };
  return (
    <div className="flex-1 py-10 flex flex-col justify-between">
      <div className="w-full md:p-10 p-4">
        <h2 className="pb-4 text-lg font-medium">Inventory Overview</h2>
        <div className="mb-4 flex flex-wrap gap-2">
          {categories.map((category) => (
            <button
              key={category}
              onClick={() => setActiveCategory(category)}
              className={`px-3 py-1.5 text-sm rounded-full border cursor-pointer transition ${
                activeCategory === category
                  ? "bg-primary border-primary text-white"
                  : "border-gray-300 text-gray-700"
              }`}
            >
              {category}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4 max-w-4xl">
          <div className="rounded-lg border border-gray-200 bg-white p-3">
            <p className="text-xs text-gray-500">Total Items</p>
            <p className="text-2xl font-semibold">{filteredProducts.length}</p>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-3">
            <p className="text-xs text-gray-500">In Stock</p>
            <p className="text-2xl font-semibold">
              {filteredProducts.filter((item) => item.inStock).length}
            </p>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-3">
            <p className="text-xs text-gray-500">Out of Stock</p>
            <p className="text-2xl font-semibold">
              {filteredProducts.filter((item) => !item.inStock).length}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-center max-w-4xl w-full overflow-hidden rounded-md bg-white border border-gray-500/20">
          <table className="md:table-auto table-fixed w-full overflow-hidden">
            <thead className="text-gray-900 text-sm text-left">
              <tr>
                <th className="px-4 py-3 font-semibold truncate">SKU</th>
                <th className="px-4 py-3 font-semibold truncate">Department</th>
                <th className="px-4 py-3 font-semibold truncate">Price</th>
                <th className="px-4 py-3 font-semibold truncate">Stock Status</th>
                <th className="px-4 py-3 font-semibold truncate">Actions</th>
              </tr>
            </thead>
            <tbody className="text-sm text-gray-500">
              {filteredProducts.map((product) => (
                <tr key={product._id} className="border-t border-gray-500/20">
                  <td className="md:px-4 pl-2 md:pl-4 py-3 flex items-center space-x-3 truncate">
                    <div className="border border-gray-300 rounded p-2">
                      <img
                        src={`http://localhost:5000/images/${product.image[0]}`}
                        alt="Product"
                        className="w-16"
                      />
                    </div>
                    <span className="truncate max-sm:hidden w-full">
                      {product.name}
                    </span>
                  </td>
                  <td className="px-4 py-3">{product.category}</td>
                  <td className="px-4 py-3">
                    {editingId === product._id ? (
                      <input
                        type="number"
                        value={draftPrice}
                        onChange={(e) => setDraftPrice(e.target.value)}
                        className="w-24 outline-none border border-gray-300 rounded px-2 py-1"
                      />
                    ) : (
                      `$${product.price}`
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <label className="relative inline-flex items-center cursor-pointer text-gray-900 gap-3">
                      <input
                        onClick={() =>
                          toggleStock(product._id, !product.inStock)
                        }
                        checked={product.inStock}
                        type="checkbox"
                        className="sr-only peer"
                        defaultChecked={product.inStock}
                      />
                      <div className="w-12 h-7 bg-slate-300 rounded-full peer peer-checked:bg-blue-600 transition-colors duration-200"></div>
                      <span className="dot absolute left-1 top-1 w-5 h-5 bg-white rounded-full transition-transform duration-200 ease-in-out peer-checked:translate-x-5"></span>
                    </label>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      {editingId === product._id ? (
                        <>
                          <button
                            onClick={() => savePrice(product._id)}
                            className="px-3 py-1.5 rounded bg-primary text-white text-xs"
                          >
                            Save
                          </button>
                          <button
                            onClick={cancelEditing}
                            className="px-3 py-1.5 rounded border border-gray-300 text-gray-600 text-xs"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => startEditing(product)}
                          className="px-3 py-1.5 rounded border border-gray-300 text-gray-700 text-xs"
                        >
                          Edit Price
                        </button>
                      )}
                      <button
                        onClick={() => deleteItem(product._id)}
                        className="px-3 py-1.5 rounded bg-red-500 text-white text-xs"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
export default ProductList;
