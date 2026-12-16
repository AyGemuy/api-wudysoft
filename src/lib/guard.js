/** getServerSideProps untuk halaman yang wajib login. member:true → akun tamu ditolak. */
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

function requireAuth(path, { member = false } = {}) {
  return async function getServerSideProps({ req, res }) {
    let user = null;
    try {
      user = (await getServerSession(req, res, authOptions))?.user || null;
    } catch {}
    const next = encodeURIComponent(path);
    if (!user) return { redirect: { destination: `/auth?next=${next}`, permanent: false } };
    if (member && user.isGuest) return { redirect: { destination: `/auth?next=${next}&member=1`, permanent: false } };
    return { props: {} };
  };
}

export { requireAuth };
