import { Shell } from "@/components/Shell";
import { TermsContent } from "@/components/TermsContent";

export const metadata = { title: "Terms and Conditions", description: "Forex Weaver Terms and Conditions." };

export default function TermsPage() {
  return (
    <Shell>
      <article className="mx-auto max-w-3xl">
        <h1 className="mb-3 text-2xl font-bold">Forex Weaver Terms and Conditions</h1>
        <div className="card"><TermsContent /></div>
      </article>
    </Shell>
  );
}
