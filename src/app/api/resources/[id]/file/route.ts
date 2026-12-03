import { NextResponse } from "next/server";
import { getCaller } from "@/lib/recordingPackages.server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const STAFF = ["lecturer", "admin", "superadmin", "developer"];

/**
 * Streams a resource's file through the LMS address, for networks that block Firebase Storage.
 * Staff, or students with a live enrollment in the resource's course.
 * POST, not GET: the service worker caches same-origin GETs, which would keep private files on the device.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const caller = await getCaller(req);
  if (!caller.ok) return NextResponse.json({ error: caller.error }, { status: caller.status });
  const { id } = await params;
  const resource = (await caller.db.collection("resources").doc(id).get()).data();
  if (!resource) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (!STAFF.includes(caller.role)) {
    const mine = await caller.db.collection("enrollments").where("userId", "==", caller.uid).get();
    const allowed = mine.docs.some(d => {
      const e = d.data();
      if (e.courseId !== resource.courseId || !["active", "completed"].includes(e.status)) return false;
      const until = e.validUntil ? (e.validUntil.toDate?.() ?? new Date(e.validUntil)) : null;
      return !until || until > new Date();
    });
    if (!allowed) return NextResponse.json({ error: "Not enrolled in this course" }, { status: 403 });
  }

  // Only ever fetch from our own bucket, so a resource link can't point this server elsewhere.
  let file: URL | null = null;
  try { file = new URL(resource.url); } catch {}
  const prefix = `/v0/b/${process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET}/o/`;
  if (file?.origin !== "https://firebasestorage.googleapis.com" || !file.pathname.startsWith(prefix)) {
    return NextResponse.json({ error: "Not an LMS file" }, { status: 400 });
  }

  const upstream = await fetch(file, { redirect: "error", cache: "no-store" }).catch(() => null);
  if (!upstream?.ok || !upstream.body) return NextResponse.json({ error: "Could not load the file" }, { status: 502 });
  const length = upstream.headers.get("content-length");
  return new Response(upstream.body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Cache-Control": "no-store",
      ...(length ? { "Content-Length": length } : {}),
    },
  });
}
