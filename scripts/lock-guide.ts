// 관리자 자료(data/source/guide.json, git 제외)를 비밀번호로 잠가 public/guide.lock.json을 만든다.
// 사용: npm run guide:lock (비밀번호는 화면에 •로만 보이고 어디에도 저장하지 않는다)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseGuide } from '../lib/guide';
import { deriveKey, lock, LOCK_FILE, passwordProblem, unlock, type LockedGuide } from '../lib/guideLock';

const target = `public/${LOCK_FILE}`;
function ask(label: string): Promise<string> {
  const { stdin, stdout } = process;
  stdout.write(label);
  stdin.resume();
  return new Promise((resolve) => {
    let value = '';
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === '\u0003') { stdin.setRawMode(false); stdout.write('\n그만두었습니다. 바뀐 파일은 없습니다.\n'); process.exit(1); }
        if (char === '\r' || char === '\n') { stdin.off('data', onData); stdin.pause(); stdout.write('\n'); resolve(value); return; }
        if (char === '\u007f' || char === '\b') { if (value) { value = [...value].slice(0, -1).join(''); stdout.write('\b \b'); } }
        else if (char >= ' ') { value += char; stdout.write('•'); }
      }
    };
    stdin.on('data', onData);
  });
}

async function main() {
  if (!process.stdin.isTTY) throw new Error('터미널에서 직접 실행해 주세요. 비밀번호를 명령이나 파일로 넘기지 않습니다.');
  // 안내를 띄우기 전부터 끝날 때까지 입력한 글자가 화면에 그대로 찍히지 않게 한다.
  process.stdin.setRawMode(true); process.stdin.setEncoding('utf8');
  const text = JSON.stringify(parseGuide(readFileSync('data/source/guide.json', 'utf8')));
  console.log('\n관리자 비밀번호를 정합니다. 입력한 글자는 •로만 보입니다.\n- 14자 이상, 서로 다른 글자 8개 이상\n- PLK, golf, 골프, password, 1234, qwer는 쓸 수 없음\n- 그만두려면 Control+C\n');
  let password = '';
  for (;;) {
    password = await ask('비밀번호: ');
    const problem = passwordProblem(password);
    if (problem) { console.log(`  → ${problem}\n`); continue; }
    if (await ask('한 번 더: ') === password) break;
    console.log('  → 두 비밀번호가 다릅니다. 처음부터 다시 입력해 주세요.\n');
  }
  const previous = existsSync(target) ? JSON.parse(readFileSync(target, 'utf8')) as LockedGuide : undefined;
  const locked = await lock(text, password, previous);
  if (await unlock(locked, await deriveKey(password, locked.salt, locked.iterations)) !== text) throw new Error('잠근 파일을 다시 열어 보니 내용이 다릅니다.');
  mkdirSync('public', { recursive: true });
  writeFileSync(target, JSON.stringify(locked) + '\n');
  console.log(`${target}을 만들었습니다. 같은 비밀번호로 열리는 것을 확인했습니다.`);
  if (previous && previous.salt !== locked.salt) console.log('비밀번호가 바뀌었습니다. 기억해 둔 기기에서도 새 비밀번호를 한 번 입력해야 합니다.');
}
main().catch((error: Error) => { console.error(error.message); process.exitCode = 1; }).finally(() => { if (process.stdin.isTTY) process.stdin.setRawMode(false); process.stdin.pause(); });
