import { BatchDTO, BatchProjectSummaryDTO } from '@studio/shared-types';
import { Types } from 'mongoose';
import { NotFoundError } from '../../shared/middleware/error-handler';
import { JobModel } from '../jobs/job.model';
import { pauseAutoPilot } from '../pipeline/orchestrator.service';
import { getBatchCoordinatorQueue } from '../pipeline/queues';
import { ProjectModel } from '../projects/project.model';
import { BrandKitModel } from '../vault/brandKit.model';
import { BatchModel, IBatch, toBatchDTO } from './batch.model';
import { CreateBatchBody } from './batch.schema';

function computeProjectProgress(
  status: string,
  autoPilotState: string,
  currentStage: string | null | undefined,
  latestRenderProgress?: number,
): number {
  if (autoPilotState === 'COMPLETED' || status === 'DONE') return 100;
  if (autoPilotState === 'FAILED') return 0;
  if (status === 'DRAFT' && autoPilotState === 'IDLE') return 0;
  if (status === 'RENDERING') {
    return Math.max(70, Math.min(99, latestRenderProgress ?? 75));
  }
  if (currentStage === 'ASSET_GENERATION' || status === 'GENERATING') return 45;
  if (currentStage === 'SCRIPT_ANALYSIS' || status === 'ANALYZING') return 15;
  if (status === 'REVIEW') return 65;
  return 10;
}

async function hydrateBatchProjects(
  batch: IBatch,
): Promise<BatchProjectSummaryDTO[]> {
  if (batch.projectIds.length === 0) return [];

  const [projects, activeRenderJobs] = await Promise.all([
    ProjectModel.find({ _id: { $in: batch.projectIds } }),
    JobModel.find({
      projectId: { $in: batch.projectIds },
      jobType: 'RENDER',
      status: { $in: ['QUEUED', 'ACTIVE', 'COMPLETED'] },
    })
      .sort({ updatedAt: -1 })
      .limit(50),
  ]);

  const projectMap = new Map(projects.map((p) => [p._id.toString(), p]));
  const renderProgressByProject = new Map<string, number>();
  for (const job of activeRenderJobs) {
    const pid = job.projectId.toString();
    if (!renderProgressByProject.has(pid)) {
      renderProgressByProject.set(pid, job.progress);
    }
  }

  const summaries: BatchProjectSummaryDTO[] = [];
  for (const pid of batch.projectIds) {
    const p = projectMap.get(pid.toString());
    if (!p) continue;
    const autoState = p.autoPilot?.state ?? 'IDLE';
    const currentStage = p.autoPilot?.currentStage ?? null;
    const progress = computeProjectProgress(
      p.status,
      autoState,
      currentStage,
      renderProgressByProject.get(p._id.toString()),
    );

    summaries.push({
      id: p._id.toString(),
      title: p.title,
      status: p.status,
      finalVideoUrl: p.finalVideoUrl ?? null,
      thumbnailUrl: p.thumbnailUrl ?? null,
      scheduledAt: p.autoPilot?.scheduledAt
        ? p.autoPilot.scheduledAt.toISOString()
        : null,
      autoPilotState: autoState,
      currentStage,
      errorMessage: p.autoPilot?.errorMessage ?? null,
      progress,
    });
  }

  return summaries;
}

export async function createBatch(
  input: CreateBatchBody,
  userId?: string,
): Promise<BatchDTO> {
  const userObjectId = userId ? new Types.ObjectId(userId) : null;
  const brandKit = input.brandKitId
    ? await BrandKitModel.findOne({
        _id: new Types.ObjectId(input.brandKitId),
        ...(userObjectId ? { userId: userObjectId } : {}),
      })
    : null;

  if (input.brandKitId && !brandKit) {
    throw new NotFoundError('BrandKit', input.brandKitId);
  }

  const resolvedVoiceId =
    input.voiceId?.trim() || brandKit?.defaultVoiceId || 'en-US-AriaNeural';
  const resolvedStyle =
    input.stylePreset || brandKit?.defaultStylePreset || 'dark_documentary';

  const startDate = new Date(input.scheduleConfig.startDate);
  const intervalMs = input.scheduleConfig.intervalHours * 3600_000;

  const batchDoc = await BatchModel.create({
    userId: userObjectId,
    name: input.name,
    projectIds: [],
    brandKitId: brandKit ? brandKit._id : null,
    stylePreset: resolvedStyle,
    aspectRatio: input.aspectRatio,
    voiceId: resolvedVoiceId,
    macroId: input.macroId ?? 'VIRAL_SHORTS',
    scheduleConfig: {
      startDate,
      intervalHours: input.scheduleConfig.intervalHours,
      targetPlatforms: input.scheduleConfig.targetPlatforms ?? [],
      stopBeforePublish: input.scheduleConfig.stopBeforePublish ?? true,
    },
    status: 'QUEUED',
    currentProjectId: null,
  });

  const createdProjectIds: Types.ObjectId[] = [];
  for (let i = 0; i < input.items.length; i += 1) {
    const item = input.items[i]!;
    const scheduledAt = new Date(startDate.getTime() + i * intervalMs);

    const projectDoc = await ProjectModel.create({
      userId: userObjectId,
      title: item.title,
      rawScript: item.rawScript,
      stylePreset: resolvedStyle,
      aspectRatio: input.aspectRatio,
      voiceId: resolvedVoiceId,
      voiceSpeed: '+5%',
      bgmUrl: null,
      bgmVolume: 0.2,
      status: 'DRAFT',
      brandKitId: brandKit ? brandKit._id : null,
      characterIds: [],
      batchId: batchDoc._id,
      autoPilot: {
        enabled: true,
        stopBeforePublish: input.scheduleConfig.stopBeforePublish ?? true,
        macroId: input.macroId ?? 'VIRAL_SHORTS',
        targetPlatforms: input.scheduleConfig.targetPlatforms ?? [],
        scheduledAt,
        state: 'IDLE',
        currentStage: 'QUEUED_IN_BATCH',
        failedStage: null,
        failedSceneId: null,
        errorMessage: null,
      },
    });
    createdProjectIds.push(projectDoc._id as Types.ObjectId);
  }

  batchDoc.projectIds = createdProjectIds;
  await batchDoc.save();

  await getBatchCoordinatorQueue().add('batch-process-next', {
    batchId: batchDoc._id.toString(),
    action: 'PROCESS_NEXT',
  });

  const summaries = await hydrateBatchProjects(batchDoc);
  return toBatchDTO(batchDoc, summaries);
}

export async function listBatches(userId?: string): Promise<BatchDTO[]> {
  const filter = userId ? { userId: new Types.ObjectId(userId) } : {};
  const docs = await BatchModel.find(filter).sort({ createdAt: -1 }).limit(25);
  return Promise.all(
    docs.map(async (doc) => {
      const summaries = await hydrateBatchProjects(doc);
      return toBatchDTO(doc, summaries);
    }),
  );
}

export async function getBatchById(
  batchId: string,
  userId?: string,
): Promise<BatchDTO> {
  const query = userId
    ? { _id: new Types.ObjectId(batchId), userId: new Types.ObjectId(userId) }
    : { _id: new Types.ObjectId(batchId) };
  const doc = await BatchModel.findOne(query);
  if (!doc) {
    throw new NotFoundError('Batch', batchId);
  }
  const summaries = await hydrateBatchProjects(doc);
  return toBatchDTO(doc, summaries);
}

export async function pauseBatch(batchId: string, userId?: string): Promise<BatchDTO> {
  const query = userId
    ? { _id: new Types.ObjectId(batchId), userId: new Types.ObjectId(userId) }
    : { _id: new Types.ObjectId(batchId) };
  const doc = await BatchModel.findOne(query);
  if (!doc) {
    throw new NotFoundError('Batch', batchId);
  }

  doc.status = 'PAUSED';
  await doc.save();

  if (doc.currentProjectId) {
    await pauseAutoPilot(doc.currentProjectId.toString()).catch(() => undefined);
  }

  const summaries = await hydrateBatchProjects(doc);
  return toBatchDTO(doc, summaries);
}

export async function resumeBatch(batchId: string, userId?: string): Promise<BatchDTO> {
  const query = userId
    ? { _id: new Types.ObjectId(batchId), userId: new Types.ObjectId(userId) }
    : { _id: new Types.ObjectId(batchId) };
  const doc = await BatchModel.findOne(query);
  if (!doc) {
    throw new NotFoundError('Batch', batchId);
  }

  doc.status = 'PROCESSING';
  await doc.save();

  await getBatchCoordinatorQueue().add('batch-resume-next', {
    batchId: doc._id.toString(),
    action: 'PROCESS_NEXT',
  });

  const summaries = await hydrateBatchProjects(doc);
  return toBatchDTO(doc, summaries);
}

export async function deleteBatch(
  batchId: string,
  userId?: string,
): Promise<{ id: string }> {
  const query = userId
    ? { _id: new Types.ObjectId(batchId), userId: new Types.ObjectId(userId) }
    : { _id: new Types.ObjectId(batchId) };
  const deleted = await BatchModel.findOneAndDelete(query);
  if (!deleted) {
    throw new NotFoundError('Batch', batchId);
  }
  await ProjectModel.updateMany(
    { batchId: deleted._id },
    { $set: { batchId: null } },
  );
  return { id: batchId };
}
