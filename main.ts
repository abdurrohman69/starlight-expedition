// Entrypoint untuk entry "STARLIGHT EXPEDITION" (make.fun, best-game-01).
//
// Kerja program ini cuma tiga langkah, semuanya offline dan cuma pakai
// standard library Node 22+:
//   1. Salin folder game/ dan screenshots/ dari samping file ini ke folder
//      output (MAKEFUN_OUTPUT_DIR, atau /output kalau env itu kosong).
//   2. Minta vendor/makefun-game.ts merangkum hasil salinan itu jadi
//      dossier.json di folder output yang sama.
//   3. Kalau dossier-nya ditolak, jelaskan semua yang salah di stderr dan
//      keluar dengan kode 1, supaya kegagalannya ketahuan sebelum submit.
//
// Cara jalanin di luar container grader:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Terus cek out/dossier.json. Di dalam container grader, output-nya /output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// Folder tempat file ini tinggal = root repo; folder output dari env.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Batas-batas dari gate lomba (reference/gate.json). Cuma text_max_bytes yang
// memotong isi dossier; sisanya sekadar menolak entry yang grader juga
// tolak: maksimal 4 screenshot @ 256 KiB, game/ maksimal 993 entri atau
// 48 MiB total, dan tidak ada path di bawah game/ yang lebih dari 1000 byte.
// Angka 993 itu supaya total entri /output tidak melewati 1000 (game/ +
// screenshots/ + 4 file screenshot + dossier.json ikut dihitung).
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

stageEntry();
writeDossier();

/** Menyalin game/ dan screenshots/ dari repo ke folder output. */
function stageEntry(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  }
}

/**
 * Membangun dossier.json dari hasil salinan. Kalau buildDossier menolak,
 * cetak semua masalah yang bisa ditemukan di output, lalu keluar 1.
 * Error lain (misalnya folder output tidak bisa ditulis) dibiarkan naik
 * supaya Node keluar dengan kode bukan nol beserta stack trace-nya.
 */
function writeDossier(): void {
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, gateCaps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(explainRefusal(outputDir, gateCaps, err));
    process.exitCode = 1;
  }
}

// ---- diagnostik: kenapa dossier ditolak ----
//
// buildDossier berhenti di penolakan pertama, jadi program ini memeriksa
// sendiri seluruh entry dan melaporkan semua masalah sekaligus. Pemeriksaan
// di bawah ini cuma baca listing direktori dan 8 byte pertama tiap
// screenshot; keputusan akhirnya tetap di tangan buildDossier.

const PNG_HEAD = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** Angka dengan pemisah ribuan, biar ukuran file gampang dibaca. */
const grouped = (v: number): string => v.toLocaleString('en-US');

/** true kalau path adalah direktori (false kalau tidak ada / bukan direktori). */
function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Isi satu direktori; kalau tidak bisa dibaca, catat masalahnya dan kembalikan kosong. */
function readDir(path: string, shown: string, problems: string[]): import('node:fs').Dirent[] {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`${shown} tidak bisa dibaca`);
    return [];
  }
}

/** 8 byte pertama sebuah file, untuk cek magic number PNG/JPEG. */
function firstBytes(path: string): Buffer {
  const buf = Buffer.alloc(8);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, buf, 0, 8, 0);
  } finally {
    closeSync(fd);
  }
  return buf;
}

/**
 * Semua masalah di game/ dan screenshots/ di bawah `out`, satu baris per
 * masalah. Dipakai hanya untuk menjelaskan penolakan buildDossier; daftar
 * kosong berarti buildDossier menolak karena alasan yang pemeriksaan ini
 * tidak kenali, dan pesannya sendiri yang bicara.
 */
function collectProblems(out: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const gameDir = join(out, 'game');
  const maxEntries = caps.game_max_files ?? Infinity;
  const maxGameBytes = caps.game_max_bytes ?? Infinity;
  const maxPathBytes = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  if (!isDir(gameDir)) {
    problems.push('game/ hilang atau bukan direktori (game/ berisi file statis, index.html di root-nya)');
  } else {
    const files: { rel: string; bytes: number }[] = [];
    const dirs: string[] = [];
    const tooLong: string[] = [];
    const perTop = new Map<string, number>();
    let entries = 0;
    const queue: string[] = [''];
    while (queue.length > 0) {
      const rel = queue.pop()!;
      const shown = rel === '' ? 'game/' : `game/${rel}/`;
      for (const entry of readDir(rel === '' ? gameDir : join(gameDir, rel), shown, problems)) {
        const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
        const pathBytes = Buffer.byteLength(relPath);
        if (pathBytes > maxPathBytes) {
          tooLong.push(`game/${relPath} jalurnya ${grouped(pathBytes)} byte (maks ${grouped(maxPathBytes)})`);
        }
        entries++;
        const top = relPath.split('/')[0]!;
        if (rel !== '') perTop.set(top, (perTop.get(top) ?? 0) + 1);
        const full = join(gameDir, relPath);
        const st = lstatSync(full);
        if (st.isDirectory()) {
          dirs.push(relPath);
          queue.push(relPath);
        } else if (st.isFile()) {
          files.push({ rel: relPath, bytes: st.size });
        } else {
          problems.push(`game/${relPath} berupa symlink atau file khusus (game/ hanya berisi file dan direktori biasa)`);
        }
      }
    }
    for (const line of tooLong.slice(0, 5)) problems.push(`batas: ${line}`);
    if (tooLong.length > 5) problems.push(`batas: ... dan ${grouped(tooLong.length - 5)} jalur lain di bawah game/ melebihi ${grouped(maxPathBytes)} byte`);
    if (entries > maxEntries) {
      const biggest = [...perTop.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([top, count]) => `game/${top}/ (${grouped(count)})`);
      problems.push(
        `batas: game/ berisi ${grouped(entries)} file dan direktori (maks ${grouped(maxEntries)})` +
          (biggest.length > 0 ? `; terbanyak di ${biggest.join(', ')}` : ''),
      );
    }
    const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
    if (totalBytes > maxGameBytes) {
      const largest = [...files]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 3)
        .map((f) => `game/${f.rel} (${grouped(f.bytes)} byte)`);
      problems.push(`batas: file-file game/ total ${grouped(totalBytes)} byte (maks ${grouped(maxGameBytes)}); terbesar: ${largest.join(', ')}`);
    }
    const index = files.find((f) => f.rel === 'index.html');
    if (dirs.includes('index.html')) problems.push('game/index.html berupa direktori, bukan halaman');
    else if (index === undefined) problems.push('game/index.html hilang (halaman yang dibuka browser, di root game/)');
    else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`batas: game/index.html ${grouped(index.bytes)} byte (maks ${grouped(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(out, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    problems.push('screenshots/ hilang atau bukan direktori (tempat screenshot PNG/JPEG, yang pertama menurut nama jadi cover)');
  } else {
    const shots = readDir(shotsDir, 'screenshots/', problems)
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ tidak berisi gambar (yang pertama menurut nama jadi cover)');
    if (shots.length > maxShots) {
      problems.push(`batas: screenshots/ berisi ${grouped(shots.length)} file (maks ${grouped(maxShots)}): ${shots.join(', ')}`);
    }
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!SHOT_NAME.test(name)) {
        problems.push(`screenshots/${name}: nama harus 1-128 karakter huruf, angka, . _ -, tidak diawali . atau -`);
      }
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) {
        problems.push(`batas: screenshots/${name} ${grouped(bytes)} byte (maks ${grouped(maxShotBytes)})`);
      }
      const head = firstBytes(path);
      const isPng = head.equals(PNG_HEAD);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) {
        problems.push(`screenshots/${name} bukan PNG maupun JPEG (screenshots/ hanya berisi gambar)`);
      }
    }
  }
  return problems;
}

/** Teks stderr saat buildDossier menolak: semua masalah yang ditemukan, lalu pesan buildDossier sendiri. */
function explainRefusal(out: string, caps: DossierCaps, err: Error): string {
  let problems: string[] = [];
  try {
    problems = collectProblems(out, caps);
  } catch {
    // File berubah di tengah pemeriksaan: pesan buildDossier di bawah tetap menyebut penolakannya.
  }
  if (problems.length === 0) return `main.ts: dossier.json tidak ditulis: ${err.message}`;
  return [
    `main.ts: dossier.json tidak ditulis: buildDossier menolak entry ini (${problems.length === 1 ? '1 alasan' : `${problems.length} alasan`}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier berhenti di yang pertama ditemuinya: ${err.message})`,
  ].join('\n');
}
