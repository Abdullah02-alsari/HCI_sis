import type { Transcript } from '../types/transcript';
import { parseTranscriptMetadata } from '../utils/transcript';
import { extractPdfRows, parseTranscriptRows } from '../utils/transcriptRows';

export async function readTranscriptFile(file: File): Promise<Transcript> {
  if (file.size > 10 * 1024 * 1024) throw new Error('Choose a transcript smaller than 10 MB.');
  let text: string;
  if (/\.pdf$/i.test(file.name)) {
    const pdfjs = await import('pdfjs-dist');
    const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    try {
      const document = await task.promise;
      if (document.numPages > 50) throw new Error('Choose a transcript with at most 50 pages.');
      const pages: string[] = [];
      for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
        const page = await document.getPage(pageNumber);
        const content = await page.getTextContent();
        pages.push(extractPdfRows(content.items.filter((item): item is Extract<typeof item, { str: string }> => 'str' in item)));
      }
      text = pages.join('\n');
    } finally { await task.destroy(); }
  } else if (/\.(csv|tsv|txt)$/i.test(file.name)) text = await file.text();
  else throw new Error('Choose a PDF, CSV, TSV, or text transcript.');
  const { entries, warnings } = parseTranscriptRows(text);
  if (!entries.length) throw new Error('No course rows could be read. For a scanned PDF, export a text PDF or use CSV: course code, title, credits, grade.');
  if (entries.every(entry => entry.outcome === 'unknown')) throw new Error('Course codes were found, but the grade columns could not be identified reliably. Upload the original text PDF or a CSV with Course Code, Title, Credits, Grade headers.');
  return { entries, ...parseTranscriptMetadata(text), sourceName: file.name, confirmed: true, parserVersion: 2, importWarnings: warnings };
}
