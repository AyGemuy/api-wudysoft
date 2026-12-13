import NextAuth from "next-auth";
import { createAuthOptions } from "@/lib/auth";
import { normalizeNextAuthRequest } from "@/lib/authOrigin";

export default async function handler(req, res) {
  const { reqForNextAuth, actualOrigin, canonicalOrigin } = normalizeNextAuthRequest(req);
  const options = createAuthOptions({ actualOrigin, canonicalOrigin });
  return NextAuth(reqForNextAuth, res, options);
}
