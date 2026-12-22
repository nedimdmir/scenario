import type { Project } from '../types/project';

const AUTOSAVE_KEY = 'scenario_studio_autosave_v1';
const THEME_KEY = 'scenario_studio_theme_v1';

export function saveAutosave(project: Project): void {
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(project));
  } catch {
    // Ignore quota errors on large embedded images
  }
}

export function loadAutosave(): Project | null {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.schemaVersion === 1 && parsed.title) {
      return parsed as Project;
    }
  } catch {
    // Ignore corrupt localStorage entries
  }
  return null;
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
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function downloadBlob(content: string, filename: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function pickLocalTextFile(accept: string): Promise<{ canceled: boolean; filePath: string | null; content: string | null }> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve({ canceled: true, filePath: null, content: null });
      const content = await file.text();
      resolve({ canceled: false, filePath: file.name, content });
    };
    input.click();
  });
}

export function slugifyFilename(title: string): string {
  return (title || 'project')
    .toLowerCase()
    .replace(/[^a-z0-9çğıöşüäößñéèà_-]+/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'project';
}

export async function saveProjectFile(
  project: Project,
  currentPath: string | null,
  saveAs = false
): Promise<{ canceled: boolean; filePath: string | null }> {
  const content = JSON.stringify(project, null, 2);
  const defaultName = `${slugifyFilename(project.title)}.scenario.json`;
  if (window.scenarioAPI?.isElectron) {
    return saveAs
      ? window.scenarioAPI.saveProjectAs({ content, defaultName })
      : window.scenarioAPI.saveProject({ content, filePath: currentPath, defaultName });
  }
  downloadBlob(content, defaultName, 'application/json;charset=utf-8');
  return { canceled: false, filePath: defaultName };
}

export async function openProjectFile(): Promise<{
  canceled: boolean;
  filePath: string | null;
  project: Project | null;
}> {
  const res = window.scenarioAPI?.isElectron
    ? await window.scenarioAPI.openProject()
    : await pickLocalTextFile('.json');
  if (res.canceled || !res.content) {
    return { canceled: true, filePath: null, project: null };
  }
  const parsed = JSON.parse(res.content);
  if (!parsed || !Array.isArray(parsed.script) || !Array.isArray(parsed.sheets)) {
    throw new Error('Invalid Scenario Studio project file.');
  }
  return { canceled: false, filePath: res.filePath, project: parsed as Project };
}

export async function exportTextFile(
  content: string,
  defaultName: string,
  filters: { name: string; extensions: string[] }[]
): Promise<{ canceled: boolean }> {
  if (window.scenarioAPI?.isElectron) {
    return window.scenarioAPI.exportText({ content, defaultName, filters });
  }
  downloadBlob(content, defaultName);
  return { canceled: false };
}

export async function importTextFile(
  accept: string,
  filters: { name: string; extensions: string[] }[]
): Promise<{ canceled: boolean; content: string | null }> {
  if (window.scenarioAPI?.isElectron) {
    return window.scenarioAPI.importText({ filters });
  }
  return pickLocalTextFile(accept);
}

export async function exportPdfDocument(
  html: string,
  defaultName: string,
  landscape = false
): Promise<{ canceled: boolean }> {
  if (window.scenarioAPI?.isElectron) {
    return window.scenarioAPI.exportPdf({ html, defaultName, landscape });
  }
  // Browser fallback: open print dialog in new window
  const w = window.open('', '_blank');
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
    setTimeout(() => w.print(), 300);
  }
  return { canceled: false };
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
