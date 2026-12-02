import { Request, Response } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { z } from 'zod';
import { getLocalStorageRootDir, getStorageService } from '../../config/storage';
import { NotFoundError } from '../../shared/middleware/error-handler';
import { sendSuccess } from '../../shared/utils/http';
import { getTTSService } from '../pipeline/tts.service';
import { ensureBgmTrackFile, getCuratedBgmTracks } from './bgm.service';
import { ensureSfxTrackFile } from './sfx.service';

export const previewVoiceBodySchema = z.object({
  voiceId: z.string().trim().min(1).max(120),
  text: z.string().trim().max(300).optional(),
  rate: z
    .string()
    .trim()
    .regex(/^[+-]\d{1,3}%$/)
    .optional(),
});

export async function listCuratedVoices(_req: Request, res: Response): Promise<void> {
  const voices = getTTSService().getCuratedVoices();
  sendSuccess(res, voices);
}

export async function previewVoice(req: Request, res: Response): Promise<void> {
  const body = req.body as z.infer<typeof previewVoiceBodySchema>;
  const tts = getTTSService();
  const voicePreset = tts.getCuratedVoices().find((v) => v.id === body.voiceId);
  const sampleText =
    body.text?.trim() ||
    voicePreset?.sampleText ||
    'Welcome to Openfild. Your studio voiceover sounds crisp and broadcast-ready.';
  const isDefaultPreview = !body.text?.trim() && (!body.rate || body.rate === '+0%');
  const safeId = body.voiceId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const cacheKey = `cache/voice-previews/${safeId}.mp3`;

  if (isDefaultPreview) {
    const localPath = path.resolve(getLocalStorageRootDir(), cacheKey);
    try {
      const stat = await fs.stat(localPath);
      if (stat.size > 512) {
        sendSuccess(res, {
          audioUrl: getStorageService().getPublicUrl(cacheKey),
          provider: 'cached',
          cached: true,
        });
        return;
      }
    } catch {
      // Cache miss, synthesize below
    }
  }

  const result = await tts.synthesizeSpeech({
    text: sampleText,
    voiceId: body.voiceId,
    rate: body.rate ?? '+0%',
  });

  try {
    const key = isDefaultPreview
      ? cacheKey
      : `cache/voice-previews/custom_${safeId}_${Date.now()}.mp3`;
    const audioUrl = await getStorageService().saveFile(result.tempFilePath, key);
    sendSuccess(res, {
      audioUrl: `${audioUrl}${isDefaultPreview ? '' : `?v=${Date.now()}`}`,
      provider: result.provider,
      cached: false,
    });
  } finally {
    await result.cleanup();
  }
}

export async function listBgmTracks(_req: Request, res: Response): Promise<void> {
  sendSuccess(res, getCuratedBgmTracks());
}

export async function streamBgmTrack(req: Request, res: Response): Promise<void> {
  const trackId = req.params.trackId as string;
  const filePath = await ensureBgmTrackFile(trackId);
  if (!filePath) {
    throw new NotFoundError('BGM Track', trackId);
  }
  res.setHeader('Content-Type', 'audio/wav');
  res.sendFile(filePath);
}

export async function streamSfxTrack(req: Request, res: Response): Promise<void> {
  const sfxId = req.params.sfxId as string;
  const filePath = await ensureSfxTrackFile(sfxId);
  if (!filePath) {
    throw new NotFoundError('SFX Track', sfxId);
  }
  res.setHeader('Content-Type', 'audio/wav');
  res.sendFile(filePath);
}
