import { assets, categories } from "../../assets/assets";
import { useContext, useState } from "react";
import { AppContext } from "../../context/AppContext";
import toast from "react-hot-toast";
const AddProduct = () => {
  const { axios } = useContext(AppContext);
  const [image, setImage] = useState(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [customCategory, setCustomCategory] = useState("");
  const [price, setPrice] = useState("");

  const handleSubmit = async (e) => {
    try {
      e.preventDefault();

      const finalCategory = category === "__custom__" ? customCategory.trim() : category;
      if (!finalCategory) {
        toast.error("Please select or enter a department");
        return;
      }

      const formData = new FormData();
      formData.append("name", name);
      formData.append("description", description.trim() || " ");
      formData.append("category", finalCategory);
      formData.append("price", price);
      formData.append("offerPrice", price);

      if (image) {
        formData.append("image", image);
      }

      const { data } = await axios.post("/api/product/add-product", formData);
      if (data.success) {
        toast.success(data.message);
        setName("");
        setDescription("");
        setCategory("");
        setCustomCategory("");
        setPrice("");
        setImage(null);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  return (
    <div className="py-10 flex flex-col justify-between bg-white">
      <form onSubmit={handleSubmit} className="md:p-10 p-4 space-y-5 max-w-lg">
        <div>
          <p className="text-base font-medium">Item Image</p>
          <label htmlFor="image" className="inline-block mt-2">
            <input
              onChange={(e) => setImage(e.target.files?.[0] || null)}
              accept="image/*"
              type="file"
              id="image"
              hidden
            />
            <img
              className="max-w-24 cursor-pointer"
              src={image ? URL.createObjectURL(image) : assets.upload_area}
              alt="uploadArea"
              width={100}
              height={100}
            />
          </label>
        </div>
        <div className="flex flex-col gap-1 max-w-md">
          <label className="text-base font-medium" htmlFor="product-name">
            Item Name
          </label>
          <input
            id="product-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Premium Basmati Rice 1kg"
            className="outline-none md:py-2.5 py-2 px-3 rounded border border-gray-500/40"
            required
          />
        </div>
        <div className="flex flex-col gap-1 max-w-md">
          <label
            className="text-base font-medium"
            htmlFor="product-description"
          >
            Product Notes
          </label>
          <textarea
            id="product-description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="outline-none md:py-2.5 py-2 px-3 rounded border border-gray-500/40 resize-none"
            placeholder="Type here"
          ></textarea>
        </div>
        <div className="w-full flex flex-col gap-1">
          <label className="text-base font-medium" htmlFor="category">
            Department
          </label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="outline-none md:py-2.5 py-2 px-3 rounded border border-gray-500/40"
          >
            <option value="">Select Category</option>
            {categories.map((category, index) => (
              <option value={category.path} key={index}>
                {category.path}
              </option>
            ))}
            <option value="__custom__">+ Add New Department</option>
          </select>
          {category === "__custom__" && (
            <input
              type="text"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              placeholder="Type new department name"
              className="mt-2 outline-none md:py-2.5 py-2 px-3 rounded border border-gray-500/40"
            />
          )}
        </div>
        <div className="flex items-center gap-5 flex-wrap">
          <div className="flex-1 flex flex-col gap-1 w-32">
            <label className="text-base font-medium" htmlFor="product-price">
               Price
            </label>
            <input
              id="product-price"
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0"
              className="outline-none md:py-2.5 py-2 px-3 rounded border border-gray-500/40"
              required
            />
          </div>
        </div>
        <button className="px-8 py-2.5 bg-primary text-white font-medium rounded hover:brightness-95">
          Add Item
        </button>
      </form>
    </div>
  );
};
export default AddProduct;
