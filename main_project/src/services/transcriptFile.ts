import type { Transcript } from '../types/transcript';
import { parseTranscriptText, parseTranscriptMetadata } from '../utils/transcript';

export async function readTranscriptFile(file: File): Promise<Transcript> {
  if (file.size > 10 * 1024 * 1024) throw new Error('Choose a transcript smaller than 10 MB.');
  let text: string;
  if (/\.pdf$/i.test(file.name)) {
    const pdfjs = await import('pdfjs-dist');
    const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    const document = await task.promise;
    try {
      if (document.numPages > 50) throw new Error('Choose a transcript with at most 50 pages.');
      const pages: string[] = [];
      for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
        const page = await document.getPage(pageNumber);
        const content = await page.getTextContent();
        let previousY: number | undefined; let line = ''; const lines: string[] = [];
        for (const item of content.items) {
          if (!('str' in item)) continue;
          const y = item.transform[5];
          if (previousY !== undefined && Math.abs(previousY - y) > 3) { lines.push(line); line = ''; }
          line += ` ${item.str}`; previousY = y;
          if (item.hasEOL) { lines.push(line); line = ''; previousY = undefined; }
        }
        if (line) lines.push(line);
        pages.push(lines.join('\n'));
      }
      text = pages.join('\n');
    } finally { await task.destroy(); }
  } else if (/\.(csv|tsv|txt)$/i.test(file.name)) text = await file.text();
  else throw new Error('Choose a PDF, CSV, TSV, or text transcript.');
  const entries = parseTranscriptText(text);
  if (!entries.length) throw new Error('No course rows could be read. For a scanned PDF, export a text PDF or use CSV: course code, title, credits, grade.');
  return { entries, ...parseTranscriptMetadata(text), sourceName: file.name, confirmed: true };
}
