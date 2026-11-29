import { Request, Response } from 'express';
import { NotFoundError } from '../../shared/middleware/error-handler';
import { sendSuccess } from '../../shared/utils/http';
import { getTTSService } from '../pipeline/tts.service';
import { ensureBgmTrackFile, getCuratedBgmTracks } from './bgm.service';
import { ensureSfxTrackFile } from './sfx.service';

export async function listCuratedVoices(_req: Request, res: Response): Promise<void> {
  const voices = getTTSService().getCuratedVoices();
  sendSuccess(res, voices);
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
