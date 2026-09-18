import { type NextRequest, NextResponse } from "next/server";
import { getViewer } from "@/lib/auth/viewer";
import { readerSettingsSchema } from "@/lib/reader-settings/schema";
import { getUserRepository } from "@/lib/users";

/** Reading settings stored with the signed-in reader's account. */
export async function GET() {
  const viewer = await getViewer();
  if (viewer.kind !== "user") return NextResponse.json({ error: "Sign in to sync settings." }, { status: 401 });
  const settings = await getUserRepository().getReaderSettings(viewer.user.id);
  return NextResponse.json({ settings });
}

export async function PUT(request: NextRequest) {
  const viewer = await getViewer();
  if (viewer.kind !== "user") return NextResponse.json({ error: "Sign in to sync settings." }, { status: 401 });

  const parsed = readerSettingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Those settings aren't valid." }, { status: 400 });

  await getUserRepository().saveReaderSettings(viewer.user.id, parsed.data);
  return NextResponse.json({ settings: parsed.data });
}
