import { tmpdir } from 'node:os';
import { createWorker } from 'tesseract.js';
import mammoth from 'mammoth';
import {
  extractText,
  getDocumentProxy,
  inspectPages,
  renderPageAsImage,
} from 'unpdf';

export const MAX_RESUME_FILE_BYTES = 4 * 1024 * 1024;

const MIN_MEANINGFUL_PDF_PAGE_CHARACTERS = 20;
const PDF_MIME_TYPES = new Set(['application/pdf', 'application/x-pdf']);
const DOCX_MIME_TYPES = new Set([
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const GENERIC_MIME_TYPES = new Set(['', 'application/octet-stream']);

export class ResumeFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ResumeFileError';
  }
}

function getExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  return lastDot >= 0 ? filename.slice(lastDot).toLowerCase() : '';
}

function hasSignature(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) {
    return false;
  }

  return signature.every((value, index) => bytes[index] === value);
}

function isPdfSignature(bytes: Uint8Array): boolean {
  return hasSignature(bytes, [0x25, 0x50, 0x44, 0x46]);
}

function isZipSignature(bytes: Uint8Array): boolean {
  return (
    hasSignature(bytes, [0x50, 0x4b, 0x03, 0x04]) ||
    hasSignature(bytes, [0x50, 0x4b, 0x05, 0x06]) ||
    hasSignature(bytes, [0x50, 0x4b, 0x07, 0x08])
  );
}

function isPasswordError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const name = 'name' in error ? String(error.name) : '';
  const message = error instanceof Error ? error.message.toLowerCase() : '';

  return (
    name === 'PasswordException' ||
    message.includes('password') ||
    message.includes('encrypted')
  );
}

function requireExtractedText(text: string, fileKind: 'PDF' | 'DOCX'): string {
  const extracted = text.replace(/\u0000/g, '').trim();

  if (!extracted) {
    throw new ResumeFileError(
      `No readable text was found in the ${fileKind} resume. If the file is scanned or empty, paste the resume text instead.`,
    );
  }

  return extracted;
}

function hasMeaningfulPdfText(text: string): boolean {
  return (
    (text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >=
    MIN_MEANINGFUL_PDF_PAGE_CHARACTERS
  );
}

async function extractPdfText(bytes: Uint8Array): Promise<string> {
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>> | undefined;
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  let isOcrAttempt = false;

  try {
    pdf = await getDocumentProxy(bytes.slice());
    const { text: pages } = await extractText(pdf, { mergePages: false });

    if (pages.every(hasMeaningfulPdfText)) {
      return requireExtractedText(pages.join('\n'), 'PDF');
    }

    const { pages: pageDetails } = await inspectPages(pdf);
    const scannedPageNumbers = pages.flatMap((pageText, index) =>
      !hasMeaningfulPdfText(pageText) && pageDetails[index]?.imageCount
        ? [index + 1]
        : [],
    );

    if (scannedPageNumbers.length === 0) {
      return requireExtractedText(pages.join('\n'), 'PDF');
    }

    isOcrAttempt = true;
    worker = await createWorker('eng', 1, { cachePath: tmpdir() });

    for (const pageNumber of scannedPageNumbers) {
      const image = await renderPageAsImage(pdf, pageNumber, {
        canvasImport: async () => import('@napi-rs/canvas'),
        scale: 2,
        maxCanvasPixels: 16_777_216,
      });
      const { data } = await worker.recognize(Buffer.from(image));
      pages[pageNumber - 1] = data.text;
    }

    return requireExtractedText(pages.join('\n'), 'PDF');
  } catch (error) {
    if (error instanceof ResumeFileError) {
      throw error;
    }

    if (isPasswordError(error)) {
      throw new ResumeFileError(
        'This PDF is password-protected. Remove the password or paste the resume text instead.',
      );
    }

    throw new ResumeFileError(
      isOcrAttempt
        ? 'The scanned PDF could not be processed for OCR. Please try another file or paste the resume text.'
        : 'The PDF file is corrupted or could not be read.',
    );
  } finally {
    try {
      if (worker) {
        await worker.terminate();
      }
    } finally {
      if (pdf) {
        await pdf.loadingTask.destroy();
      }
    }
  }
}

async function extractDocxText(bytes: Uint8Array): Promise<string> {
  try {
    const result = await mammoth.extractRawText({
      buffer: Buffer.from(bytes),
    });
    return requireExtractedText(result.value, 'DOCX');
  } catch (error) {
    if (error instanceof ResumeFileError) {
      throw error;
    }

    if (isPasswordError(error)) {
      throw new ResumeFileError(
        'This DOCX file is password-protected. Remove the password or paste the resume text instead.',
      );
    }

    throw new ResumeFileError(
      'The DOCX file is corrupted or could not be read.',
    );
  }
}

export async function extractResumeText(input: {
  filename: string;
  mimeType: string;
  bytes: Uint8Array;
}): Promise<string> {
  const extension = getExtension(input.filename);
  const mimeType = input.mimeType.trim().toLowerCase();

  if (extension !== '.pdf' && extension !== '.docx') {
    throw new ResumeFileError('Resume file must be a .pdf or .docx document.');
  }

  if (input.bytes.byteLength === 0) {
    throw new ResumeFileError('The uploaded resume file is empty.');
  }

  if (extension === '.pdf') {
    if (!PDF_MIME_TYPES.has(mimeType) && !GENERIC_MIME_TYPES.has(mimeType)) {
      throw new ResumeFileError(
        'Resume file MIME type must be application/pdf.',
      );
    }

    if (!isPdfSignature(input.bytes)) {
      throw new ResumeFileError('The uploaded file is not a valid PDF.');
    }

    return extractPdfText(input.bytes);
  }

  if (!DOCX_MIME_TYPES.has(mimeType) && !GENERIC_MIME_TYPES.has(mimeType)) {
    throw new ResumeFileError(
      'Resume file MIME type must be application/vnd.openxmlformats-officedocument.wordprocessingml.document.',
    );
  }

  if (!isZipSignature(input.bytes)) {
    throw new ResumeFileError('The uploaded file is not a valid DOCX document.');
  }

  return extractDocxText(input.bytes);
}
