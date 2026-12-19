import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, vi } from "vitest";

// Test files that run in the plain `node` environment (pure-logic suites) have no `window`.
// Every stub below is browser-only, so it is skipped there.
const hasDom = typeof window !== "undefined";

/** An in-memory `Storage`, for runtimes where `window.localStorage` is missing or unusable. */
function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key) => (store.has(key) ? (store.get(key) as string) : null),
    key: (index) => Array.from(store.keys())[index] ?? null,
    removeItem: (key) => void store.delete(key),
    setItem: (key, value) => void store.set(key, String(value)),
  };
}

/**
 * Newer Node releases ship an experimental global `localStorage` that shadows jsdom's and is
 * `undefined` unless `--localstorage-file` is passed, so `window.localStorage.clear()` throws.
 * Install a working store whenever the real one is not usable.
 */
function ensureStorage(name: "localStorage" | "sessionStorage") {
  const current = (window as unknown as Record<string, Storage | undefined>)[name];
  if (current && typeof current.clear === "function") return;
  Object.defineProperty(window, name, {
    configurable: true,
    writable: true,
    value: createMemoryStorage(),
  });
}

// ── matchMedia ────────────────────────────────────────────────────────────────
// jsdom does not implement window.matchMedia. Stub it once so components that
// read the system colour-scheme preference do not throw.
if (hasDom) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

// ── Clipboard ─────────────────────────────────────────────────────────────────
// navigator.clipboard is undefined in jsdom. Provide a writable mock so any
// test can spy on writeText / readText without an Object.defineProperty dance.
const clipboardWriteText = vi.fn().mockResolvedValue(undefined);
const clipboardReadText  = vi.fn().mockResolvedValue("");

if (hasDom) {
  Object.defineProperty(navigator, "clipboard", {
    writable: true,
    configurable: true,
    value: {
      writeText: clipboardWriteText,
      readText:  clipboardReadText,
    },
  });
  ensureStorage("localStorage");
  ensureStorage("sessionStorage");
}

// ── localStorage / sessionStorage ────────────────────────────────────────────
// jsdom ships a real Storage implementation, but tests that call
// vi.stubGlobal("window", …) replace it. Reset both stores between tests so
// residual entries never leak across suites.
beforeEach(() => {
  if (!hasDom) return;
  ensureStorage("localStorage");
  ensureStorage("sessionStorage");
  window.localStorage.clear();
  window.sessionStorage.clear();
});

// Reset the clipboard mocks between tests so call counts don't accumulate.
afterEach(() => {
  clipboardWriteText.mockClear();
  clipboardReadText.mockClear();
});
