import { runJudgeCli } from './judge/cli.js';
import { JudgeError } from './judge/core.js';

runJudgeCli(process.argv.slice(2), process.env, text => console.log(text))
  .then(code => { process.exitCode = code; })
  .catch((error: unknown) => {
    // Never print raw JSON, Zod issues, API response bodies or network errors.
    console.error(error instanceof JudgeError ? error.message : '引数・入力ファイル・JSON形式を確認してください。詳細はdocs/judge.mdを参照してください。');
    process.exitCode = 2;
  });
