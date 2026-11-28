import { open } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { evidenceSchema, buildRequest, judge, exitCode, JudgeError } from './core.js';

// Only the explicitly supplied artifact is read. No Git scan, .env loading,
// test execution or automatic upload of repository files takes place.
export async function runJudgeCli(args: string[], environment: NodeJS.ProcessEnv, write: (text: string) => void): Promise<number> {
  const { values } = parseArgs({ args, options: { input: { type: 'string' }, 'dry-run': { type: 'boolean' }, help: { type: 'boolean' } } });
  if (values.help) {
    write('npm run judge -- --input /tmp/judge-input.json [--dry-run]\nOPENAI_JUDGE_MODEL is required. OPENAI_API_KEY is required except for dry-run.');
    return 0;
  }
  if (!values.input) throw new JudgeError('--input に評価用JSONファイルを指定してください。');
  const model = environment.OPENAI_JUDGE_MODEL?.trim();
  if (!model) throw new JudgeError('OPENAI_JUDGE_MODELを設定してください（Responses APIのStructured Outputs対応モデル）。');
  const apiKey = environment.OPENAI_API_KEY?.trim();
  if (!values['dry-run'] && !apiKey) throw new JudgeError('OPENAI_API_KEYを環境変数に設定してください。');
  const file = await open(values.input, 'r');
  let raw: string;
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > 200_000) throw new JudgeError('入力は200KB以内の通常ファイルにしてください。省略せず対象範囲を絞ってください。');
    raw = await file.readFile('utf8');
  } finally { await file.close(); }
  if (Buffer.byteLength(raw, 'utf8') > 200_000) throw new JudgeError('入力は200KB以内にしてください。');
  const parsed = evidenceSchema.safeParse(JSON.parse(raw));
  if (!parsed.success) throw new JudgeError('入力JSONが契約を満たしていません。docs/judge.mdを確認してください。');
  const evidence = parsed.data;
  // Do not send the configured credential if accidentally pasted into evidence.
  if (apiKey && raw.includes(apiKey)) throw new JudgeError('入力にAPIキーが含まれています。取り除いてください。');
  if (values['dry-run']) { write(JSON.stringify(buildRequest(evidence, model), null, 2)); return 0; }
  const report = await judge(evidence, { apiKey: apiKey!, model });
  write(JSON.stringify(report, null, 2));
  return exitCode(report);
}

