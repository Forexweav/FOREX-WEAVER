import { desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/db";
import { Shell } from "@/components/Shell";
import { requireUser } from "@/lib/guard";
import { saveImage, deleteImage, UploadError } from "@/lib/uploads";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profit screenshots" };

async function uploadProfitScreenshot(formData: FormData) {
  "use server";
  const user = await requireUser();
  const file = formData.get("image");
  const caption = String(formData.get("caption") ?? "").trim();
  if (!(file instanceof File) || file.size === 0) redirect("/profit-uploads?error=missing");
  if (caption.length > 300) redirect("/profit-uploads?error=caption");
  let filePath: string;
  try {
    filePath = await saveImage(Buffer.from(await file.arrayBuffer()), "profit");
  } catch (error) {
    if (error instanceof UploadError) redirect("/profit-uploads?error=file");
    throw error;
  }
  try {
    await getDb().insert(schema.profitUploads).values({
      userId: user.id,
      filePath,
      caption: caption || null,
      moderation: "visible",
    });
  } catch (error) {
    await deleteImage(filePath);
    throw error;
  }
  revalidatePath("/profit-uploads");
  redirect("/profit-uploads?uploaded=1");
}

export default async function ProfitUploadsPage({ searchParams }: { searchParams: Promise<{ uploaded?: string; error?: string }> }) {
  const user = await requireUser();
  const params = await searchParams;
  const items = await getDb().select({
    id: schema.profitUploads.id,
    caption: schema.profitUploads.caption,
    moderation: schema.profitUploads.moderation,
    createdAt: schema.profitUploads.createdAt,
  }).from(schema.profitUploads)
    .where(eq(schema.profitUploads.userId, user.id))
    .orderBy(desc(schema.profitUploads.createdAt))
    .limit(50);

  return <Shell user={user}>
    <div className="mb-5">
      <h1 className="text-2xl font-bold">Profit screenshots</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Upload and privately review screenshots you choose to share. Only your account can view these files.</p>
    </div>
    {params.uploaded && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">Your screenshot was uploaded.</p>}
    {params.error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{params.error === "missing" ? "Choose an image before uploading." : params.error === "caption" ? "Captions must be 300 characters or fewer." : "Upload failed. Use a PNG, JPEG or WebP image up to 2 MB."}</p>}
    <form action={uploadProfitScreenshot} encType="multipart/form-data" className="card mb-6 max-w-2xl space-y-4">
      <div><label htmlFor="image" className="label">Screenshot</label><input id="image" name="image" type="file" accept="image/png,image/jpeg,image/webp" required className="input"/><p className="mt-1 text-xs text-slate-500">PNG, JPEG or WebP · maximum 2 MB.</p></div>
      <div><label htmlFor="caption" className="label">Caption (optional)</label><input id="caption" name="caption" maxLength={300} className="input" placeholder="Add a short note about this result"/></div>
      <button className="btn" type="submit">Upload screenshot</button>
    </form>
    <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
      Screenshots are user-submitted and are not independently verified trading results, account statements or proof of earnings.
    </div>
    <h2 className="mb-3 text-lg font-semibold">Your uploads</h2>
    {items.length === 0 ? <p className="card text-sm text-slate-500">You have not uploaded any screenshots yet.</p> : <div className="grid gap-4 sm:grid-cols-2">{items.map((item) => <article key={item.id} className="card">
      <a href={`/api/profit-upload/${item.id}`} target="_blank" rel="noreferrer" className="block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/profit-upload/${item.id}`} alt="Your submitted profit screenshot" className="max-h-80 w-full rounded-lg object-contain" loading="lazy"/>
      </a>
      {item.caption && <p className="mt-3 whitespace-pre-wrap text-sm">{item.caption}</p>}
      <p className="mt-2 text-xs text-slate-500">{item.createdAt.toLocaleString()} · {item.moderation}</p>
    </article>)}</div>}
  </Shell>;
}
