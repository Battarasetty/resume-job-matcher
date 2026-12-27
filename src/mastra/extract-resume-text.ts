import mammoth from 'mammoth';
import { extractText } from 'unpdf';

export const MAX_RESUME_FILE_BYTES = 4 * 1024 * 1024;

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

async function extractPdfText(bytes: Uint8Array): Promise<string> {
  try {
    const { text } = await extractText(bytes.slice(), { mergePages: true });
    return requireExtractedText(text, 'PDF');
  } catch (error) {
    if (error instanceof ResumeFileError) {
      throw error;
    }

    if (isPasswordError(error)) {
      throw new ResumeFileError(
        'This PDF is password-protected. Remove the password or paste the resume text instead.',
      );
    }

    throw new ResumeFileError('The PDF file is corrupted or could not be read.');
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
