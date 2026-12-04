import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { getStaff, can } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { sniffImage } from "@/lib/image-meta";
import { isSameOrigin } from "@/lib/security";
import { slugify } from "@/lib/utils";
import { logActivity } from "@/lib/admin/activity";

const MAX_BYTES = 5 * 1024 * 1024;

/** Media library listing for the picker (staff only, RLS-enforced). */
export async function GET(req: NextRequest) {
  const staff = await getStaff();
  if (!staff || !can(staff, "media.upload", "media.manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const supabase = await createClient();
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") ?? 1) || 1);
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  let query = supabase.from("media").select("id,url,file_name,alt_text,caption,width,height,size_bytes,mime_type,created_at", { count: "exact" }).order("created_at", { ascending: false });
  if (q) query = query.or(`file_name.ilike.%${q.replace(/[%,()]/g, "")}%,alt_text.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const { data, count, error } = await query.range((page - 1) * 30, page * 30 - 1);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ items: data, total: count ?? 0 });
}

/** Validated image upload → Supabase Storage (bucket "media") + media row. */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req.headers.get("origin"), req.headers.get("host"))) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const staff = await getStaff();
  if (!staff || !can(staff, "media.upload")) return NextResponse.json({ error: "You don’t have permission to upload." }, { status: 403 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file received." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Images must be 5 MB or smaller." }, { status: 413 });
  if (file.size === 0) return NextResponse.json({ error: "The file is empty." }, { status: 400 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const info = sniffImage(bytes);
  if (!info) return NextResponse.json({ error: "Only JPEG, PNG, WebP, AVIF or GIF images are allowed." }, { status: 415 });
  if (info.width && info.height && (info.width > 12000 || info.height > 12000)) {
    return NextResponse.json({ error: "Image dimensions are too large (max 12,000px)." }, { status: 400 });
  }

  const alt = String(form?.get("alt") ?? "").trim().slice(0, 300) || null;
  const folder = slugify(String(form?.get("folder") ?? "general")) || "general";
  const base = slugify(file.name.replace(/\.[^.]+$/, "")).slice(0, 60) || "image";
  const now = new Date();
  const path = `${folder}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID().slice(0, 8)}-${base}.${info.ext}`;

  const supabase = await createClient();
  const { error: upErr } = await supabase.storage.from("media").upload(path, bytes, { contentType: info.mime, cacheControl: "31536000", upsert: false });
  if (upErr) return NextResponse.json({ error: upErr.message }, { status: 400 });
  const { data: pub } = supabase.storage.from("media").getPublicUrl(path);

  const { data: row, error } = await supabase
    .from("media")
    .insert({
      bucket: "media", path, url: pub.publicUrl, file_name: `${base}.${info.ext}`, mime_type: info.mime, size_bytes: file.size,
      width: info.width, height: info.height, alt_text: alt, folder, uploaded_by: staff.id,
    })
    .select("id,url,file_name,alt_text,caption,width,height,size_bytes,mime_type,created_at")
    .single();
  if (error) {
    await supabase.storage.from("media").remove([path]);
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  await logActivity(supabase, staff, "upload", "media", row.id, `uploaded image “${row.file_name}”`);
  return NextResponse.json({ item: row });
}
