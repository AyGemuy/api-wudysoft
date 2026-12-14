/**
 * Lazy require: modul dimuat saat pertama dipakai, bukan saat route di-import.
 *   const sharp = lazy(() => require("sharp"));   // literal require → tetap ikut bundle webpack
 *   (await sharp()).resize(...)  /  sharp().resize(...)
 */
function lazy(load) {
  let mod;
  let done = false;
  return function () {
    if (!done) {
      const m = load();
      mod = m && m.__esModule && "default" in m ? m.default : m;
      done = true;
    }
    return mod;
  };
}

export { lazy };
