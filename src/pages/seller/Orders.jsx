import { useContext, useEffect, useState } from "react";
import { AppContext } from "../../context/AppContext";
import toast from "react-hot-toast";

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const { axios } = useContext(AppContext);
  const fetchOrders = async () => {
    try {
      const { data } = await axios.get("/api/order/seller");
      if (data.success) {
        setOrders(data.orders);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      if (error.response?.status === 401) {
        toast.error("Session expired. Please login again.");
      } else {
        toast.error(error.response?.data?.message || error.message || "Failed to fetch orders");
      }
    }
  };
  useEffect(() => {
    fetchOrders();
  }, []);

  return (
    <div className="md:p-10 p-4 space-y-4">
      <h2 className="text-lg font-medium">Online Orders Monitor</h2>
      {orders.length === 0 && (
        <div className="rounded-lg border border-dashed border-gray-300 p-6 text-sm text-gray-500 bg-white max-w-4xl">
          No online orders yet.
        </div>
      )}
      {orders.map((order, index) => {
        // Check if items exist and first item has a product
        const firstProduct = order.items?.[0]?.product;
        const hasValidImage = firstProduct?.image?.[0];
        const addressText =
          order.address && typeof order.address === "object"
            ? `${order.address.firstName || "Customer"} ${order.address.lastName || ""}`.trim()
            : order.address || "Unknown address";
        
        return (
        <div
          key={index}
          className="flex flex-col md:grid md:grid-cols-[2fr_1fr_1fr_1fr] md:items-center gap-5 p-5 max-w-4xl rounded-md border border-gray-300 text-gray-800"
        >
          <div className="flex flex-wrap items-start gap-3 md:gap-5">
            {hasValidImage && (
              <img
                className="w-12 h-12 object-cover opacity-60"
                src={`http://localhost:5000/images/${firstProduct.image[0]}`}
                alt="boxIcon"
              />
            )}
            <div className="flex flex-col gap-2 min-w-[180px]">
              {order.items.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2"
                >
                  <span className="font-medium text-gray-800">
                    {item.product?.name || "Product Unavailable"}
                  </span>
                  <span className="text-primary font-medium">x {item.quantity}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="text-sm">
            <p className="font-medium mb-1">{addressText}</p>
            {order.address && typeof order.address === "object" ? (
              <p>
                {order.address.street}, {order.address.city}, {order.address.state},
                {order.address.zipcode}, {order.address.country}
              </p>
            ) : (
              <p>{order.address || "Address unavailable"}</p>
            )}
          </div>

          <p className="font-medium text-base my-auto text-black/70">
            ${order.amount}
          </p>

          <div className="flex flex-col text-sm">
            <p>Method: {order.paymentType}</p>
            <p>Date: {new Date(order.createdAt).toLocaleDateString()}</p>
            <p>Payment: {order.isPaid ? "Paid" : "Pending"}</p>
          </div>
        </div>
        );
      })}
    </div>
  );
};
export default Orders;
