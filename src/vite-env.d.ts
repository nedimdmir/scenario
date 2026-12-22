/// <reference types="vite/client" />
import type { ScenarioAPI } from './types/project';

declare global {
  interface Window {
    scenarioAPI?: ScenarioAPI;
  }
}

export {};
