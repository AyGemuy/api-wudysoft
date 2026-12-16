/** getServerSideProps untuk halaman yang wajib login. member:true → akun tamu ditolak. */
import { tokenFromHeaders } from "@/lib/authToken";

function requireAuth(path, { member = false } = {}) {
  return async function getServerSideProps({ req }) {
    // Cara baca sesi disamakan dengan middleware, supaya keduanya tidak saling lempar redirect.
    const user = await tokenFromHeaders(req.headers);
    const next = encodeURIComponent(path);
    if (!user) return { redirect: { destination: `/auth?next=${next}`, permanent: false } };
    if (member && user.isGuest) return { redirect: { destination: `/auth?next=${next}&member=1`, permanent: false } };
    return { props: {} };
  };
}

export { requireAuth };
