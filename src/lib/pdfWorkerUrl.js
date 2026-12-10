// pdfjs worker 地址。
// Vite 线上构建：`?url` 让 Vite 把 worker 作为独立资源产出并返回正确 URL。
// esbuild 单文件构建：build-standalone.mjs 用插件把本文件替换成内联 data URI 版本。
// eslint-disable-next-line import/no-unresolved
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export const pdfWorkerSrc = workerUrl;
