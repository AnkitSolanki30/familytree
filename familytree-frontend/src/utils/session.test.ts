import { clearSession, getSelectedTree, isSignedIn, onSignedOutElsewhere, saveSession, setSelectedTree } from "./session";

describe("session", () => {
  afterEach(() => clearSession());

  it("saves and clears the token", () => {
    expect(isSignedIn()).toBe(false);
    saveSession("abc", true);
    expect(isSignedIn()).toBe(true);
    clearSession();
    expect(isSignedIn()).toBe(false);
  });

  it("remembers the selected tree", () => {
    setSelectedTree("507f1f77bcf86cd799439011");
    expect(getSelectedTree()).toBe("507f1f77bcf86cd799439011");
  });

  it("notifies when another tab signs out", () => {
    const handler = vi.fn();
    const stop = onSignedOutElsewhere(handler);
    window.dispatchEvent(new StorageEvent("storage", { key: "ft_logout", newValue: "1" }));
    window.dispatchEvent(new StorageEvent("storage", { key: "other", newValue: "1" }));
    expect(handler).toHaveBeenCalledTimes(1);
    stop();
  });
});
