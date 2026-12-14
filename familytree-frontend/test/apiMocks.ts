import { instance } from "../src/utils/apiCalls";

type Handler = any | ((url: string, config?: any) => any);

/**
 * Mocks instance.get by URL. Values are response bodies ({ data, msg, ... }) or functions returning one.
 * Unknown URLs reject with 404 so missing mocks fail loudly.
 */
export function mockGet(routes: Record<string, Handler>) {
  return vi.spyOn(instance, "get").mockImplementation(async (url: string, config?: any) => {
    const key = Object.keys(routes).find((k) => k === url) ?? Object.keys(routes).find((k) => k.endsWith("*") && url.startsWith(k.slice(0, -1)));
    if (!key) throw Object.assign(new Error(`No mock for GET ${url}`), { response: { status: 404, data: { message: "Not found" } } });
    const value = routes[key];
    const body = typeof value === "function" ? value(url, config) : value;
    return { status: 200, data: body };
  });
}

export const ok = (status: number, data: any, extra: Record<string, any> = {}) => ({ status, data: { msg: "Saved.", data, ...extra } });

export const reject404 = () => Promise.reject(Object.assign(new Error("404"), { response: { status: 404, data: { message: "Not found" } } }));
