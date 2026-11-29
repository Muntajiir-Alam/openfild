import { Router } from 'express';
import { asyncHandler } from '../../shared/utils/http';
import * as audioController from './audio.controller';

const router = Router();

router.get('/voices', asyncHandler(audioController.listCuratedVoices));
router.get('/bgm-tracks', asyncHandler(audioController.listBgmTracks));
router.get('/bgm/:trackId', asyncHandler(audioController.streamBgmTrack));
router.get('/sfx/:sfxId', asyncHandler(audioController.streamSfxTrack));

export const audioRoutes = router;
