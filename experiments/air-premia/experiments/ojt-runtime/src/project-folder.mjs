import { createHash } from 'node:crypto';
import { parseOffice } from './office-parser.mjs';

export const PROJECT_FOLDER_LIMITS = Object.freeze({
  maxFiles: 80,
  maxFileBytes: 4 * 1024 * 1024,
  maxTotalBytes: 8 * 1024 * 1024,
});

const supportedFormats = new Set(['txt', 'md', 'csv', 'tsv', 'json', 'docx', 'xlsx']);
const configNames = /^(?:package|package-lock|composer|composer\.lock|tsconfig(?:\..+)?|jsconfig(?:\..+)?|appsettings(?:\..+)?|launchsettings|localsettings|settings|config(?:[._-].+)?|configuration|.+\.config|firebase|deno|manifest)\.json$/i;
const restrictedSegment = /(?:^|[\s_.-])(?:private|personal|restricted|secrets?|credentials?|passwords?|tokens?)(?=$|[\s_.-])|비공개|개인정보|기밀|인증정보/iu;
const excludedSegments = new Set(['__macosx', 'node_modules', 'config', 'configs', 'configuration', 'settings']);
const decoder = new TextDecoder('utf-8', { fatal: true });
const maxEncodedFileLength = 4 * Math.ceil(PROJECT_FOLDER_LIMITS.maxFileBytes / 3);
const checksum = (value) => createHash('sha256').update(value).digest('hex');

function reject(code, message, errors = [], excluded = 0, status = 400) {
  throw Object.assign(new Error(message), { code, status, statusCode: status, errors, excluded, details: { errors, excluded } });
}

function folderPath(value) {
  if (typeof value !== 'string' || value.length > 1024 || /[\u0000-\u001f\u007f\\:<>"|?*]/u.test(value)) return null;
  const segments = value.normalize('NFC').split('/');
  if (segments.length < 2 || segments.some(segment => {
    const dotPath = segment.replace(/%2e/gi, '.');
    return !segment || segment.length > 255 || /[. ]$/.test(segment)
      || dotPath === '.' || dotPath === '..' || /%2f|%5c/iu.test(segment);
  })) return null;
  return segments;
}

function excludedPath(segments) {
  return segments.some(segment => {
    const name = segment.toLowerCase();
    return name.startsWith('.') || name.startsWith('~$') || excludedSegments.has(name)
      || restrictedSegment.test(name) || configNames.test(name);
  });
}

export async function readProjectFolder(files) {
  if (!Array.isArray(files) || files.length === 0) {
    reject('no_readable_files', '읽을 수 있는 자료가 들어 있는 프로젝트 폴더를 선택해 주세요.');
  }
  if (files.length > PROJECT_FOLDER_LIMITS.maxFiles) {
    reject('too_many_files', '프로젝트 폴더의 파일을 80개 이하로 줄여 주세요.', [], 0, 413);
  }

  const errors = [];
  const candidates = new Map();
  let title;
  let excluded = 0;
  for (const file of files) {
    const segments = folderPath(file?.path);
    if (!segments) {
      errors.push({ path: null, code: 'invalid_path', message: '선택한 폴더 안의 파일 경로를 확인할 수 없습니다.' });
      continue;
    }

    title ??= segments[0];
    if (segments[0] !== title) reject('multiple_roots', '프로젝트 폴더를 하나만 선택해 주세요.', errors, excluded);

    const filename = segments.at(-1);
    const extensionAt = filename.lastIndexOf('.');
    const format = extensionAt > 0 ? filename.slice(extensionAt + 1).toLowerCase() : '';
    if (!supportedFormats.has(format) || excludedPath(segments)) {
      excluded++;
      continue;
    }

    const path = segments.join('/');
    if (candidates.has(path)) {
      if (candidates.get(path)) errors.push({ path, code: 'duplicate_path', message: '같은 경로의 파일이 여러 개 들어 있습니다.' });
      candidates.set(path, null);
      continue;
    }
    candidates.set(path, { base64: file.base64, filename, format });
  }

  const validated = [];
  let totalBytes = 0;
  for (const path of [...candidates.keys()].sort()) {
    const candidate = candidates.get(path);
    if (!candidate) continue;
    const { base64, filename, format } = candidate;
    if (typeof base64 !== 'string' || base64.length % 4 !== 0) {
      errors.push({ path, code: 'invalid_base64', message: '파일 전송 형식을 확인할 수 없습니다.' });
      continue;
    }
    if (base64.length > maxEncodedFileLength) {
      errors.push({ path, code: 'file_too_large', message: '파일 하나는 4MiB까지 읽을 수 있습니다.' });
      continue;
    }
    const bytes = Buffer.from(base64, 'base64');
    if (bytes.toString('base64') !== base64) {
      errors.push({ path, code: 'invalid_base64', message: '파일 전송 형식을 확인할 수 없습니다.' });
      continue;
    }
    if (bytes.length > PROJECT_FOLDER_LIMITS.maxFileBytes) {
      errors.push({ path, code: 'file_too_large', message: '파일 하나는 4MiB까지 읽을 수 있습니다.' });
      continue;
    }
    totalBytes += bytes.length;
    if (totalBytes > PROJECT_FOLDER_LIMITS.maxTotalBytes) {
      reject('folder_too_large', '지원하는 파일의 합계가 8MiB 이하가 되도록 폴더 범위를 줄여 주세요.', errors, excluded, 413);
    }
    validated.push({ path, filename, format, bytes });
  }

  const documents = [];
  for (const { path, filename, format, bytes } of validated) {
    try {
      const parsed = format === 'docx' || format === 'xlsx'
        ? await parseOffice(bytes, filename)
        : { text: decoder.decode(bytes) };
      if (format === 'json') JSON.parse(parsed.text);
      if (parsed.text.includes('\0')) throw new Error('Unexpected binary content');
      if (!parsed.text.trim()) {
        errors.push({ path, code: 'empty_file', message: '파일에서 읽을 수 있는 본문을 찾지 못했습니다.' });
        continue;
      }
      documents.push({ path, text: parsed.text, version: checksum(bytes), metadata: { ...parsed.metadata, filename, path, format } });
    } catch {
      errors.push({ path, code: 'unreadable_file', message: '파일 형식에 맞는 저장본인지 확인해 주세요.' });
    }
  }

  if (!documents.length) {
    reject('no_readable_files', '폴더에서 읽을 수 있는 프로젝트 자료를 찾지 못했습니다.', errors, excluded);
  }
  const fingerprint = checksum(JSON.stringify(documents.map(({ path, version }) => [path, version])));
  return { title, fingerprint, documents, errors, excluded };
}
