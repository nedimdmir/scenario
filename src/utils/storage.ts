import { invoke } from '@tauri-apps/api/core';
import type { Project, ProjectSummary } from '../types/project';

const WEB_VAULT_KEY = 'scenario_studio_web_vault_v2';
const WEB_LANG_KEY = 'scenario_studio_lang_v2';
const LANG_CHOSEN_KEY = 'scenario_studio_lang_chosen_v2';
const THEME_KEY = 'scenario_studio_theme_v2';

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function saveTheme(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function loadTheme(): 'dark' | 'light' {
  try {
    return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveUiLanguage(lang: string): void {
  try {
    localStorage.setItem(WEB_LANG_KEY, lang);
  } catch {
    // ignore
  }
}

export function loadUiLanguage(): string {
  try {
    return localStorage.getItem(WEB_LANG_KEY) || 'tr';
  } catch {
    return 'tr';
  }
}

export function hasChosenLanguage(): boolean {
  try {
    return localStorage.getItem(LANG_CHOSEN_KEY) === '1';
  } catch {
    return true;
  }
}

export function markLanguageChosen(): void {
  try {
    localStorage.setItem(LANG_CHOSEN_KEY, '1');
  } catch {
    // ignore
  }
}

export function slugifyFilename(title: string): string {
  return (title || 'project')
    .toLowerCase()
    .replace(/[^a-z0-9çğıöşüäößñéèà_-]+/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'project';
}

export function uint8ToBase64(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

// ---------- Web Fallback Vault (only used when previewing in browser) ----------
interface WebVaultEntry {
  project: Project;
  password: string | null;
  createdAt: string;
}

function readWebVault(): Record<string, WebVaultEntry> {
  try {
    const raw = localStorage.getItem(WEB_VAULT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeWebVault(map: Record<string, WebVaultEntry>): void {
  try {
    localStorage.setItem(WEB_VAULT_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

function toSummary(entry: WebVaultEntry): ProjectSummary {
  const p = entry.project;
  const wc = p.chapters.reduce((s, c) => s + (c.content.trim() ? c.content.trim().split(/\s+/).length : 0), 0);
  return {
    id: p.id,
    title: p.title,
    author: p.author,
    genre: p.genre,
    projectType: p.type,
    logline: p.logline,
    coverImage: p.coverImage || null,
    isLocked: Boolean(entry.password),
    updatedAt: p.updatedAt,
    createdAt: entry.createdAt,
    scenes: p.script.filter((b) => b.type === 'scene').length,
    chapters: p.chapters.length,
    words: wc,
    sheets: p.sheets.length,
    shots: p.storyboard.length,
  };
}

// ---------- Unified Vault API ----------
export async function vaultListProjects(): Promise<ProjectSummary[]> {
  if (isTauri()) {
    return invoke<ProjectSummary[]>('vault_list_projects');
  }
  return Object.values(readWebVault())
    .map(toSummary)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function vaultCreateProject(project: Project, password?: string | null): Promise<ProjectSummary> {
  const cleanPw = password && password.length > 0 ? password : null;
  if (isTauri()) {
    return invoke<ProjectSummary>('vault_create_project', {
      projectJson: JSON.stringify(project),
      password: cleanPw,
    });
  }
  const map = readWebVault();
  const entry: WebVaultEntry = { project, password: cleanPw, createdAt: new Date().toISOString() };
  map[project.id] = entry;
  writeWebVault(map);
  return toSummary(entry);
}

export async function vaultOpenProject(id: string, password?: string | null): Promise<Project> {
  const cleanPw = password && password.length > 0 ? password : null;
  if (isTauri()) {
    const json = await invoke<string>('vault_open_project', { id, password: cleanPw });
    return JSON.parse(json) as Project;
  }
  const entry = readWebVault()[id];
  if (!entry) throw new Error('NOT_FOUND');
  if (entry.password && !cleanPw) throw new Error('PASSWORD_REQUIRED');
  if (entry.password && entry.password !== cleanPw) throw new Error('WRONG_PASSWORD');
  return entry.project;
}

export async function vaultSaveProject(project: Project, password?: string | null): Promise<ProjectSummary> {
  const cleanPw = password && password.length > 0 ? password : null;
  if (isTauri()) {
    return invoke<ProjectSummary>('vault_save_project', {
      id: project.id,
      projectJson: JSON.stringify(project),
      password: cleanPw,
    });
  }
  const map = readWebVault();
  const prev = map[project.id];
  const entry: WebVaultEntry = {
    project,
    password: cleanPw,
    createdAt: prev?.createdAt || new Date().toISOString(),
  };
  map[project.id] = entry;
  writeWebVault(map);
  return toSummary(entry);
}

export async function vaultSaveToCustomPath(
  project: Project,
  password?: string | null,
  defaultName?: string
): Promise<{ canceled: boolean; filePath: string | null; summary: ProjectSummary | null }> {
  const cleanPw = password && password.length > 0 ? password : null;
  const fileName = defaultName || `${slugifyFilename(project.title)}.scnproj`;
  if (isTauri()) {
    return invoke('vault_save_to_custom_path', {
      id: project.id,
      projectJson: JSON.stringify(project),
      password: cleanPw,
      defaultName: fileName,
    });
  }
  const summary = await vaultSaveProject(project, cleanPw);
  downloadBlob(new Blob([JSON.stringify(project)], { type: 'application/octet-stream' }), fileName);
  return { canceled: false, filePath: fileName, summary: { ...summary, externalPath: fileName } };
}

export async function vaultClearExternalPath(id: string): Promise<ProjectSummary | null> {
  if (isTauri()) {
    return invoke<ProjectSummary>('vault_clear_external_path', { id });
  }
  return null;
}

export async function vaultSetPassword(
  id: string,
  currentPassword: string | null,
  newPassword: string | null
): Promise<ProjectSummary> {
  const curPw = currentPassword && currentPassword.length > 0 ? currentPassword : null;
  const nextPw = newPassword && newPassword.length > 0 ? newPassword : null;
  if (isTauri()) {
    return invoke<ProjectSummary>('vault_set_password', {
      id,
      currentPassword: curPw,
      newPassword: nextPw,
    });
  }
  const map = readWebVault();
  const entry = map[id];
  if (!entry) throw new Error('NOT_FOUND');
  if (entry.password && entry.password !== curPw) throw new Error('WRONG_PASSWORD');
  entry.password = nextPw;
  writeWebVault(map);
  return toSummary(entry);
}

export async function vaultDeleteProject(id: string): Promise<void> {
  if (isTauri()) {
    await invoke('vault_delete_project', { id });
    return;
  }
  const map = readWebVault();
  delete map[id];
  writeWebVault(map);
}

export async function vaultDuplicateProject(
  id: string,
  password: string | null,
  newTitle: string
): Promise<ProjectSummary> {
  const cleanPw = password && password.length > 0 ? password : null;
  if (isTauri()) {
    return invoke<ProjectSummary>('vault_duplicate_project', {
      id,
      password: cleanPw,
      newTitle,
    });
  }
  const orig = await vaultOpenProject(id, cleanPw);
  const copy: Project = {
    ...orig,
    id: `proj_${Date.now()}`,
    title: newTitle,
    updatedAt: new Date().toISOString(),
  };
  return vaultCreateProject(copy, cleanPw);
}

export async function vaultExportPackage(id: string, defaultName: string): Promise<{ canceled: boolean }> {
  if (isTauri()) {
    return invoke<{ canceled: boolean }>('vault_export_package', { id, defaultName });
  }
  const entry = readWebVault()[id];
  if (!entry) return { canceled: true };
  downloadBlob(new Blob([JSON.stringify(entry.project)], { type: 'application/octet-stream' }), defaultName);
  return { canceled: false };
}

export async function vaultImportPackage(
  password?: string | null,
  filePath?: string | null
): Promise<{
  canceled: boolean;
  needsPassword: boolean;
  filePath: string | null;
  summary: ProjectSummary | null;
}> {
  if (isTauri()) {
    return invoke('vault_import_package', {
      password: password && password.length > 0 ? password : null,
      filePath: filePath || null,
    });
  }
  throw new Error('UNSUPPORTED_IN_BROWSER');
}

// ---------- File Exports & Imports ----------
function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function pickLocalTextFile(accept: string): Promise<{ canceled: boolean; content: string | null }> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve({ canceled: true, content: null });
      resolve({ canceled: false, content: await file.text() });
    };
    input.click();
  });
}

export async function exportTextFile(
  content: string,
  defaultName: string,
  filterName: string,
  extensions: string[]
): Promise<{ canceled: boolean }> {
  if (isTauri()) {
    return invoke<{ canceled: boolean }>('export_text_file', {
      content,
      defaultName,
      filterName,
      extensions,
    });
  }
  downloadBlob(new Blob([content], { type: 'text/plain;charset=utf-8' }), defaultName);
  return { canceled: false };
}

export async function exportBinaryFile(
  bytes: Uint8Array,
  defaultName: string,
  filterName: string,
  extensions: string[]
): Promise<{ canceled: boolean }> {
  if (isTauri()) {
    return invoke<{ canceled: boolean }>('export_binary_file', {
      base64Data: uint8ToBase64(bytes),
      defaultName,
      filterName,
      extensions,
    });
  }
  const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  downloadBlob(new Blob([ab], { type: 'application/octet-stream' }), defaultName);
  return { canceled: false };
}

export async function importTextFile(
  accept: string,
  filterName: string,
  extensions: string[]
): Promise<{ canceled: boolean; content: string | null }> {
  if (isTauri()) {
    return invoke<{ canceled: boolean; content: string | null }>('import_text_file', {
      filterName,
      extensions,
    });
  }
  return pickLocalTextFile(accept);
}

export async function exportPdfDocument(
  html: string,
  defaultName: string,
  landscape = false
): Promise<{ canceled: boolean; mode?: string }> {
  if (isTauri()) {
    const res = await invoke<{ canceled: boolean; mode: string; filePath: string | null }>(
      'export_pdf_from_html',
      { html, defaultName, landscape }
    );
    if (res.mode === 'print_fallback' && !res.canceled) {
      openPrintWindow(html);
    }
    return res;
  }
  openPrintWindow(html);
  return { canceled: false, mode: 'print_fallback' };
}

function openPrintWindow(html: string): void {
  const w = window.open('', '_blank');
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
    setTimeout(() => w.print(), 300);
  }
}

export function compressImageFile(file: File, maxWidth = 1280, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(dataUrl);
        ctx.drawImage(img, 0, 0, w, h);
        const outType = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
        resolve(canvas.toDataURL(outType, quality));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function pickImageFile(maxWidth = 1280): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      try {
        resolve(await compressImageFile(file, maxWidth));
      } catch {
        resolve(null);
      }
    };
    input.click();
  });
}
