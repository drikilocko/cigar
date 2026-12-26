/**
 * In-browser text reading with Tesseract (free, the photo never leaves the device).
 * Loaded only when a scan runs; the engine and language data are cached by the browser.
 */
type Worker = { recognize: (img: string) => Promise<{ data: { text: string } }> };
let worker: Promise<Worker> | undefined;

function getWorker(): Promise<Worker> {
  worker ??= import('tesseract.js').then((t) => t.createWorker('eng') as unknown as Promise<Worker>);
  worker.catch(() => (worker = undefined));
  return worker;
}

export async function readText(uri: string): Promise<string[]> {
  try {
    const w = await getWorker();
    const { data } = await w.recognize(uri);
    return data.text.split('\n').filter((l) => l.trim());
  } catch {
    return [];
  }
}
