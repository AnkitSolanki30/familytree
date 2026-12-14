import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import store from "./redux/store";
import AppRoutes from "./routes";

const App = () => (
  <Provider store={store}>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AppRoutes />
      <ToastContainer position="top-right" autoClose={4000} newestOnTop />
    </BrowserRouter>
  </Provider>
);

export default App;
