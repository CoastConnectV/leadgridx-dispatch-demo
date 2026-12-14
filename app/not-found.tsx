import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg rounded-3xl border border-line bg-foam p-8">
      <p className="font-display text-3xl text-gulf-deep">That page is not on the board.</p>
      <Link href="/" className="mt-4 inline-flex text-sm font-semibold text-gulf">
        Back to today
      </Link>
    </div>
  );
}
