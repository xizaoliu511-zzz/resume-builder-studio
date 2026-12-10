// 分享简历：把简历序列化进 URL hash（纯前端，无后端），生成二维码矩阵与只读数据。
// 长度控制：头像 data URL 体积大，分享时剔除。

import { createDefaultResume } from '../data/resumeModel';

// 序列化：简历对象 -> base64url 字符串（UTF-8 安全）。
export function encodeResume(resume) {
  const slim = { ...resume, basic: { ...(resume?.basic || {}), avatar: '' } };
  const json = JSON.stringify(slim);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// 反序列化：base64url -> 简历对象，失败返回 null。
export function decodeResume(encoded) {
  if (!encoded || typeof encoded !== 'string') return null;
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') return null;
    return { ...createDefaultResume(), ...parsed, basic: { ...createDefaultResume().basic, ...(parsed.basic || {}), avatar: '' } };
  } catch {
    return null;
  }
}

// 构造分享链接；base 为当前页面 URL（不含 hash）。
export function buildShareUrl(base, resume) {
  const clean = String(base || '').split('#')[0];
  const encoded = encodeResume(resume);
  return `${clean}#share=${encoded}`;
}

// 从 URL 中解析分享简历；无 share 参数返回 null。
export function readShareFromUrl(url) {
  const hash = String(url || '').split('#')[1] || '';
  const params = new URLSearchParams(hash);
  const encoded = params.get('share');
  return encoded ? decodeResume(encoded) : null;
}

// 真二维码：用 qrcode 库生成 SVG 字符串（可被浏览器直接渲染、可扫码）。
// 动态 import 避免无分享场景也加载该依赖。
export async function buildQrSvg(text) {
  const QRCode = (await import('qrcode')).default;
  return QRCode.toString(String(text || ''), {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 220,
    color: { dark: '#0f172a', light: '#ffffff' },
  });
}

// 估算分享链接长度，用于 UI 提示。
export function shareUrlStats(base, resume) {
  const url = buildShareUrl(base, resume);
  return { length: url.length, tooLong: url.length > 8000, url };
}
