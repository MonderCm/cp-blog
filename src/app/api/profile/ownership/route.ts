import { NextResponse } from "next/server";
import { getVisitorSlug } from "@/lib/visitor";

export async function GET() {
  const slug = await getVisitorSlug();
  return NextResponse.json(
    { canEdit: Boolean(slug), slug },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
