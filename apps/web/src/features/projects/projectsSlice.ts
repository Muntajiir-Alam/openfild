import { PayloadAction, createSlice } from '@reduxjs/toolkit';
import { AspectRatio } from '@studio/shared-types';

export type StudioView =
  | 'dashboard'
  | 'scripts'
  | 'studio'
  | 'queue'
  | 'publish'
  | 'batches'
  | 'vault'
  | 'settings'
  | 'workspace';

export interface ScriptDraftPreset {
  title: string;
  rawScript: string;
  stylePreset: string;
  aspectRatio: AspectRatio;
  voiceId: string;
}

interface ProjectsUIState {
  activeProjectId: string | null;
  activeView: StudioView;
  searchQuery: string;
  isCommandPaletteOpen: boolean;
  safeZoneVisible: boolean;
  scriptDraftPreset: ScriptDraftPreset | null;
  studioSectionFocus: 'timeline' | 'storyboard' | 'publish' | null;
}

const initialView: StudioView =
  typeof window !== 'undefined' && window.location.pathname === '/settings'
    ? 'settings'
    : 'dashboard';

const initialState: ProjectsUIState = {
  activeProjectId: null,
  activeView: initialView,
  searchQuery: '',
  isCommandPaletteOpen: false,
  safeZoneVisible: false,
  scriptDraftPreset: null,
  studioSectionFocus: null,
};

const projectsSlice = createSlice({
  name: 'projects',
  initialState,
  reducers: {
    setActiveProjectId(state, action: PayloadAction<string | null>) {
      state.activeProjectId = action.payload;
      state.activeView = action.payload ? 'studio' : 'scripts';
    },
    setActiveView(state, action: PayloadAction<StudioView>) {
      state.activeView = action.payload;
    },
    setSearchQuery(state, action: PayloadAction<string>) {
      state.searchQuery = action.payload;
    },
    setCommandPaletteOpen(state, action: PayloadAction<boolean>) {
      state.isCommandPaletteOpen = action.payload;
    },
    toggleCommandPalette(state) {
      state.isCommandPaletteOpen = !state.isCommandPaletteOpen;
    },
    setSafeZoneVisible(state, action: PayloadAction<boolean>) {
      state.safeZoneVisible = action.payload;
    },
    toggleSafeZoneVisible(state) {
      state.safeZoneVisible = !state.safeZoneVisible;
    },
    setScriptDraftPreset(state, action: PayloadAction<ScriptDraftPreset | null>) {
      state.scriptDraftPreset = action.payload;
    },
    setStudioSectionFocus(
      state,
      action: PayloadAction<'timeline' | 'storyboard' | 'publish' | null>,
    ) {
      state.studioSectionFocus = action.payload;
    },
    resetProjectsUI(state) {
      state.activeProjectId = null;
      state.activeView = 'dashboard';
      state.searchQuery = '';
      state.isCommandPaletteOpen = false;
      state.safeZoneVisible = false;
      state.scriptDraftPreset = null;
      state.studioSectionFocus = null;
    },
  },
});

export const {
  setActiveProjectId,
  setActiveView,
  setSearchQuery,
  setCommandPaletteOpen,
  toggleCommandPalette,
  setSafeZoneVisible,
  toggleSafeZoneVisible,
  setScriptDraftPreset,
  setStudioSectionFocus,
  resetProjectsUI,
} = projectsSlice.actions;
export const projectsReducer = projectsSlice.reducer;
