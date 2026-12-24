import type { Project } from '../types/project.ts';
import { stripHtml } from './entityTracker.ts';

const STOP_WORDS = new Set([
  // Turkish
  've', 'ile', 'bir', 'bu', 'şu', 'o', 'de', 'da', 'ki', 'ne', 'mi', 'mı', 'mu', 'mü',
  'için', 'gibi', 'ama', 'fakat', 'ancak', 'çok', 'daha', 'en', 'her', 'olarak', 'olan',
  'veya', 'ya', 'kadar', 'sonra', 'önce', 'hem', 'ise', 'değil', 'var', 'yok', 'beni',
  'bana', 'seni', 'sana', 'onu', 'ona', 'biz', 'siz', 'onlar', 'gibi', 'tüm', 'bütün',
  // English
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'have', 'was', 'were', 'are',
  'but', 'not', 'you', 'your', 'his', 'her', 'she', 'him', 'they', 'them', 'their',
  'what', 'when', 'where', 'into', 'out', 'about', 'after', 'before', 'over', 'just',
  'then', 'than', 'only', 'also', 'been', 'will', 'would', 'could', 'should', 'had',
]);

function countW(s: string): number {
  const t = s.trim();
  return t ? t.split(/\s+/).length : 0;
}

export interface ScreenplayAnalytics {
  totalWords: number;
  dialogueWords: number;
  actionWords: number;
  dialoguePct: number;
  actionPct: number;
  scenePacing: { title: string; words: number; pages: number; estMin: number; blockId: string }[];
}

export function analyzeScreenplay(project: Project): ScreenplayAnalytics {
  let dialogueWords = 0;
  let actionWords = 0;
  const scenePacing: ScreenplayAnalytics['scenePacing'] = [];
  let cur: { title: string; words: number; blockId: string } | null = null;

  for (const b of project.script) {
    const wc = countW(b.text);
    if (b.type === 'scene') {
      if (cur) {
        const pages = +(Math.max(0.1, cur.words / 180)).toFixed(1);
        scenePacing.push({ ...cur, pages, estMin: pages });
      }
      cur = { title: b.text.trim() || 'Untitled Scene', words: 0, blockId: b.id };
    } else {
      if (cur) cur.words += wc;
      if (b.type === 'dialogue' || b.type === 'parenthetical') dialogueWords += wc;
      else if (b.type === 'action' || b.type === 'shot') actionWords += wc;
    }
  }
  if (cur) {
    const pages = +(Math.max(0.1, cur.words / 180)).toFixed(1);
    scenePacing.push({ ...cur, pages, estMin: pages });
  }

  const total = dialogueWords + actionWords;
  const dialoguePct = total > 0 ? Math.round((dialogueWords / total) * 100) : 0;
  const actionPct = total > 0 ? 100 - dialoguePct : 0;
  return { totalWords: total, dialogueWords, actionWords, dialoguePct, actionPct, scenePacing };
}

export interface NovelAnalytics {
  totalWords: number;
  avgSentenceWords: number;
  dialoguePct: number;
  readMinutes: number;
  chapterPacing: { id: string; title: string; words: number; povName: string }[];
  repeatedWords: { word: string; count: number }[];
}

export function analyzeNovel(project: Project): NovelAnalytics {
  let totalWords = 0;
  let dialogueWords = 0;
  let sentenceCount = 0;
  const freq = new Map<string, number>();
  const chapterPacing: NovelAnalytics['chapterPacing'] = [];

  for (const ch of project.chapters) {
    const plain = stripHtml(ch.content || '');
    const wc = countW(plain);
    totalWords += wc;

    const sentences = plain.split(/[.!?…]+/).map((s) => s.trim()).filter(Boolean);
    sentenceCount += sentences.length;

    const lines = plain.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    for (const line of lines) {
      if (/^[—–-]\s+/.test(line)) {
        dialogueWords += countW(line);
      } else {
        const quoted = line.match(/["“«]([^"”»]+)["”»]/g);
        if (quoted) {
          for (const q of quoted) dialogueWords += countW(q);
        }
      }
    }

    const words = plain
      .toLocaleLowerCase('tr-TR')
      .replace(/[^a-zçğıöşüäößñéèà\s]/gi, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
    for (const w of words) {
      freq.set(w, (freq.get(w) || 0) + 1);
    }

    const pov = ch.povCharacterId ? project.sheets.find((s) => s.id === ch.povCharacterId)?.name || '' : '';
    chapterPacing.push({ id: ch.id, title: ch.title || 'Untitled', words: wc, povName: pov });
  }

  const repeatedWords = Array.from(freq.entries())
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word, count]) => ({ word, count }));

  return {
    totalWords,
    avgSentenceWords: sentenceCount > 0 ? +(totalWords / sentenceCount).toFixed(1) : 0,
    dialoguePct: totalWords > 0 ? Math.min(100, Math.round((dialogueWords / totalWords) * 100)) : 0,
    readMinutes: Math.max(1, Math.round(totalWords / 220)),
    chapterPacing,
    repeatedWords,
  };
}
