import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

export const ORT_CDN_BASE = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.30.0-dev.20260812-74c8ca5b3a/dist/';
export const MODEL_BASE = 'https://unlimited.waifu2x.net/models/swin_unet_v3/art/';
export const ORT_ASSETS = Object.freeze({
  'ort.min.js': { contentType: 'application/javascript; charset=utf-8' },
  'ort-wasm-simd-threaded.jsep.mjs': { contentType: 'application/javascript; charset=utf-8' },
  'ort-wasm-simd-threaded.jsep.wasm': { contentType: 'application/wasm' },
  'ort-wasm-simd-threaded.mjs': { contentType: 'application/javascript; charset=utf-8' },
  'ort-wasm-simd-threaded.wasm': { contentType: 'application/wasm' },
});
export const MODEL_FILES = Object.freeze({
  '-1': 'scale2x.onnx',
  0: 'noise0_scale2x.onnx',
  1: 'noise1_scale2x.onnx',
  2: 'noise2_scale2x.onnx',
  3: 'noise3_scale2x.onnx',
});

export function createWaifu2xCache({ cacheDir }) {
  const inflight = new Map();
  let clearChain = Promise.resolve();

  function getData(fileName, url, timeoutMs, signal) {
    signal?.throwIfAborted();
    if (inflight.has(fileName)) return inflight.get(fileName);
    const ready = clearChain;
    const task = (async () => {
      await ready;
      signal?.throwIfAborted();
      const filePath = join(cacheDir, fileName);
      try {
        const info = await stat(filePath);
        if (info.isFile() && info.size > 0) {
          const data = await readFile(filePath);
          if (data.length) return data;
        }
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }

      const timeoutSignal = AbortSignal.timeout(timeoutMs);
      const downloadSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
      const response = await fetch(url, { signal: downloadSignal });
      if (!response.ok) throw new Error(`Waifu2x 资源下载失败: HTTP ${response.status}`);
      const data = Buffer.from(await response.arrayBuffer());
      if (!data.length) throw new Error('Waifu2x 资源下载为空');
      downloadSignal.throwIfAborted();
      await mkdir(cacheDir, { recursive: true });
      const tmpPath = `${filePath}.${randomUUID()}.tmp`;
      try {
        await writeFile(tmpPath, data, { flag: 'wx' });
        await rename(tmpPath, filePath);
      } finally {
        await unlink(tmpPath).catch((error) => {
          if (error.code !== 'ENOENT') throw error;
        });
      }
      return data;
    })().finally(() => inflight.delete(fileName));
    inflight.set(fileName, task);
    return task;
  }

  async function listFiles() {
    let entries;
    try {
      entries = await readdir(cacheDir, { withFileTypes: true });
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
    const files = await Promise.all(entries.filter((entry) => entry.isFile()).map(async (entry) => {
      try {
        const info = await stat(join(cacheDir, entry.name));
        return info.isFile() ? { name: entry.name, size: info.size } : null;
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    }));
    return files.filter(Boolean);
  }

  return {
    async getOrtAsset(fileName, signal) {
      if (!Object.hasOwn(ORT_ASSETS, fileName)) throw new Error('不支持的运行时资源');
      const data = await getData(fileName, `${ORT_CDN_BASE}${fileName}`, 120_000, signal);
      return { data, contentType: ORT_ASSETS[fileName].contentType };
    },

    async getModel(noiseLevel = 0, signal) {
      const noise = [-1, 0, 1, 2, 3].includes(Number(noiseLevel)) ? Number(noiseLevel) : 0;
      const fileName = MODEL_FILES[noise];
      const data = await getData(`swin_unet_v3_art_${fileName}`, `${MODEL_BASE}${fileName}`, 180_000, signal);
      return { data, contentType: 'application/octet-stream', fileName, noise };
    },

    async getStatus() {
      const files = await listFiles();
      return { cachedFiles: files.length, totalBytes: files.reduce((sum, file) => sum + file.size, 0), files };
    },

    clearCache() {
      // Let existing atomic writes finish; new downloads wait until clearing is complete.
      const pending = [...inflight.values()];
      const task = clearChain.then(async () => {
        await Promise.allSettled(pending);
        const files = await listFiles();
        let clearedBytes = 0;
        await Promise.all(files.map(async (file) => {
          try {
            await unlink(join(cacheDir, file.name));
            clearedBytes += file.size;
          } catch (error) {
            if (error.code !== 'ENOENT') throw error;
          }
        }));
        return { ok: true, clearedBytes };
      });
      clearChain = task.catch(() => {});
      return task;
    },
  };
}
