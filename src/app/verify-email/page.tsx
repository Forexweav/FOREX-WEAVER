import Link from "next/link";
import { Shell } from "@/components/Shell";
import { verifyEmailAction } from "@/app/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verify email", robots: { index: false } };

export default async function Verify({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const ok = token ? await verifyEmailAction(token) : false;
  return (
    <Shell>
      <div className="card mx-auto max-w-md text-center">
        <h1 className="mb-2 text-2xl font-bold">{ok ? "Email verified" : "Link not valid"}</h1>
        <p className="mb-4">{ok ? "Thanks — your email address is confirmed." : "This verification link is invalid or has expired. Request a new one from your dashboard."}</p>
        <Link href="/dashboard" className="btn">Go to dashboard</Link>
      </div>
    </Shell>
  );
}
