import { Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import {
  ASPECT_RATIOS,
  BUILT_IN_TEMPLATES,
  VIDEO_TEMPLATE_CATEGORIES,
  VideoTemplate,
} from '@studio/shared-types';
import { NotFoundError } from '../../shared/middleware/error-handler';
import { objectIdSchema, sendSuccess } from '../../shared/utils/http';
import { AuthenticatedRequest, requireAuthUserId } from '../auth/auth.middleware';
import { TemplateModel, toVideoTemplateDTO } from './template.model';

export const templateIdParamsSchema = z.object({
  id: objectIdSchema,
});

export const createTemplateBodySchema = z.object({
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().max(400).optional().default(''),
  category: z.enum(VIDEO_TEMPLATE_CATEGORIES).optional().default('Education'),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).optional().default([]),
  rawScript: z.string().trim().min(10).max(20000),
  stylePreset: z.string().trim().min(1).max(100).default('dark_documentary'),
  voiceId: z.string().trim().min(1).max(100).default('hi-IN-MadhurNeural'),
  aspectRatio: z.enum(ASPECT_RATIOS).default('9:16'),
  estimatedDurationSec: z.coerce.number().int().min(5).max(1800).optional().default(45),
  locale: z.string().trim().min(2).max(16).optional().default('en-US'),
});

export const updateTemplateBodySchema = createTemplateBodySchema.partial();

/** GET /api/templates */
export async function listTemplates(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const customDocs = req.authUser?.id
    ? await TemplateModel.find({
        userId: new Types.ObjectId(req.authUser.id),
      }).sort({ createdAt: -1 })
    : [];

  const combined: VideoTemplate[] = [
    ...customDocs.map(toVideoTemplateDTO),
    ...BUILT_IN_TEMPLATES,
  ];
  sendSuccess(res, combined);
}

/** GET /api/templates/:id */
export async function getTemplate(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const id = req.params.id as string;
  const builtIn = BUILT_IN_TEMPLATES.find((t) => t.id === id);
  if (builtIn) {
    sendSuccess(res, builtIn);
    return;
  }

  if (Types.ObjectId.isValid(id)) {
    const filter: Record<string, unknown> = { _id: new Types.ObjectId(id) };
    if (req.authUser?.id) {
      filter.userId = new Types.ObjectId(req.authUser.id);
    }
    const doc = await TemplateModel.findOne(filter);
    if (doc) {
      sendSuccess(res, toVideoTemplateDTO(doc));
      return;
    }
  }

  throw new NotFoundError('Template', id);
}

/** POST /api/templates */
export async function createTemplate(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const body = req.body as z.infer<typeof createTemplateBodySchema>;

  const doc = await TemplateModel.create({
    userId: new Types.ObjectId(userId),
    title: body.title,
    description: body.description,
    category: body.category,
    tags: body.tags,
    rawScript: body.rawScript,
    stylePreset: body.stylePreset,
    voiceId: body.voiceId,
    aspectRatio: body.aspectRatio,
    estimatedDurationSec: body.estimatedDurationSec,
    locale: body.locale,
  });

  sendSuccess(res, toVideoTemplateDTO(doc), 201);
}

/** PATCH /api/templates/:id */
export async function updateTemplate(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const id = req.params.id as string;
  const body = req.body as z.infer<typeof updateTemplateBodySchema>;

  const updated = await TemplateModel.findOneAndUpdate(
    { _id: new Types.ObjectId(id), userId: new Types.ObjectId(userId) },
    { $set: body },
    { new: true, runValidators: true },
  );

  if (!updated) {
    throw new NotFoundError('Template', id);
  }

  sendSuccess(res, toVideoTemplateDTO(updated));
}

/** DELETE /api/templates/:id */
export async function deleteTemplate(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const userId = requireAuthUserId(req);
  const id = req.params.id as string;

  const deleted = await TemplateModel.findOneAndDelete({
    _id: new Types.ObjectId(id),
    userId: new Types.ObjectId(userId),
  });

  if (!deleted) {
    throw new NotFoundError('Template', id);
  }

  sendSuccess(res, { id });
}
