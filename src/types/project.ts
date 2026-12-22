export type Language = 'tr' | 'en' | 'de' | 'es' | 'fr';

export type ProjectType = 'hybrid' | 'screenplay' | 'novel';

export type AspectRatio = '16:9' | '2.39:1' | '4:3' | '9:16';

export type ScriptBlockType =
  | 'scene'
  | 'action'
  | 'character'
  | 'parenthetical'
  | 'dialogue'
  | 'transition'
  | 'shot'
  | 'note';

export interface ScriptBlock {
  id: string;
  type: ScriptBlockType;
  text: string;
}

export type ChapterStatus = 'draft' | 'revised' | 'final';

export interface Chapter {
  id: string;
  part: string;
  title: string;
  synopsis: string;
  content: string;
  status: ChapterStatus;
  povCharacterId?: string;
  locationId?: string;
  notes: string;
}

export type SheetCategory = 'world' | 'character' | 'item' | 'location' | 'lore';

export interface CustomField {
  id: string;
  key: string;
  value: string;
}

export interface GalleryImage {
  id: string;
  image: string;
  caption: string;
}

export interface Sheet {
  id: string;
  category: SheetCategory;
  name: string;
  subtitle: string;
  image?: string;
  tags: string[];
  summary: string;
  fields: Record<string, string>;
  customFields: CustomField[];
  gallery: GalleryImage[];
  linkedIds: string[];
  color?: string;
}

export interface StoryboardPanel {
  id: string;
  shotNumber: string;
  sceneRef: string;
  title: string;
  image?: string;
  aspectRatio: AspectRatio;
  framing: string;
  angle: string;
  movement: string;
  lens: string;
  durationSec: number;
  action: string;
  audio: string;
  notes: string;
}

export interface GraphNode {
  id: string;
  sheetId?: string;
  label: string;
  category: SheetCategory;
  x: number;
  y: number;
  color?: string;
  image?: string;
}

export type RelationType =
  | 'ally'
  | 'enemy'
  | 'family'
  | 'romance'
  | 'owns'
  | 'locatedIn'
  | 'member'
  | 'custom';

export interface GraphEdge {
  id: string;
  fromId: string;
  toId: string;
  label: string;
  relationType: RelationType;
  color: string;
}

export interface MapPin {
  id: string;
  xPct: number;
  yPct: number;
  label: string;
  description: string;
  sheetId?: string;
  color: string;
}

export interface WorldMap {
  id: string;
  name: string;
  image?: string;
  pins: MapPin[];
}

export interface MoodItem {
  id: string;
  type: 'image' | 'note' | 'swatch';
  content: string;
  title: string;
  color?: string;
}

export interface Plotline {
  id: string;
  name: string;
  color: string;
}

export interface BeatCard {
  id: string;
  act: 1 | 2 | 3;
  order: number;
  plotlineId: string;
  title: string;
  summary: string;
  color: string;
  status: ChapterStatus;
  linkedSceneId?: string;
  linkedChapterId?: string;
}

export interface Project {
  schemaVersion: 1;
  id: string;
  title: string;
  author: string;
  logline: string;
  genre: string;
  type: ProjectType;
  language: Language;
  wordGoal: number;
  updatedAt: string;
  script: ScriptBlock[];
  chapters: Chapter[];
  sheets: Sheet[];
  storyboard: StoryboardPanel[];
  storyboardAspect: AspectRatio;
  graph: {
    nodes: GraphNode[];
    edges: GraphEdge[];
  };
  worldMaps: WorldMap[];
  moodboard: MoodItem[];
  plotlines: Plotline[];
  beats: BeatCard[];
}

export type NavSection =
  | 'dashboard'
  | 'screenplay'
  | 'novel'
  | 'storyboard'
  | 'sheets'
  | 'graph'
  | 'worldmap'
  | 'plot';

export interface ScenarioAPI {
  isElectron: boolean;
  saveProject: (payload: {
    content: string;
    filePath?: string | null;
    defaultName?: string;
  }) => Promise<{ canceled: boolean; filePath: string | null }>;
  saveProjectAs: (payload: {
    content: string;
    defaultName?: string;
  }) => Promise<{ canceled: boolean; filePath: string | null }>;
  openProject: () => Promise<{
    canceled: boolean;
    filePath: string | null;
    content: string | null;
  }>;
  exportText: (payload: {
    content: string;
    defaultName: string;
    filters: { name: string; extensions: string[] }[];
  }) => Promise<{ canceled: boolean; filePath: string | null }>;
  importText: (payload?: {
    filters?: { name: string; extensions: string[] }[];
  }) => Promise<{
    canceled: boolean;
    filePath: string | null;
    content: string | null;
  }>;
  exportPdf: (payload: {
    html: string;
    defaultName: string;
    landscape?: boolean;
  }) => Promise<{ canceled: boolean; filePath: string | null }>;
  getAppInfo: () => Promise<{ version: string; platform: string }>;
}
