import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export async function parseOffice(buffer, filename) {
  if (buffer.byteLength > 15 * 1024 * 1024) throw new Error('문서가 15MB를 넘습니다. 승인된 작은 범위로 나눠 주세요.');
  const ext = filename.toLowerCase().endsWith('.docx') ? 'docx' : filename.toLowerCase().endsWith('.xlsx') ? 'xlsx' : null;
  if (!ext) throw new Error('직접 읽기는 DOCX·XLSX 저장본을 지원합니다.');
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.PYTHON_BIN || 'python', [fileURLToPath(new URL('../scripts/read-office.py', import.meta.url)), ext], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let output = ''; let error = '';
    child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
    const timer = setTimeout(() => { child.kill(); reject(new Error('문서 읽기 시간이 초과되었습니다.')); }, 25000);
    child.stdout.on('data', data => { output += data.toString('utf8'); if (output.length > 2_000_000) child.kill(); });
    child.stderr.on('data', data => { error += data.toString('utf8'); });
    child.on('error', () => { clearTimeout(timer); reject(new Error('Python 3.12 이상이 필요합니다. PYTHON_BIN 설정을 확인해 주세요.')); });
    child.on('close', code => { clearTimeout(timer); if (code !== 0) return reject(new Error(`문서를 읽지 못했습니다: ${error.slice(-300)}`)); try { resolve(JSON.parse(output)); } catch { reject(new Error('문서 내용 변환에 실패했습니다.')); } });
    child.stdin.on('error', () => {}); child.stdin.end(buffer);
  });
}
