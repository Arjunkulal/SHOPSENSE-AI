import { useContext, useEffect, useMemo, useState } from "react";
import { AppContext } from "../../context/AppContext";
import toast from "react-hot-toast";

const POS_STORAGE_KEY = "shopsense-pos-transactions";

const readStoredTransactions = () => {
  try {
    return JSON.parse(localStorage.getItem(POS_STORAGE_KEY) || "[]");
  } catch (error) {
    return [];
  }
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

const RANGE_OPTIONS = [
  { id: "day", label: "Day", subtitle: "Today by hour" },
  { id: "week", label: "Week", subtitle: "Last 7 days" },
  { id: "month", label: "Month", subtitle: "Last 30 days" },
  { id: "all", label: "All", subtitle: "Last 12 months" },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value || 0);

const pad = (value) => String(value).padStart(2, "0");

const getRangeStart = (range, now) => {
  const start = new Date(now);

  if (range === "day") {
    start.setHours(0, 0, 0, 0);
    return start;
  }

  if (range === "week") {
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    return start;
  }

  if (range === "month") {
    start.setDate(start.getDate() - 29);
    start.setHours(0, 0, 0, 0);
    return start;
  }

  start.setMonth(start.getMonth() - 11);
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  return start;
};

const buildBuckets = (range, now) => {
  if (range === "day") {
    return Array.from({ length: 24 }, (_, hour) => ({
      key: hour,
      label: hour === 0 ? "12 AM" : hour === 12 ? "12 PM" : `${hour % 12} ${hour < 12 ? "AM" : "PM"}`,
      value: 0,
    }));
  }

  if (range === "week" || range === "month") {
    const days = range === "week" ? 7 : 30;
    return Array.from({ length: days }, (_, index) => {
      const date = new Date(now);
      date.setDate(now.getDate() - (days - 1 - index));
      const key = date.toISOString().slice(0, 10);
      return {
        key,
        label: range === "week" ? `${MONTHS[date.getMonth()]} ${date.getDate()}` : `${MONTHS[date.getMonth()]} ${date.getDate()}`,
        value: 0,
      };
    });
  }

  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(now);
    date.setMonth(now.getMonth() - (11 - index));
    return {
      key: `${date.getFullYear()}-${pad(date.getMonth() + 1)}`,
      label: `${MONTHS[date.getMonth()]} ${date.getFullYear()}`,
      value: 0,
    };
  });
};

const getBucketKey = (date, range) => {
  if (range === "day") {
    return date.getHours();
  }

  if (range === "week" || range === "month") {
    return date.toISOString().slice(0, 10);
  }

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
};

const Analytics = () => {
  const { axios } = useContext(AppContext);
  const [orders, setOrders] = useState([]);
  const [selectedRange, setSelectedRange] = useState("week");
  const [loading, setLoading] = useState(true);

  const fetchOrders = async () => {
    try {
      const { data } = await axios.get("/api/order/seller");
      if (data.success) {
        setOrders(data.orders || []);
      } else {
        toast.error(data.message || "Unable to load analytics");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Unable to load analytics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const normalizedOrders = useMemo(() => {
    const storedTransactions = readStoredTransactions();
    return mergeTransactions([...orders, ...storedTransactions]).sort(
      (left, right) => new Date(right.createdAt) - new Date(left.createdAt)
    );
  }, [orders]);

  const analytics = useMemo(() => {
    const now = new Date();
    const rangeStart = getRangeStart(selectedRange, now);
    const filteredOrders = normalizedOrders.filter((order) => new Date(order.createdAt) >= rangeStart);
    const buckets = buildBuckets(selectedRange, now);

    const topProductsMap = new Map();
    let revenue = 0;
    let paidRevenue = 0;
    let pendingRevenue = 0;
    let paidOrders = 0;
    let pendingOrders = 0;

    filteredOrders.forEach((order) => {
      const orderDate = new Date(order.createdAt);
      const orderValue = Number(order.amount || 0);
      revenue += orderValue;

      if (order.isPaid) {
        paidOrders += 1;
        paidRevenue += orderValue;
      } else {
        pendingOrders += 1;
        pendingRevenue += orderValue;
      }

      const bucketKey = getBucketKey(orderDate, selectedRange);
      const bucket = buckets.find((item) => item.key === bucketKey);
      if (bucket) {
        bucket.value += orderValue;
      }

      order.items?.forEach((item) => {
        const name = item.product?.name || "Product unavailable";
        const quantity = Number(item.quantity || 0);
        const existing = topProductsMap.get(name) || { quantity: 0, revenue: 0 };
        topProductsMap.set(name, {
          quantity: existing.quantity + quantity,
          revenue: existing.revenue + quantity * (item.product?.offerPrice || 0),
        });
      });
    });

    const topProducts = Array.from(topProductsMap.entries())
      .map(([name, value]) => ({ name, ...value }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    const averageOrderValue = filteredOrders.length ? revenue / filteredOrders.length : 0;
    const peakBucket = buckets.reduce((best, item) => (item.value > best.value ? item : best), buckets[0] || { label: "None", value: 0 });
    const maxBucketValue = Math.max(...buckets.map((item) => item.value), 0);

    return {
      buckets,
      filteredOrders,
      revenue,
      paidRevenue,
      pendingRevenue,
      paidOrders,
      pendingOrders,
      totalOrders: filteredOrders.length,
      averageOrderValue,
      peakBucket,
      maxBucketValue,
      topProducts,
    };
  }, [normalizedOrders, selectedRange]);

  const maxBarHeight = 180;

  return (
    <div className="flex-1 min-h-[95vh] bg-gradient-to-br from-emerald-50 via-white to-amber-50 md:p-6 p-4 overflow-y-auto">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-primary font-semibold">Sales intelligence</p>
            <h2 className="text-3xl font-semibold text-gray-900 mt-2">Store Analytics</h2>
            <p className="text-gray-600 mt-2 max-w-2xl">
              Track revenue, order flow, and product performance in one place to spot busy hours, slow periods, and fast-moving items.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 bg-white/80 backdrop-blur rounded-2xl border border-gray-200 p-2 shadow-sm">
            {RANGE_OPTIONS.map((option) => (
              <button
                key={option.id}
                onClick={() => setSelectedRange(option.id)}
                className={`px-4 py-2 rounded-xl text-left transition-all ${
                  selectedRange === option.id
                    ? "bg-primary text-white shadow-md"
                    : "bg-transparent text-gray-600 hover:bg-gray-100"
                }`}
              >
                <span className="block text-sm font-semibold">{option.label}</span>
                <span className={`block text-[11px] ${selectedRange === option.id ? "text-white/80" : "text-gray-400"}`}>
                  {option.subtitle}
                </span>
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-gray-200 bg-white p-8 text-gray-500 shadow-sm">Loading analytics...</div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {[
                { label: "Revenue", value: formatCurrency(analytics.revenue), hint: `${analytics.totalOrders} orders in view` },
                // { label: "Average Ticket", value: formatCurrency(analytics.averageOrderValue), hint: "Per order average" },
                { label: "Paid Orders", value: analytics.paidOrders, hint: formatCurrency(analytics.paidRevenue) },
                { label: "Pending Orders", value: analytics.pendingOrders, hint: formatCurrency(analytics.pendingRevenue) },
              ].map((card) => (
                <div key={card.label} className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm">
                  <p className="text-sm text-gray-500">{card.label}</p>
                  <h3 className="text-3xl font-semibold text-gray-900 mt-2">{card.value}</h3>
                  <p className="text-sm text-gray-500 mt-2">{card.hint}</p>
                </div>
              ))}
            </div>

            <div className="grid xl:grid-cols-[2fr_1fr] gap-4">
              <div className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900">Revenue trend</h3>
                    <p className="text-sm text-gray-500">Peak bucket: {analytics.peakBucket?.label || "None"}</p>
                  </div>
                  <p className="text-sm text-gray-500">Scale changes automatically for the selected period</p>
                </div>

                {analytics.buckets.length === 0 || analytics.maxBucketValue === 0 ? (
                  <div className="rounded-2xl border border-dashed border-gray-200 p-8 text-gray-500 text-sm">No sales in this period yet.</div>
                ) : (
                  <div className="flex items-end gap-2 h-[260px] overflow-x-auto pb-2">
                    {analytics.buckets.map((bucket) => {
                      const height = Math.max((bucket.value / analytics.maxBucketValue) * maxBarHeight, bucket.value > 0 ? 8 : 2);
                      return (
                        <div key={bucket.key} className="min-w-[52px] flex-1 flex flex-col items-center justify-end gap-2">
                          <div className="text-[11px] text-gray-500 whitespace-nowrap">{formatCurrency(bucket.value)}</div>
                          <div
                            className="w-full rounded-t-2xl bg-gradient-to-t from-primary to-emerald-400 shadow-sm"
                            style={{ height: `${height}px` }}
                            title={`${bucket.label}: ${formatCurrency(bucket.value)}`}
                          />
                          <div className="text-[11px] text-gray-500 text-center leading-tight min-h-8">{bucket.label}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm space-y-5">
                <div>
                  <h3 className="text-xl font-semibold text-gray-900">Payment mix</h3>
                  <p className="text-sm text-gray-500">Paid vs pending order value</p>
                </div>

                <div className="space-y-4">
                  {[
                    { label: "Paid", value: analytics.paidRevenue, color: "bg-emerald-500" },
                    { label: "Pending", value: analytics.pendingRevenue, color: "bg-amber-400" },
                  ].map((item) => {
                    const total = analytics.revenue || 1;
                    const width = `${Math.max((item.value / total) * 100, item.value > 0 ? 8 : 0)}%`;
                    return (
                      <div key={item.label}>
                        <div className="flex items-center justify-between text-sm mb-2">
                          <span className="text-gray-600">{item.label}</span>
                          <span className="font-medium text-gray-900">{formatCurrency(item.value)}</span>
                        </div>
                        <div className="h-3 rounded-full bg-gray-100 overflow-hidden">
                          <div className={`h-full rounded-full ${item.color}`} style={{ width }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-2xl bg-gray-50 p-4 space-y-2">
                  <p className="text-sm text-gray-500">Most active bucket</p>
                  <p className="text-lg font-semibold text-gray-900">{analytics.peakBucket?.label || "No data"}</p>
                  <p className="text-sm text-gray-600">{formatCurrency(analytics.peakBucket?.value || 0)}</p>
                </div>
              </div>
            </div>

            <div className="grid xl:grid-cols-[1.4fr_1fr] gap-4">
              <div className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm">
                <h3 className="text-xl font-semibold text-gray-900">Top products</h3>
                <p className="text-sm text-gray-500 mt-1">Ranked by revenue contribution in the selected period.</p>

                <div className="mt-5 space-y-4">
                  {analytics.topProducts.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-gray-200 p-6 text-gray-500 text-sm">No product sales found in this period.</div>
                  ) : (
                    analytics.topProducts.map((product) => {
                      const maxRevenue = analytics.topProducts[0]?.revenue || 1;
                      const width = `${Math.max((product.revenue / maxRevenue) * 100, 8)}%`;
                      return (
                        <div key={product.name} className="space-y-2">
                          <div className="flex items-center justify-between gap-3 text-sm">
                            <p className="font-medium text-gray-800 truncate">{product.name}</p>
                            <p className="text-gray-500 whitespace-nowrap">{product.quantity} units</p>
                          </div>
                          <div className="h-3 rounded-full bg-gray-100 overflow-hidden">
                            <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400" style={{ width }} />
                          </div>
                          <p className="text-sm text-gray-500">{formatCurrency(product.revenue)}</p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm">
                <h3 className="text-xl font-semibold text-gray-900">Recent orders</h3>
                <p className="text-sm text-gray-500 mt-1">Most recent transactions in the selected period.</p>

                <div className="mt-5 space-y-3 max-h-[360px] overflow-y-auto pr-1">
                  {analytics.filteredOrders.slice(0, 6).map((order) => (
                    <div key={order._id} className="rounded-2xl border border-gray-200 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-medium text-gray-900">{order.address?.firstName || "Customer"} {order.address?.lastName || ""}</p>
                          <p className="text-sm text-gray-500">{new Date(order.createdAt).toLocaleString()}</p>
                        </div>
                        <p className="font-semibold text-gray-900">{formatCurrency(order.amount)}</p>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-sm text-gray-500">
                        <span>{order.paymentType}</span>
                        <span className={order.isPaid ? "text-emerald-600" : "text-amber-600"}>{order.isPaid ? "Paid" : "Pending"}</span>
                      </div>
                    </div>
                  ))}

                  {analytics.filteredOrders.length === 0 && (
                    <div className="rounded-2xl border border-dashed border-gray-200 p-6 text-gray-500 text-sm">No orders available for this period.</div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Analytics;