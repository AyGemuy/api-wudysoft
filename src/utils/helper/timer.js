/** Jeda async (ms). */
function sleep(ms) {
  return new Promise(function (resolve) {
    return setTimeout(resolve, ms);
  });
}

/** Ulangi `fn` sampai berhasil (maks `times`), jeda bertambah tiap percobaan. */
async function retry(fn, { times = 3, ms = 500 } = {}) {
  let err;
  for (let i = 0; i < times; i++) {
    try {
      return await fn(i);
    } catch (e) {
      err = e;
      if (i < times - 1) await sleep(ms * (i + 1));
    }
  }
  throw err;
}

export { sleep, retry };
