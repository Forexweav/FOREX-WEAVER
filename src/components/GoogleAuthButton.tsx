import Link from "next/link";

export function GoogleAuthButton({ intent = "login" }: { intent?: "login" | "link" }) {
  const label = intent === "link" ? "Connect Google account" : "Continue with Google";
  return (
    <Link
      href={`/api/auth/google/start?intent=${intent}`}
      className="btn-secondary flex w-full items-center justify-center gap-2"
    >
      <span aria-hidden className="font-bold">G</span>
      {label}
    </Link>
  );
}
