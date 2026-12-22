import {execFileSync} from 'node:child_process';
import {lstatSync} from 'node:fs';

const files = execFileSync('git', ['ls-files', '-z'], {encoding:'utf8'}).split('\0').filter(Boolean);
const problems = [];
for (const path of files) {
  const file = lstatSync(path);
  if (!file.isFile()) problems.push([path, '只接收普通文件']);
  if (/(^|\/)(node_modules|\.ssh|outputs|work|本地双端\/data)(\/|$)/i.test(path) ||
      /(^|\/)(\.env(\..*)?|\.npmrc|id_rsa.*|id_ed25519.*|credentials.*\.json|secrets.*\.json)$/i.test(path) ||
      /\.(bailang\.json(\..*)?|sqlite.*|db(-.*)?|pem|pfx|p12|key|exe|zip|docx?|glb|gltf|mp4|log)$/i.test(path)) {
    problems.push([path, '包含本地数据、凭据文件或未审核的二进制资源']);
  }
  if (file.size > 8 * 1024 * 1024) problems.push([path, '超过 8 MiB，请先在 Issue 讨论资源分发']);
}
if (problems.length) {
  console.error(JSON.stringify(problems,null,2));
  process.exitCode=1;
} else console.log('已检查 '+files.length+' 个跟踪文件的路径、类型和大小。');
