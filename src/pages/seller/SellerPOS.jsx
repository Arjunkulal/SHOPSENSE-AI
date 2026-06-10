import { useEffect, useMemo, useState } from "react";
import { useAppContext } from "../../context/AppContext";
import toast from "react-hot-toast";

const POS_STORAGE_KEY = "shopsense-pos-transactions";

const readStoredTransactions = () => {
  try {
    return JSON.parse(localStorage.getItem(POS_STORAGE_KEY) || "[]");
  } catch (error) {
    return [];
  }
};

const writeStoredTransactions = (transactions) => {
  localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(transactions));
};

const mergeTransactions = (transactions) => {
  const seen = new Set();
  return transactions.filter((transaction) => {
    const key = transaction._id || `${transaction.createdAt}-${transaction.amount}-${transaction.paymentType}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
};

const SellerPOS = () => {
  const { products, axios } = useAppContext();
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [typedFilter, setTypedFilter] = useState("");
  const [billItems, setBillItems] = useState({});
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [saving, setSaving] = useState(false);

  const categories = useMemo(() => {
    const unique = new Set(products.map((item) => item.category));
    return ["All", ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const normalizedQuery = typedFilter.trim().toLowerCase();

    const scopedProducts = products.filter((item) => {
      const byCategory =
        selectedCategory === "All" || item.category === selectedCategory;
      return byCategory && item.inStock;
    });

    if (!normalizedQuery) {
      return scopedProducts;
    }

    return scopedProducts
      .filter((item) => {
        const searchableText = `${item.name} ${item.category}`.toLowerCase();
        return searchableText.includes(normalizedQuery);
      })
      .sort((left, right) => {
        const leftName = left.name.toLowerCase();
        const rightName = right.name.toLowerCase();
        const leftStarts = leftName.startsWith(normalizedQuery) ? 0 : 1;
        const rightStarts = rightName.startsWith(normalizedQuery) ? 0 : 1;

        if (leftStarts !== rightStarts) {
          return leftStarts - rightStarts;
        }

        return leftName.localeCompare(rightName);
      });
  }, [products, selectedCategory, typedFilter]);

  const addItem = (productId) => {
    setBillItems((prev) => ({
      ...prev,
      [productId]: (prev[productId] || 0) + 1,
    }));
  };

  const updateQty = (productId, nextQty) => {
    setBillItems((prev) => {
      const updated = { ...prev };
      if (nextQty <= 0) {
        delete updated[productId];
      } else {
        updated[productId] = nextQty;
      }
      return updated;
    });
  };

  const billRows = useMemo(() => {
    return Object.entries(billItems)
      .map(([productId, qty]) => {
        const product = products.find((item) => item._id === productId);
        if (!product) {
          return null;
        }
        return {
          ...product,
          qty,
          subtotal: product.offerPrice * qty,
        };
      })
      .filter(Boolean);
  }, [billItems, products]);

  const subtotal = billRows.reduce((acc, item) => acc + item.subtotal, 0);
  const tax = Math.floor((subtotal * 2) / 100);
  const total = subtotal + tax;

  const loadTransactions = async () => {
    try {
      const { data } = await axios.get("/api/order/pos");
      if (data.success) {
        const storedTransactions = readStoredTransactions();
        const mergedTransactions = mergeTransactions([...(data.transactions || []), ...storedTransactions]).sort(
          (left, right) => new Date(right.createdAt) - new Date(left.createdAt)
        );
        setRecentTransactions(mergedTransactions.slice(0, 12));
      }
    } catch (error) {
      setRecentTransactions(readStoredTransactions().slice(0, 12));
    }
  };

  useEffect(() => {
    loadTransactions();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      const target = event.target;
      const isTypingField =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      if (isTypingField) {
        return;
      }

      if (event.key === "Escape") {
        setTypedFilter("");
        return;
      }

      if (event.key === "Backspace") {
        setTypedFilter((current) => current.slice(0, -1));
        return;
      }

      if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        setTypedFilter((current) => `${current}${event.key}`);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const clearBill = () => {
    setBillItems({});
  };

  const completeTransaction = async () => {
    if (billRows.length === 0) return;

    try {
      setSaving(true);
      const items = billRows.map((item) => ({ product: item._id, quantity: item.qty }));
      const transactionPayload = {
        items,
        isPaid: true,
        amount: total,
      };

      const { data } = await axios.post("/api/order/pos", transactionPayload);

      if (data.success) {
        toast.success("Transaction completed");
        setRecentTransactions((prev) => [data.transaction, ...prev].slice(0, 12));
        const storedTransactions = readStoredTransactions();
        writeStoredTransactions([data.transaction, ...storedTransactions].slice(0, 50));
        clearBill();
      } else {
        toast.error(data.message || "Could not save transaction");
      }
    } catch (error) {
      const fallbackTransaction = {
        _id: `local-${Date.now()}`,
        items: billRows.map((item) => ({
          product: { name: item.name, offerPrice: item.offerPrice },
          quantity: item.qty,
        })),
        amount: total,
        paymentType: "POS",
        isPaid: true,
        createdAt: new Date().toISOString(),
        status: "Completed",
      };

      const storedTransactions = readStoredTransactions();
      writeStoredTransactions([fallbackTransaction, ...storedTransactions].slice(0, 50));
      setRecentTransactions((prev) => [fallbackTransaction, ...prev].slice(0, 12));
      toast.success("Transaction completed and saved locally");
      clearBill();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 p-4 md:p-8 lg:p-10">
      <h2 className="text-2xl font-semibold text-gray-800">POS Billing Desk</h2>
      <p className="text-gray-600 mt-1">
        Add items for walk-in customers, generate the bill, and print receipt.
      </p>

      <div className="mt-6 grid grid-cols-1 xl:grid-cols-[2fr_1fr] gap-5">
        <section className="rounded-xl border border-[#d7e3df] bg-white p-4 md:p-5">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-4 py-2 text-sm rounded-full border transition cursor-pointer ${
                  selectedCategory === category
                    ? "bg-primary text-white border-primary"
                    : "bg-white text-gray-700 border-gray-300 hover:border-primary"
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="mb-4 rounded-lg border border-dashed border-[#c7ddd4] bg-[#f9fcfb] px-4 py-3 text-sm text-gray-600 flex items-center justify-between gap-3">
            <div>
              <p className="font-medium text-gray-800">Keyboard item finder</p>
              <p>Start typing an item name anywhere on this page. Use Backspace to correct and Esc to clear.</p>
            </div>
            <div className="min-w-32 text-right">
              <p className="text-xs uppercase tracking-wide text-gray-400">Search</p>
              <p className="font-semibold text-primary truncate">{typedFilter || "Type to search"}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredProducts.length === 0 && (
              <div className="col-span-full rounded-lg border border-dashed border-gray-200 p-6 text-sm text-gray-500">
                No items match "{typedFilter}".
              </div>
            )}
            {filteredProducts.map((item) => (
              <article
                key={item._id}
                className="rounded-lg border border-gray-200 p-3 flex flex-col"
              >
                <img
                  src={`http://localhost:5000/images/${item.image?.[0]}`}
                  alt={item.name}
                  className="h-28 w-full object-cover rounded-md"
                />
                <p className="text-xs text-gray-500 mt-2">{item.category}</p>
                <h3 className="font-medium text-gray-800 line-clamp-1">{item.name}</h3>
                <p className="text-primary font-semibold mt-1">${item.offerPrice}</p>
                <button
                  onClick={() => addItem(item._id)}
                  className="mt-3 py-2 rounded-md bg-primary text-white text-sm hover:brightness-95 cursor-pointer"
                >
                  Add to Bill
                </button>
              </article>
            ))}
          </div>
        </section>

        <aside className="rounded-xl border border-[#d7e3df] bg-white p-4 md:p-5 h-fit sticky top-24">
          <h3 className="text-lg font-semibold">Live Bill</h3>
          <div className="mt-3 space-y-3 max-h-[360px] overflow-auto pr-1">
            {billRows.length === 0 ? (
              <p className="text-sm text-gray-500">No items added yet.</p>
            ) : (
              billRows.map((row) => (
                <div
                  key={row._id}
                  className="flex items-center justify-between gap-3 border border-gray-200 rounded-md p-2"
                >
                  <div>
                    <p className="text-sm font-medium">{row.name}</p>
                    <p className="text-xs text-gray-500">${row.offerPrice} each</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => updateQty(row._id, row.qty - 1)}
                      className="w-7 h-7 rounded border border-gray-300 cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-5 text-center">{row.qty}</span>
                    <button
                      onClick={() => updateQty(row._id, row.qty + 1)}
                      className="w-7 h-7 rounded border border-gray-300 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-5 border-t border-gray-200 pt-3 text-sm space-y-1.5 text-gray-700">
            <p className="flex justify-between">
              <span>Subtotal</span>
              <span>${subtotal}</span>
            </p>
            <p className="flex justify-between">
              <span>Tax (2%)</span>
              <span>${tax}</span>
            </p>
            <p className="flex justify-between text-base font-semibold text-gray-900">
              <span>Total</span>
              <span>${total}</span>
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              onClick={clearBill}
              disabled={billRows.length === 0}
              className="py-2.5 rounded-md border border-gray-300 text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              Clear
            </button>
            <button
              onClick={completeTransaction}
              disabled={billRows.length === 0 || saving}
              className="py-2.5 rounded-md bg-primary text-white disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving ? "Saving..." : "Done"}
            </button>
          </div>

          <div className="mt-5 border-t border-gray-200 pt-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-semibold text-gray-800">Recent Transactions</h4>
              <span className="text-xs text-gray-500">Stored in database</span>
            </div>
            <div className="space-y-2 max-h-72 overflow-auto pr-1">
              {recentTransactions.length === 0 ? (
                <p className="text-sm text-gray-500">No saved transactions yet.</p>
              ) : (
                recentTransactions.map((transaction) => (
                  <div
                    key={transaction._id}
                    className="rounded-md border border-gray-200 p-3 text-sm"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium">{transaction.items?.length || 0} items</p>
                      <span
                        className={`text-xs px-2 py-1 rounded-full ${
                          transaction.isPaid
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {transaction.isPaid ? "Paid" : "Pending"}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-gray-600">
                      <span>{new Date(transaction.createdAt).toLocaleString()}</span>
                      <span className="font-semibold text-gray-900">${transaction.amount}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default SellerPOS;