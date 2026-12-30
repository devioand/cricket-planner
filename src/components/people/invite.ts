import { toaster } from "@/components/ui/toaster";

/**
 * Open the phone's share sheet, or copy the message where there is none.
 * `path` is a page of this app.
 */
export async function shareMessage(text: string, path?: string): Promise<void> {
  const url = path && `${window.location.origin}${path}`;
  if (navigator.share) {
    try {
      await navigator.share(url ? { text, url } : { text });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // they closed it
    }
  }
  try {
    await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
    toaster.create({ type: "success", title: "Copied. Paste it in your group chat." });
  } catch {
    toaster.create({ type: "error", title: "Couldn’t share it from this browser." });
  }
}
