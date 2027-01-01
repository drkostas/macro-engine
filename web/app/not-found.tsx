import Link from "next/link";
import { Sandwich } from "@/components/look/sandwich";

export default function NotFound() {
  return (
    <main className="edge grid flex-1 content-center gap-x-16 gap-y-12 py-12 md:grid-cols-[minmax(0,400px)_minmax(0,1fr)] md:items-center">
      <div>
        <h1 className="title">Nothing in here</h1>
        <p className="mb-7 mt-2.5">There is no page at this address.</p>
        <Link href="/dashboard" className="btn">
          Back to today
        </Link>
      </div>
      <Sandwich name="Bread with nothing in it" goal={1} layers={[]} empty="404" />
    </main>
  );
}
