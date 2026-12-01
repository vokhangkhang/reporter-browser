import { lstat, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { localPath } from './lib/config.mjs';

const start = '<!-- local-index:begin -->';
const end = '<!-- local-index:end -->';
const areas = {
  archive: 'Lịch sử, bản sao trước chỉnh sửa và hồ sơ di chuyển.',
  demo: 'Báo cáo mẫu tạo từ dữ liệu giả.',
  diagnostics: 'Kết quả chẩn đoán gần nhất của Chrome và PM.',
  evidence: 'Bằng chứng QA, biên nhận và kết quả đọc lại.',
  exports: 'Bản xuất nguồn sạch để chia sẻ.',
  plans: 'Kế hoạch, bản nháp DAILY và kịch bản chạy.',
  reports: 'Báo cáo theo dự án và kỳ.',
  snapshots: 'Đầu vào chuẩn hóa của trình tạo báo cáo.',
  tmp: 'Thư mục làm việc tạm cho từng lần chạy.',
};
const fileRoles = new Map([
  ['pm.json', 'Snapshot PM'],
  ['slack.json', 'Snapshot Slack'],
  ['drive.json', 'Snapshot Drive'],
  ['metrics.json', 'Metrics của lần chạy'],
  ['migration-index.json', 'Bảng tra đường dẫn cũ và mới'],
]);

async function statIfPresent(path) {
  try { return await lstat(path); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }
}

async function ensureDirectory(path) {
  const stat = await statIfPresent(path);
  if (stat && !stat.isDirectory()) throw new Error('Expected a regular directory: ' + path);
  if (!stat) await mkdir(path);
}

function linkTarget(name) {
  return encodeURIComponent(name).replace(/[!'()*]/g, char => '%' + char.charCodeAt(0).toString(16));
}

function linkLabel(name) {
  return name.replace(/[\[\]\x60|]/g, '\\$&');
}

function roleFor(name) {
  const normalized = name.toLowerCase();
  if (fileRoles.has(normalized)) return fileRoles.get(normalized);
  if (normalized.endsWith('.md.json')) return 'Tóm tắt số liệu của báo cáo Markdown';
  if (normalized.endsWith('.md')) return 'Tài liệu Markdown';
  if (normalized.endsWith('.docx')) return 'Tài liệu Word';
  if (/\.(png|jpe?g|webp)$/.test(normalized)) return 'Ảnh';
  if (/\.(webm|mp4)$/.test(normalized)) return 'Video';
  if (/\.(mjs|ps1|py)$/.test(normalized)) return 'Script';
  return 'File dữ liệu';
}

let indexed = 0;
let updated = 0;
async function indexDirectory(dir, segments = []) {
  const [area] = segments;
  const entries = (await readdir(dir, { withFileTypes: true }))
    .filter(entry => !entry.isSymbolicLink() && entry.name.toLowerCase() !== 'index.md')
    .sort((left, right) => left.name.localeCompare(right.name, 'en'));
  const lines = [];
  for (const { name } of entries.filter(entry => entry.isDirectory())) {
    if (area === 'tmp' || (!area && !Object.hasOwn(areas, name))) continue;
    const target = './' + linkTarget(name) + '/';
    const label = linkLabel(name);
    if (area === 'exports') {
      lines.push('- [' + label + '](' + target + ') — Bản xuất');
    } else {
      await indexDirectory(join(dir, name), [...segments, name]);
      lines.push('- [' + label + '](' + target + 'INDEX.md) — ' + (area ? 'Thư mục con' : areas[name]));
    }
  }
  if (area && area !== 'tmp') {
    for (const { name } of entries.filter(entry => entry.isFile())) {
      lines.push('- [' + linkLabel(name) + '](./' + linkTarget(name) + ') — ' + roleFor(name));
    }
  }
  if (area === 'tmp') lines.push('Tạo thư mục riêng cho từng lần chạy và dọn khi đã xác minh đầu ra.');

  const index = join(dir, 'INDEX.md');
  const stat = await statIfPresent(index);
  if (stat && !stat.isFile()) throw new Error('Expected a regular index file: ' + index);
  const previous = stat ? await readFile(index, 'utf8') : '';
  const block = [start, '## Danh mục', '', ...(lines.length ? lines : ['Thư mục này chưa có file.']), end].join('\n');
  const startAt = previous.indexOf(start);
  const endAt = previous.indexOf(end);
  let next;
  if (startAt >= 0 || endAt >= 0) {
    if (startAt < 0 || endAt < startAt) throw new Error('Invalid index markers: ' + index);
    next = previous.slice(0, startAt) + block + previous.slice(endAt + end.length);
  } else {
    const title = area ? segments.join('/') : 'Tra cứu dữ liệu Reporter';
    const parent = area ? '[Lên thư mục cha](../INDEX.md)' : '[Quy tắc dữ liệu local](../docs/local-data.md)';
    const introduction = previous.trimEnd() || ['# ' + title, '', parent, '', areas[area] ?? 'Chọn nhóm dữ liệu phù hợp từ danh mục bên dưới.'].join('\n');
    next = introduction + '\n\n' + block + '\n';
  }
  if (previous !== next) {
    await writeFile(index, next, 'utf8');
    updated++;
  }
  indexed++;
}

try {
  const local = dirname(localPath('.local/INDEX.md'));
  await ensureDirectory(local);
  for (const area of Object.keys(areas)) await ensureDirectory(join(local, area));
  await indexDirectory(local);
  console.log('Reviewed ' + indexed + ' local indexes; updated ' + updated + '.');
} catch (error) {
  console.error('Local index failed: ' + error.message);
  process.exitCode = 1;
}
