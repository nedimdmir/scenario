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

export interface CharacterTrait {
  label: string;
  value: number; // 0..10
}

export interface CharacterDesign {
  build: 'slim' | 'average' | 'athletic' | 'broad';
  skinColor: string;
  faceShape: 'oval' | 'angular' | 'round' | 'heart';
  hairStyle: 'short' | 'long' | 'bob' | 'curly' | 'bun' | 'ponytail' | 'bald' | 'mohawk';
  hairColor: string;
  eyeStyle: 'calm' | 'sharp' | 'wide' | 'cyber';
  eyeColor: string;
  facialMark: 'none' | 'scar' | 'beard' | 'stubble' | 'glasses' | 'visor' | 'freckles';
  outfit: 'jacket' | 'coat' | 'armor' | 'robe' | 'suit' | 'tunic' | 'hoodie';
  outfitPrimary: string;
  outfitSecondary: string;
  accessory: 'none' | 'necklace' | 'badge' | 'scarf' | 'headset' | 'crown' | 'cloak';
  bgStyle: 'studio' | 'amber' | 'cyber' | 'forest' | 'crimson' | 'noir';
  palette: string[];
  traits: CharacterTrait[];
  arcAct1: string;
  arcAct2: string;
  arcAct3: string;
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
  design?: CharacterDesign;
}

export interface StoryboardPanel {
  id: string;
  shotNumber: string;
  sceneRef: string;
  section?: string;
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
  completed?: boolean;
  equipment?: string;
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

export interface GraphDrawing {
  id: string;
  kind: 'freehand' | 'arrow' | 'box' | 'text';
  color: string;
  width: number;
  points: { x: number; y: number }[];
  text?: string;
  fromNodeId?: string;
  toNodeId?: string;
}

export interface EntityUsage {
  source: 'screenplay' | 'novel' | 'storyboard';
  targetId: string;
  sceneIndex?: number;
  title: string;
  snippet: string;
}

export interface EntityReport {
  totalCount: number;
  firstAppearance: EntityUsage | null;
  usages: EntityUsage[];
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

export interface ProjectSnapshot {
  id: string;
  name: string;
  createdAt: string;
  script: ScriptBlock[];
  chapters: Chapter[];
  sheets: Sheet[];
  storyboard: StoryboardPanel[];
  beats: BeatCard[];
}

export interface ShootStrip {
  id: string;
  shootDay: number;
  order: number;
  sceneNumber: string;
  sceneHeading: string;
  intExt: 'INT' | 'EXT' | 'INT/EXT';
  timeOfDay: 'DAY' | 'NIGHT' | 'DAWN' | 'DUSK';
  location: string;
  cast: string[];
  estMinutes: number;
  status: 'planned' | 'shot' | 'omitted';
  equipment: string;
  notes: string;
}

export type FloorItemKind = 'camera' | 'actor' | 'light' | 'prop' | 'wall' | 'arrow';

export interface FloorPlanItem {
  id: string;
  kind: FloorItemKind;
  label: string;
  x: number;
  y: number;
  rotation: number;
  color: string;
  lens?: string;
  sheetId?: string;
  width?: number;
  height?: number;
}

export interface FloorPlan {
  id: string;
  name: string;
  sceneRef: string;
  items: FloorPlanItem[];
}

export type BreakdownDept =
  | 'cast'
  | 'props'
  | 'wardrobe'
  | 'makeup'
  | 'location'
  | 'sound'
  | 'vfx'
  | 'equipment';

export interface SceneBreakdown {
  id: string;
  sceneHeading: string;
  departments: Record<BreakdownDept, string[]>;
  notes: string;
}

export interface Project {
  schemaVersion: 2;
  id: string;
  title: string;
  author: string;
  logline: string;
  genre: string;
  genres?: string[];
  type: ProjectType;
  language: Language;
  wordGoal: number;
  coverImage?: string;
  treatment?: string;
  completedStages?: string[];
  novelStyle?: {
    fontFamily: string;
    fontSize: number;
    lineHeight: number;
  };
  updatedAt: string;
  script: ScriptBlock[];
  chapters: Chapter[];
  sheets: Sheet[];
  storyboard: StoryboardPanel[];
  storyboardAspect: AspectRatio;
  graph: {
    nodes: GraphNode[];
    edges: GraphEdge[];
    drawings?: GraphDrawing[];
  };
  worldMaps: WorldMap[];
  moodboard: MoodItem[];
  plotlines: Plotline[];
  beats: BeatCard[];
  snapshots: ProjectSnapshot[];
  shootingSchedule?: ShootStrip[];
  floorPlans?: FloorPlan[];
  sceneBreakdowns?: SceneBreakdown[];
}

export interface ProjectSummary {
  id: string;
  title: string;
  author: string;
  genre: string;
  projectType: ProjectType;
  logline: string;
  coverImage?: string | null;
  externalPath?: string | null;
  isLocked: boolean;
  updatedAt: string;
  createdAt: string;
  scenes: number;
  chapters: number;
  words: number;
  sheets: number;
  shots: number;
}

export type NavSection =
  | 'dashboard'
  | 'screenplay'
  | 'novel'
  | 'storyboard'
  | 'sheets'
  | 'characters'
  | 'characterDesigner'
  | 'graph'
  | 'worldmap'
  | 'production'
  | 'plot';
