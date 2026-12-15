import { render } from "@testing-library/react";
import { ReactElement } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import { makeStore } from "../src/redux/store";

export const superAdmin = {
  _id: "507f1f77bcf86cd799439021",
  name: "Ankit Solanki",
  email: "owner@example.com",
  userType: "ADMIN" as const,
  adminRole: "super_admin" as const,
};

export const supportAdmin = { ...superAdmin, _id: "507f1f77bcf86cd799439022", name: "Support Person", adminRole: "support" as const };

interface Options {
  route?: string;
  path?: string;
  preloadedState?: any;
  extraRoutes?: Array<{ path: string; element: ReactElement }>;
  withToasts?: boolean;
}

/** Renders with a fresh Redux store and a memory router. Returns the store for assertions. */
export function renderWithProviders(ui: ReactElement, options: Options = {}) {
  const { route = "/", path = "/", preloadedState, extraRoutes = [], withToasts } = options;
  const store = makeStore(preloadedState);
  const result = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[route]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path={path} element={ui} />
          {extraRoutes.map((r) => (
            <Route key={r.path} path={r.path} element={r.element} />
          ))}
        </Routes>
        {withToasts ? <ToastContainer /> : null}
      </MemoryRouter>
    </Provider>,
  );
  return { store, ...result };
}
