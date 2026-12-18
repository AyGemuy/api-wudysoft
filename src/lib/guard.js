/** getServerSideProps untuk halaman yang wajib login. member:true → akun tamu ditolak. */
import { tokenFromHeaders } from "@/lib/authToken";
import { safeNext } from "@/lib/safeNext";

/** open(ctx) → true bila request ini boleh tanpa login (mis. tab publik di halaman yang dijaga). */
function requireAuth(path, { member = false, open } = {}) {
  return async function getServerSideProps(ctx) {
    const { req, resolvedUrl } = ctx;
    if (open?.(ctx)) return { props: {} };
    // Cara baca sesi disamakan dengan middleware, supaya keduanya tidak saling lempar redirect.
    const user = await tokenFromHeaders(req.headers);
    // Pakai URL yang sebenarnya diminta (lengkap dengan query); tetap disanitasi agar aman.
    const next = encodeURIComponent(safeNext(resolvedUrl, path));
    if (!user) return { redirect: { destination: `/auth?next=${next}`, permanent: false } };
    if (member && user.isGuest) return { redirect: { destination: `/auth?next=${next}&member=1`, permanent: false } };
    return { props: {} };
  };
}

export { requireAuth };
