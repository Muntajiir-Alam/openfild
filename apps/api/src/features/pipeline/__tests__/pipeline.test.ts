import assert from 'node:assert/strict';
import test from 'node:test';
import { AgentEditPlanSchema, TimelineState } from '@studio/shared-types';
import {
  scaleCompositionPropsToFps,
  snapUnlockedCutsToBeats,
  timelineStateToCompositionProps,
} from '@studio/video-engine';
import { realignWordTimestamps } from '../audioPolish.service';
import { decrypt, encrypt } from '../../../shared/tokenCrypto';
import {
  buildAssSubtitles,
  getTargetResolution,
  groupWordsIntoChunks,
} from '../ffmpeg-render.service';
import { stripMarkdownJsonFences } from '../llm.service';
import { getStylePreset } from '../stylePresets';
import {
  buildDeterministicMacroPlan,
  buildFixBoringLlmInstruction,
} from '../../timeline/agentMacros';
import { applyTimelineActionsServer } from '../orchestrator.service';
import { deriveThumbnailHeadline } from '../thumbnail.worker';
import { createBatchBodySchema } from '../../batches/batch.schema';
import { buildActivityBuckets } from '../../analytics/analytics.service';
import { generateTakesBodySchema, selectTakeBodySchema } from '../../scenes/scene.schema';
import { createIngredientBodySchema } from '../../vault/vault.schema';
import { registerBodySchema } from '../../auth/auth.schema';
import {
  AUTH_COOKIE_NAME,
  hashPassword,
  parseCookieHeader,
  verifyPassword,
} from '../../auth/auth.service';
import { generateProceduralBackdropPng } from '../visual.service';
import {
  buildProportionalWordTimestamps,
  buildWavBufferFromPcm,
} from '../tts.service';
import { sanitizeJobErrorMessage } from '../../../shared/utils/errorSanitizer';

test('getStylePreset resolves aliases accurately', () => {
  assert.equal(getStylePreset('cinematic').id, 'cinematic_history');
  assert.equal(getStylePreset('anime').id, '2d_anime');
  assert.equal(getStylePreset('pixar').id, '3d_pixar');
  assert.equal(getStylePreset('unknown_preset').id, 'dark_documentary');
});

test('getTargetResolution returns 1080p dimensions for 9:16 and 16:9', () => {
  assert.deepEqual(getTargetResolution('9:16'), { width: 1080, height: 1920 });
  assert.deepEqual(getTargetResolution('16:9'), { width: 1920, height: 1080 });
});

test('buildAssSubtitles generates word-highlighted ASS events with custom captionStyle', () => {
  const words = [
    { word: 'Aaj', startMs: 0, endMs: 300 },
    { word: 'hum', startMs: 300, endMs: 600 },
    { word: 'baat', startMs: 600, endMs: 900 },
    { word: 'karenge.', startMs: 900, endMs: 1300 },
  ];

  const chunks = groupWordsIntoChunks(words, 3);
  assert.equal(chunks.length, 2);

  const ass = buildAssSubtitles(words, '9:16', {
    font: 'Plus Jakarta Sans',
    highlightColor: '#22C55E',
    position: 'top',
    wordsPerChunk: 2,
  });
  assert.ok(ass.includes('PlayResX: 1080'));
  assert.ok(ass.includes('PlayResY: 1920'));
  // #22C55E -> BGR &H005EC522&, Alignment=8 for top
  assert.ok(ass.includes('&H005EC522&'));
  assert.ok(ass.includes(',8,40,40,'));
  assert.ok(ass.includes('{\\c&H005EC522&\\fscx110\\fscy110}Aaj{\\r} hum'));
});

test('stripMarkdownJsonFences extracts clean JSON from fenced LLM responses', () => {
  const fenced = '```json\n{"scenes": []}\n```';
  assert.equal(stripMarkdownJsonFences(fenced), '{"scenes": []}');

  const noisy = 'Here is the result:\n{"characters": []}\nHope that helps!';
  assert.equal(stripMarkdownJsonFences(noisy), '{"characters": []}');
});

test('encrypt and decrypt roundtrip works with TOKEN_ENCRYPTION_KEY', () => {
  const secret = 'ya29.test_oauth_token_12345';
  const cipherText = encrypt(secret);
  assert.notEqual(cipherText, secret);
  assert.equal(decrypt(cipherText), secret);
});

test('AgentEditPlanSchema validates atomic AI Copilot actions', () => {
  const samplePlan = {
    summary: 'Zoom scene 2 faster and add whoosh before scene 3',
    actions: [
      { type: 'UPDATE_SCENE_MOTION', sceneId: 'scene_2', cameraMotion: 'dynamic_action' },
      { type: 'ADD_SFX', sceneId: 'scene_3', sfxType: 'whoosh', offsetMs: -200 },
      { type: 'UPDATE_CAPTION_STYLE', highlightColor: '#22C55E', position: 'center' },
    ],
  };

  const parsed = AgentEditPlanSchema.safeParse(samplePlan);
  assert.equal(parsed.success, true);
});

test('timelineStateToCompositionProps maps TimelineState for Remotion Player & Worker', () => {
  const timeline: TimelineState = {
    fps: 30,
    aspectRatio: '9:16',
    totalDurationInFrames: 120,
    visualTrack: [
      {
        id: 'vis_1',
        sceneId: 'scene_1',
        orderIndex: 1,
        startFrame: 0,
        durationInFrames: 120,
        mediaUrl: '/storage/scene1.jpg',
        cameraMotion: 'zoom_in',
        transition: 'crossfade',
      },
    ],
    audioTrack: [
      {
        id: 'aud_1',
        sceneId: 'scene_1',
        startFrame: 0,
        durationInFrames: 120,
        audioUrl: '/storage/scene1.mp3',
        volume: 0.9,
      },
    ],
    captionTrack: {
      segments: [
        {
          id: 'cap_1',
          sceneId: 'scene_1',
          startFrame: 0,
          durationInFrames: 120,
          wordTimestamps: [{ word: 'Hello', startMs: 0, endMs: 400 }],
          text: 'Hello',
        },
      ],
      style: {
        font: 'Plus Jakarta Sans',
        highlightColor: '#22C55E',
        position: 'bottom',
        wordsPerChunk: 3,
      },
    },
    sfxTrack: [{ id: 'sfx_1', frame: 30, sfxType: 'whoosh', volume: 0.7 }],
    bgmTrack: { url: '/api/audio/bgm/lofi_ambient.wav', volume: 0.2, fadeOutFrames: 30 },
    trackControls: {
      captions: { muted: false, locked: false },
      visuals: { muted: false, locked: false },
      voiceover: { muted: false, locked: false },
      sfx: { muted: false, locked: false },
      bgm: { muted: false, locked: false },
    },
  };

  const props = timelineStateToCompositionProps(timeline, (u: string) => `http://127.0.0.1:4000${u}`);
  assert.equal(props.scenes.length, 1);
  assert.equal(props.scenes[0]?.mediaUrl, 'http://127.0.0.1:4000/storage/scene1.jpg');
  assert.equal(props.sfxTrack?.[0]?.src, 'http://127.0.0.1:4000/api/audio/sfx/whoosh.wav');
  assert.equal(props.captionStyle?.highlightColor, '#22C55E');
});

test('buildDeterministicMacroPlan builds zero-cost actions for preset macros', () => {
  const sampleTimeline: TimelineState = {
    fps: 30,
    aspectRatio: '9:16',
    totalDurationInFrames: 360,
    visualTrack: [
      {
        id: 'vis_1',
        sceneId: 's1',
        orderIndex: 1,
        startFrame: 0,
        durationInFrames: 180,
        mediaUrl: '/storage/1.jpg',
        cameraMotion: 'static',
        transition: 'crossfade',
      },
      {
        id: 'vis_2',
        sceneId: 's2',
        orderIndex: 2,
        startFrame: 180,
        durationInFrames: 180,
        mediaUrl: '/storage/2.jpg',
        cameraMotion: 'static',
        transition: 'crossfade',
      },
    ],
    audioTrack: [
      { id: 'a1', sceneId: 's1', startFrame: 0, durationInFrames: 180, audioUrl: '/1.mp3', volume: 1 },
      { id: 'a2', sceneId: 's2', startFrame: 180, durationInFrames: 180, audioUrl: '/2.mp3', volume: 1 },
    ],
    captionTrack: {
      segments: [],
      style: { font: 'Plus Jakarta Sans', highlightColor: '#FACC15', position: 'bottom', wordsPerChunk: 3 },
    },
    sfxTrack: [],
    bgmTrack: { url: null, volume: 0.2, fadeOutFrames: 30 },
    trackControls: {
      captions: { muted: false, locked: false },
      visuals: { muted: false, locked: false },
      voiceover: { muted: false, locked: false },
      sfx: { muted: false, locked: false },
      bgm: { muted: false, locked: false },
    },
  };

  const viral = buildDeterministicMacroPlan('VIRAL_SHORTS', sampleTimeline);
  assert.ok(viral);
  assert.ok(viral.actions.some((a) => a.type === 'UPDATE_CAPTION_STYLE' && a.wordsPerChunk === 2));
  assert.ok(viral.actions.some((a) => a.type === 'ADD_SFX' && a.sfxType === 'whoosh'));

  const cinematic = buildDeterministicMacroPlan('CINEMATIC', sampleTimeline);
  assert.ok(cinematic);
  assert.ok(cinematic.actions.some((a) => a.type === 'UPDATE_VISUAL_EFFECTS' && a.filmGrain && a.vignette));
  assert.ok(cinematic.actions.some((a) => a.type === 'UPDATE_BGM' && a.volume === 0.14));

  const hook = buildDeterministicMacroPlan('HOOK_BOOSTER', sampleTimeline);
  assert.ok(hook);
  assert.ok(hook.actions.some((a) => a.type === 'UPDATE_SCENE_MOTION' && a.cameraMotion === 'dynamic_action'));
  assert.ok(hook.actions.some((a) => a.type === 'UPDATE_CAPTION_STYLE' && a.highlightColor === '#22C55E'));

  assert.equal(buildDeterministicMacroPlan('FIX_BORING', sampleTimeline), null);
  const fixPrompt = buildFixBoringLlmInstruction(sampleTimeline);
  assert.ok(fixPrompt.includes('s1'));

  const applied = applyTimelineActionsServer(sampleTimeline, viral.actions);
  assert.equal(applied.captionTrack.style.wordsPerChunk, 2);
  assert.ok(applied.sfxTrack.some((s) => s.sfxType === 'whoosh'));
});

test('deriveThumbnailHeadline formats 3-5 punchy uppercase words cleanly', () => {
  assert.equal(
    deriveThumbnailHeadline('The Untold Railway Secret History Revealed', null, null, 'Fallback'),
    'THE UNTOLD RAILWAY SECRET HISTORY',
  );
  assert.equal(
    deriveThumbnailHeadline(undefined, undefined, '#Mystery *Deep* Ocean', 'Fallback'),
    'MYSTERY DEEP OCEAN',
  );
});

test('createBatchBodySchema validates staggered series batch payload', () => {
  const parsed = createBatchBodySchema.parse({
    name: 'History of Trains — Week 1',
    items: [
      { title: 'Ep 1', rawScript: 'In 1804 the very first steam locomotive rolled forward.' },
      { title: 'Ep 2', rawScript: 'A century later high speed rail transformed continents.' },
    ],
    stylePreset: 'cinematic_history',
    aspectRatio: '16:9',
    macroId: 'CINEMATIC',
    scheduleConfig: {
      startDate: '2026-12-01T18:00:00.000Z',
      intervalHours: 24,
      targetPlatforms: ['YOUTUBE'],
      stopBeforePublish: true,
    },
  });

  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.aspectRatio, '16:9');
  assert.equal(parsed.scheduleConfig.intervalHours, 24);
});

test('buildActivityBuckets aggregates 7d and 30d snapshots accurately', () => {
  const now = new Date('2026-11-29T12:00:00.000Z');
  const snapshotByDate = new Map([
    ['2026-11-28', { videosRendered: 2, totalViews: 1500 }],
    ['2026-11-29', { videosRendered: 3, totalViews: 2400 }],
  ]);
  const renderedProjectsByDate = new Map([
    ['2026-11-29', 4],
  ]);

  const buckets7d = buildActivityBuckets({
    range: '7d',
    now,
    snapshotByDate,
    renderedProjectsByDate,
  });

  assert.equal(buckets7d.length, 7);
  assert.equal(buckets7d[5]?.videosRendered, 2);
  assert.equal(buckets7d[5]?.totalViews, 1500);
  assert.equal(buckets7d[6]?.videosRendered, 4);
  assert.equal(buckets7d[6]?.totalViews, 2400);

  const buckets30d = buildActivityBuckets({
    range: '30d',
    now,
    snapshotByDate,
    renderedProjectsByDate,
  });
  assert.equal(buckets30d.length, 10);
});

test('Agent-First lock protection skips locked clips and supports templates & keyframes', () => {
  const timelineWithLock: TimelineState = {
    fps: 30,
    aspectRatio: '9:16',
    totalDurationInFrames: 240,
    visualTrack: [
      {
        id: 'vis_1',
        sceneId: 's1',
        orderIndex: 1,
        startFrame: 0,
        durationInFrames: 120,
        mediaUrl: '/storage/1.jpg',
        cameraMotion: 'zoom_in',
        transition: 'crossfade',
        isLocked: true,
        manuallyEditedFields: ['cameraMotion'],
      },
      {
        id: 'vis_2',
        sceneId: 's2',
        orderIndex: 2,
        startFrame: 120,
        durationInFrames: 120,
        mediaUrl: '/storage/2.jpg',
        cameraMotion: 'static',
        transition: 'crossfade',
      },
    ],
    audioTrack: [
      { id: 'a1', sceneId: 's1', startFrame: 0, durationInFrames: 120, audioUrl: '/1.mp3', volume: 1 },
      { id: 'a2', sceneId: 's2', startFrame: 120, durationInFrames: 120, audioUrl: '/2.mp3', volume: 1 },
    ],
    captionTrack: {
      segments: [
        { id: 'c1', sceneId: 's1', startFrame: 0, durationInFrames: 120, wordTimestamps: [], text: 'Hook', isLocked: true },
        { id: 'c2', sceneId: 's2', startFrame: 120, durationInFrames: 120, wordTimestamps: [], text: 'Body' },
      ],
      style: { font: 'Plus Jakarta Sans', highlightColor: '#FACC15', position: 'bottom', wordsPerChunk: 3 },
    },
    sfxTrack: [],
    bgmTrack: { url: null, volume: 0.2, fadeOutFrames: 30 },
    trackControls: {
      captions: { muted: false, locked: false },
      visuals: { muted: false, locked: false },
      voiceover: { muted: false, locked: false },
      sfx: { muted: false, locked: false },
      bgm: { muted: false, locked: false },
    },
  };

  const hookPlan = buildDeterministicMacroPlan('HOOK_BOOSTER', timelineWithLock);
  assert.ok(hookPlan);
  // Locked Scene 1 must not receive visual motion/SFX actions
  assert.equal(
    hookPlan.actions.some((a) => 'sceneId' in a && a.sceneId === 's1'),
    false,
  );

  const edited = applyTimelineActionsServer(timelineWithLock, [
    { type: 'UPDATE_SCENE_MOTION', sceneId: 's1', cameraMotion: 'dynamic_action' },
    { type: 'SET_CAPTION_TEMPLATE', templateId: 'NEON_GLOW', sceneId: 's2' },
    {
      type: 'SET_CLIP_KEYFRAMES',
      sceneId: 's2',
      keyframes: [
        { frameOffset: 0, scale: 1, x: 0, y: 0, opacity: 1 },
        { frameOffset: 45, scale: 1.3, x: 0, y: -2, opacity: 1 },
      ],
    },
  ]);

  // s1 remained zoom_in because it is locked; s2 received template and keyframes
  assert.equal(edited.visualTrack[0]?.cameraMotion, 'zoom_in');
  assert.equal(edited.captionTrack.segments[1]?.captionTemplate, 'NEON_GLOW');
  assert.equal(edited.visualTrack[1]?.keyframes?.length, 2);
});

test('Flow Visual & Ingredients schemas validate takes, ingredients, and selection', () => {
  const takesReq = generateTakesBodySchema.parse({
    prompt: 'Neon alleyway rainstorm, volumetric emerald fog',
    count: 4,
    attachedIngredients: [
      {
        refType: 'CHARACTER',
        assetId: '507f1f77bcf86cd799439011',
        imageUrl: '/storage/vault/characters/arjun.jpg',
        label: 'Inspector Arjun',
      },
    ],
    aspectRatio: '9:16',
  });
  assert.equal(takesReq.count, 4);
  assert.equal(takesReq.attachedIngredients.length, 1);

  const sel = selectTakeBodySchema.parse({ takeId: 'take_12345' });
  assert.equal(sel.takeId, 'take_12345');

  const ing = createIngredientBodySchema.parse({
    name: 'Cyberpunk Jacket',
    category: 'prop',
    imageUrl: '/storage/vault/ingredients/jacket.png',
    promptNotes: 'Glowing emerald collar seams',
  });
  assert.equal(ing.category, 'prop');
});

test('Motion-graphics widgets and split-screen actions validate, apply, and scale to 60fps', () => {
  const plan = AgentEditPlanSchema.parse({
    summary: 'Add counter, newspaper highlight, and split screen',
    actions: [
      {
        type: 'ADD_WIDGET',
        widgetType: 'ANIMATED_COUNTER',
        sceneId: 's1',
        startFrame: 15,
        durationInFrames: 90,
        position: 'center',
        props: {
          startValue: 0,
          endValue: 500,
          prefix: '₹',
          suffix: 'Cr',
          label: 'Revenue Surge',
          accentColor: '#22C55E',
        },
      },
      {
        type: 'ADD_WIDGET',
        widgetType: 'NEWSPAPER_HIGHLIGHT',
        sceneId: 's2',
        startFrame: 120,
        durationInFrames: 90,
        position: 'center',
        props: {
          headline: 'First Steam Engine Launches Global Trade',
          highlightedPhrase: 'First Steam Engine',
          sourceName: 'DAILY CHRONICLE',
          highlightColor: '#FACC15',
        },
      },
      {
        type: 'SET_SPLIT_LAYOUT',
        sceneId: 's2',
        layoutMode: 'split_vertical',
        secondaryMediaUrl: '/storage/scene2_after.jpg',
        splitLabels: ['Before', 'After'],
      },
    ],
  });
  assert.equal(plan.actions.length, 3);

  const baseTimeline: TimelineState = {
    fps: 30,
    aspectRatio: '9:16',
    totalDurationInFrames: 240,
    visualTrack: [
      {
        id: 'v1',
        sceneId: 's1',
        orderIndex: 1,
        startFrame: 0,
        durationInFrames: 120,
        mediaUrl: '/storage/s1.jpg',
        cameraMotion: 'zoom_in',
        transition: 'crossfade',
        isLocked: true,
      },
      {
        id: 'v2',
        sceneId: 's2',
        orderIndex: 2,
        startFrame: 120,
        durationInFrames: 120,
        mediaUrl: '/storage/s2.jpg',
        cameraMotion: 'static',
        transition: 'crossfade',
        isLocked: false,
      },
    ],
    audioTrack: [
      { id: 'a1', sceneId: 's1', startFrame: 0, durationInFrames: 120, audioUrl: '/storage/a1.mp3', volume: 1 },
      { id: 'a2', sceneId: 's2', startFrame: 120, durationInFrames: 120, audioUrl: '/storage/a2.mp3', volume: 1 },
    ],
    captionTrack: {
      segments: [
        { id: 'c1', sceneId: 's1', startFrame: 0, durationInFrames: 120, wordTimestamps: [], text: 'One' },
        { id: 'c2', sceneId: 's2', startFrame: 120, durationInFrames: 120, wordTimestamps: [], text: 'Two' },
      ],
      style: { font: 'Plus Jakarta Sans', highlightColor: '#22C55E', position: 'bottom', wordsPerChunk: 2 },
    },
    widgetTrack: [],
    sfxTrack: [],
    bgmTrack: { url: null, volume: 0.15, fadeOutFrames: 30 },
    trackControls: {
      captions: { muted: false, locked: false },
      visuals: { muted: false, locked: false },
      voiceover: { muted: false, locked: false },
      sfx: { muted: false, locked: false },
      bgm: { muted: false, locked: false },
      widgets: { muted: false, locked: false },
    },
  };

  const edited = applyTimelineActionsServer(baseTimeline, plan.actions);
  assert.equal(edited.widgetTrack?.length, 2);
  assert.equal(edited.visualTrack[1]?.layoutMode, 'split_vertical');
  assert.deepEqual(edited.visualTrack[1]?.splitLabels, ['Before', 'After']);

  const compProps = timelineStateToCompositionProps(edited);
  const scaled60 = scaleCompositionPropsToFps(compProps, 60);
  assert.equal(scaled60.fps, 60);
  assert.equal(scaled60.widgetTrack?.[0]?.startFrame, 30);
  assert.equal(scaled60.widgetTrack?.[0]?.durationInFrames, 180);
  assert.equal(scaled60.scenes[1]?.layoutMode, 'split_vertical');
});

test('APPLY_VIBE and APPLY_PALETTE actions respect locked clips and populate projectVibe', () => {
  const plan = AgentEditPlanSchema.parse({
    summary: 'Apply Cyberpunk Tech vibe and extracted moodboard palette',
    actions: [
      { type: 'APPLY_VIBE', vibeId: 'CYBERPUNK_TECH' },
      {
        type: 'APPLY_PALETTE',
        primaryAccent: '#10B981',
        darkTone: '#071410',
        lightTone: '#ECFDF5',
        sourceLabel: 'moodboard.png',
      },
    ],
  });

  const timeline: TimelineState = {
    fps: 30,
    aspectRatio: '9:16',
    totalDurationInFrames: 240,
    visualTrack: [
      {
        id: 'v1',
        sceneId: 's1',
        orderIndex: 1,
        startFrame: 0,
        durationInFrames: 120,
        mediaUrl: '/storage/s1.jpg',
        cameraMotion: 'pan_left',
        transition: 'none',
        isLocked: true,
      },
      {
        id: 'v2',
        sceneId: 's2',
        orderIndex: 2,
        startFrame: 120,
        durationInFrames: 120,
        mediaUrl: '/storage/s2.jpg',
        cameraMotion: 'static',
        transition: 'crossfade',
        isLocked: false,
      },
    ],
    audioTrack: [
      { id: 'a1', sceneId: 's1', startFrame: 0, durationInFrames: 120, audioUrl: '/storage/a1.mp3', volume: 1 },
      { id: 'a2', sceneId: 's2', startFrame: 120, durationInFrames: 120, audioUrl: '/storage/a2.mp3', volume: 1 },
    ],
    captionTrack: {
      segments: [
        { id: 'c1', sceneId: 's1', startFrame: 0, durationInFrames: 120, wordTimestamps: [], text: 'One' },
        { id: 'c2', sceneId: 's2', startFrame: 120, durationInFrames: 120, wordTimestamps: [], text: 'Two' },
      ],
      style: { font: 'Plus Jakarta Sans', highlightColor: '#FACC15', position: 'bottom', wordsPerChunk: 3 },
    },
    widgetTrack: [
      {
        id: 'w1',
        type: 'ANIMATED_COUNTER',
        startFrame: 0,
        durationInFrames: 90,
        position: 'center',
        isLocked: false,
        props: { startValue: 0, endValue: 100, label: 'Growth', accentColor: '#FACC15' },
      },
    ],
    sfxTrack: [],
    bgmTrack: { url: null, volume: 0.15, fadeOutFrames: 30 },
    trackControls: {
      captions: { muted: false, locked: false },
      visuals: { muted: false, locked: false },
      voiceover: { muted: false, locked: false },
      sfx: { muted: false, locked: false },
      bgm: { muted: false, locked: false },
      widgets: { muted: false, locked: false },
    },
  };

  const edited = applyTimelineActionsServer(timeline, plan.actions);
  assert.equal(edited.visualTrack[0]?.cameraMotion, 'pan_left');
  assert.equal(edited.visualTrack[1]?.transition, 'glitch');
  assert.equal(edited.projectVibe?.vibeId, 'CYBERPUNK_TECH');
  assert.equal(edited.projectVibe?.vignetteColor, '#071410');
  assert.equal(edited.captionTrack.style.highlightColor, '#10B981');
  assert.equal(edited.captionTrack.style.primaryColor, '#ECFDF5');
  assert.equal(edited.widgetTrack?.[0]?.props.accentColor, '#10B981');

  const compProps = timelineStateToCompositionProps(edited);
  assert.equal(
    compProps.projectVibe?.cssFilter,
    'contrast(1.2) saturate(1.35) hue-rotate(-10deg)',
  );
});

test('Audio polish timestamp realignment, BGM beat sync, 2.5D cutouts, and paper_tear transitions work', () => {
  const realigned = realignWordTimestamps(
    [
      { word: 'Hello', startMs: 400, endMs: 800 },
      { word: 'world', startMs: 850, endMs: 1300 },
    ],
    250,
    1200,
  );
  assert.equal(realigned[0]?.startMs, 150);
  assert.equal(realigned[0]?.endMs, 550);
  assert.equal(realigned[1]?.endMs, 1050);

  const plan = AgentEditPlanSchema.parse({
    summary: 'Sync cuts to beats, add paper tear transition & 2.5D cutout',
    actions: [
      { type: 'SYNC_CUTS_TO_BEATS', beatFrames: [96, 210], toleranceFrames: 12 },
      { type: 'SET_SCENE_TRANSITION', sceneId: 's2', transitionType: 'paper_tear' },
      {
        type: 'ADD_FOREGROUND_CUTOUT',
        sceneId: 's2',
        imageUrl: '/storage/assets/graphics/train_cutout.png',
        depthSpeed: 1.5,
        position: 'bottom-right',
        scale: 0.9,
      },
    ],
  });
  assert.equal(plan.actions.length, 3);

  const base: TimelineState = {
    fps: 30,
    aspectRatio: '9:16',
    totalDurationInFrames: 210,
    visualTrack: [
      {
        id: 'v1',
        sceneId: 's1',
        orderIndex: 1,
        startFrame: 0,
        durationInFrames: 90,
        mediaUrl: '/storage/s1.jpg',
        cameraMotion: 'zoom_in',
        transition: 'none',
        isLocked: false,
      },
      {
        id: 'v2',
        sceneId: 's2',
        orderIndex: 2,
        startFrame: 90,
        durationInFrames: 120,
        mediaUrl: '/storage/s2.jpg',
        cameraMotion: 'static',
        transition: 'crossfade',
        isLocked: false,
      },
    ],
    audioTrack: [
      { id: 'a1', sceneId: 's1', startFrame: 0, durationInFrames: 90, audioUrl: '/storage/a1.mp3', volume: 1 },
      { id: 'a2', sceneId: 's2', startFrame: 90, durationInFrames: 120, audioUrl: '/storage/a2.mp3', volume: 1 },
    ],
    captionTrack: {
      segments: [
        { id: 'c1', sceneId: 's1', startFrame: 0, durationInFrames: 90, wordTimestamps: [], text: 'One' },
        { id: 'c2', sceneId: 's2', startFrame: 90, durationInFrames: 120, wordTimestamps: [], text: 'Two' },
      ],
      style: { font: 'Plus Jakarta Sans', highlightColor: '#22C55E', position: 'bottom', wordsPerChunk: 3 },
    },
    sfxTrack: [],
    bgmTrack: { url: '/api/audio/bgm/upbeat_pulse.wav', volume: 0.2, fadeOutFrames: 30 },
    trackControls: {
      captions: { muted: false, locked: false },
      visuals: { muted: false, locked: false },
      voiceover: { muted: false, locked: false },
      sfx: { muted: false, locked: false },
      bgm: { muted: false, locked: false },
      widgets: { muted: false, locked: false },
    },
  };

  const beatSynced = snapUnlockedCutsToBeats(base, [96, 210], 12);
  assert.equal(beatSynced.timeline.visualTrack[0]?.durationInFrames, 96);
  assert.equal(beatSynced.timeline.visualTrack[1]?.startFrame, 96);

  const edited = applyTimelineActionsServer(base, plan.actions);
  assert.equal(edited.visualTrack[0]?.durationInFrames, 96);
  assert.equal(edited.visualTrack[1]?.transition, 'paper_tear');
  assert.equal(edited.visualTrack[1]?.foregroundCutout?.depthSpeed, 1.5);
});

test('auth hardening enforces 8-char password, bcrypt 12 rounds, and cookie parsing', async () => {
  const shortRes = registerBodySchema.safeParse({
    name: 'Creator Name',
    email: 'creator@example.com',
    password: '1234567',
  });
  assert.equal(shortRes.success, false);

  const validRes = registerBodySchema.safeParse({
    name: 'Creator Name',
    email: 'Creator@Example.com',
    password: 'strongpassword123',
  });
  assert.equal(validRes.success, true);
  if (validRes.success) {
    assert.equal(validRes.data.email, 'creator@example.com');
  }

  const hashed = await hashPassword('strongpassword123');
  assert.ok(hashed.startsWith('$2b$12$') || hashed.startsWith('$2a$12$'));
  assert.equal(await verifyPassword('strongpassword123', hashed), true);
  assert.equal(await verifyPassword('wrongpassword', hashed), false);

  const parsedCookies = parseCookieHeader(
    `theme=dark; ${AUTH_COOKIE_NAME}=abc.def.ghi; empty=`,
  );
  assert.equal(parsedCookies[AUTH_COOKIE_NAME], 'abc.def.ghi');
});

test('generateProceduralBackdropPng creates a valid non-empty PNG fallback buffer', () => {
  const png = generateProceduralBackdropPng({
    prompt: 'Cinematic cyberpunk city neon street',
    width: 320,
    height: 180,
    seed: 42,
  });
  assert.ok(png.length > 5000);
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
});

test('sanitizeJobErrorMessage strips internal tracebacks, commands, and paths', () => {
  const rawTrace =
    'EdgeTTS synthesis failed (hi-IN-MadhurNeural): Command failed: /home/user/apps/api/.venv/bin/python -c import asyncio Traceback (most recent call last): ConnectionTimeoutError: wss://speech.platform.bing.com/?TrustedClientToken=secret';
  const cleaned = sanitizeJobErrorMessage(new Error(rawTrace), 'Voice synthesis failed.');
  assert.equal(cleaned.includes('/home/'), false);
  assert.equal(cleaned.includes('Traceback'), false);
  assert.equal(cleaned.includes('TrustedClientToken'), false);

  const rawPathErr = 'ENOENT: open /app/storage/projects/abc/audio.mp3 failed';
  const cleanedPath = sanitizeJobErrorMessage(new Error(rawPathErr), 'Media file missing.');
  assert.equal(cleanedPath, 'Media file missing.');
});

test('buildWavBufferFromPcm & buildProportionalWordTimestamps generate valid WAV and word timings', () => {
  const pcm = Buffer.alloc(4800);
  const wav = buildWavBufferFromPcm(pcm, 24000, 1, 16);
  assert.equal(wav.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(wav.subarray(8, 12).toString('ascii'), 'WAVE');
  assert.equal(wav.length, 44 + 4800);

  const words = buildProportionalWordTimestamps('Godot Open source Zero cost', 2000);
  assert.equal(words.length, 5);
  assert.equal(words[0]?.startMs, 0);
  assert.equal(words[4]?.endMs, 2000);
});
