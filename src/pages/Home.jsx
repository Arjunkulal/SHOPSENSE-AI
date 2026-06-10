import Banner from "../components/Banner";
import BestSeller from "../components/BestSeller";
import Category from "../components/Category";
import NewsLetter from "../components/NewsLetter";

const Home = () => {
  return (
    <div className="mt-10">
      <Banner />

      {/* <section className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-[#d7e3df] p-5 shadow-sm">
          <p className="text-sm text-gray-500">Inventory Accuracy</p>
          <h3 className="text-3xl font-semibold mt-2">98.6%</h3>
          <p className="text-sm text-gray-600 mt-2">Live stock sync across storefront and admin desk.</p>
        </div>
        <div className="rounded-2xl bg-white border border-[#d7e3df] p-5 shadow-sm">
          <p className="text-sm text-gray-500">Orders Processed</p>
          <h3 className="text-3xl font-semibold mt-2">1,284</h3>
          <p className="text-sm text-gray-600 mt-2">Track every order from billing to delivery status.</p>
        </div>
        <div className="rounded-2xl bg-white border border-[#d7e3df] p-5 shadow-sm">
          <p className="text-sm text-gray-500">Average Fulfillment Time</p>
          <h3 className="text-3xl font-semibold mt-2">22 min</h3>
          <p className="text-sm text-gray-600 mt-2">Faster dispatch with a centralized order queue.</p>
        </div>
      </section> */}

      <Category />
      <BestSeller />
      <NewsLetter />
    </div>
  );
};
export default Home;
