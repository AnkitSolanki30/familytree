import { render } from "@testing-library/react";
import { ReactElement } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import { makeStore } from "../src/redux/store";

export const ownerTree = {
  _id: "507f1f77bcf86cd799439011",
  name: "Sharma Parivar",
  description: "Our family",
  role: "OWNER",
  permissions: ["tree.view", "tree.edit", "tree.delete", "people.view", "people.create", "people.edit", "people.delete"],
  usage: { people: 12, peopleLimit: 250, storageBytes: 0, storageLimit: 2147483648 },
};

export const viewerTree = { ...ownerTree, role: "VIEWER", permissions: ["tree.view", "people.view"] };

export const testUser = {
  _id: "507f1f77bcf86cd799439012",
  name: "Arjun Sharma",
  email: "arjun@example.com",
  phone: null,
  phoneMasked: "",
  timeZone: "Asia/Kolkata",
  language: "en",
  dateFormat: "DD MMM YYYY",
  onboarding: { step: 0, completed: false },
};

interface Options {
  route?: string;
  path?: string;
  state?: any;
  extraRoutes?: Array<{ path: string; element: ReactElement }>;
  /** Render a toast container next to the routes (survives navigation). */
  withToasts?: boolean;
}

/** Renders with a fresh Redux store and a memory router. Returns the store for assertions. */
export function renderWithProviders(ui: ReactElement, { route = "/", path = "*", state, extraRoutes = [], withToasts = false }: Options = {}) {
  const store = makeStore(state);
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
  return { ...result, store };
}

export const signedInState = (tree: any = ownerTree, trees: any[] = [tree]) => ({
  common: { userProfile: testUser, trees, currentTree: tree, permissions: tree?.permissions ?? [], searchText: "" },
});
