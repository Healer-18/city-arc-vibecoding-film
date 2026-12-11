#!/usr/bin/env node
// scaffold_city_film.mjs — 一键初始化城市弧线动态短片工程
// 用法: node scaffold_city_film.mjs --city <slug> --dir <targetDir>
import { mkdirSync, writeFileSync, readFileSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h') || args.length === 0) {
  console.log(`city-arc-vibecoding-film 建仓脚本
用法: node scaffold_city_film.mjs --city <slug> --dir <targetDir>
  --city <slug>      城市 slug，如 jiangxi / chengdu
  --dir <targetDir>  目标工程目录
  --help             显示帮助
规格: 1920x1080 30fps 604帧 20.133s 39刀，圆弧 cx=960 cy=2660 R=2200 y_apex=460`);
  process.exit(0);
}
function opt(name) { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; }
const city = opt('--city'), dir = opt('--dir');
if (!city || !dir) { console.error('缺少 --city 或 --dir，用 --help 看用法'); process.exit(1); }
const root = resolve(dir);
const sub = ['assets/base', 'assets/dynamic', 'assets/text-layer', 'assets/audio', 'qc/gate1-redline', 'qc/gate2-clipoffset', 'qc/gate3-motiondiff', 'scripts', 'output'];
for (const s of sub) mkdirSync(join(root, s), { recursive: true });

// 拷贝 pack_01 节奏包
const here = dirname(fileURLToPath(import.meta.url));
const packSrc = join(here, '..', 'references', 'pack_01_city_arc_39cuts.json');
let pack = null;
if (existsSync(packSrc)) { copyFileSync(packSrc, join(root, 'pack_01_city_arc_39cuts.json')); pack = JSON.parse(readFileSync(packSrc, 'utf8')); }

const project = {
  city, pack: 'pack_01_city_arc_39cuts',
  spec: { width: 1920, height: 1080, fps: 30, total_frames: 604, duration_s: 20.133, cuts: 39 },
  arc: { cx: 960, cy: 2660, R: 2200, y_apex: 460, R_en: 2258 },
  gates: { gate1: 'pending', gate2: 'pending', gate3: 'pending' },
  slots_to_replace: 37,
};
writeFileSync(join(root, 'project.json'), JSON.stringify(project, null, 2));

// 排版脚本（红线校准：输出弧线坐标供叠加检查）
writeFileSync(join(root, 'scripts', 'layout_arc.mjs'), `#!/usr/bin/env node
// 输出圆弧 y(x) 坐标表，供红线校准叠加
const cx=960, cy=2660, R=2200;
for (let x=0;x<=1920;x+=120){ const y=cy-Math.sqrt(R*R-(x-cx)*(x-cx)); console.log(x, y.toFixed(1)); }
console.log('y_apex', cy-R);
`);
// 合片脚本（FFmpeg，禁 -shortest，帧数对齐）
writeFileSync(join(root, 'scripts', 'compose.sh'), `#!/usr/bin/env bash
set -euo pipefail
# 用法: bash scripts/compose.sh <concat_list.txt> <bgm.wav> <out.mp4>
# 铁律: 禁加 -shortest（吃尾帧）；导出后 ffprobe 校验 604 帧双流
ffmpeg -y -f concat -safe 0 -i "$1" -i "$2" -r 30 -frames:v 604 -c:v libx264 -pix_fmt yuv420p -c:a aac "$3"
ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 "$3"
`);
writeFileSync(join(root, 'README.md'), `# ${city} 城市弧线动态短片

规格 1920×1080 / 30fps / 604帧 / 20.133s / 39刀，圆弧 cx=960 cy=2660 R=2200 y_apex=460。
流程: 替换 pack_01 的37个槽位 -> 37张0积分静态底图 -> 闸门1红线总览 -> 24核心位真动态(固定机位) -> 闸门2 clipOffset -> 合片 -> 闸门3 motionDiff(动态>0.15, 静帧<=0.05)。
目录: assets/base 底图, assets/dynamic 动态, assets/text-layer 透明字层, assets/audio BGM, qc/ 三道闸门产物, output/ 母版。
`);
console.log(`已建仓: ${root} (city=${city}, pack=${pack ? pack.pack + ' ' + pack.cuts.length + '刀/' + pack.spec.total_frames + '帧' : '未找到pack'})`);
