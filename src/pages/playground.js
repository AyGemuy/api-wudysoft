import Seo from "@/components/Seo";
import Playground from "@/components/playground/Playground";
import { tokenFromHeaders } from "@/lib/authToken";

export async function getServerSideProps(context) {
  const user = await tokenFromHeaders(context.req.headers);

  if (!user) {
    return {
      redirect: {
        destination: `/auth?next=${encodeURIComponent(context.resolvedUrl || "/playground")}`,
        permanent: false,
      },
    };
  }
  return { props: {} };
}

export default function PlaygroundPage() {
  return (
    <>
      <Seo
        title="API Playground"
        path="/playground"
        label="PLAYGROUND"
        description="Terminal interaktif untuk mencoba endpoint OpenAPI, mengirim request, dan melihat respons secara real-time."
        noindex
      />
      <Playground />
    </>
  );
}
