import { Job as BullJob, Worker } from 'bullmq';
import { ProjectStatus, QUEUE_NAMES } from '@studio/shared-types';
import { Types } from 'mongoose';
import { env } from '../../config/env';
import { createRedisClient } from '../../config/redis';
import {
  emitJobFailed,
  emitJobProgress,
  emitProjectUpdated,
  emitSceneUpdated,
} from '../../shared/realtime/emitter';
import { sanitizeJobErrorMessage } from '../../shared/utils/errorSanitizer';
import { JobModel } from '../jobs/job.model';
import { ProjectModel } from '../projects/project.model';
import { SceneModel } from '../scenes/scene.model';
import { CharacterModel } from '../vault/character.model';
import { analyzeScriptWithLLM } from './llm.service';
import { enqueueOrchestratorEvent } from './orchestrator.service';
import { ScriptParseJobData } from './queues';

async function reportScriptProgress(params: {
  bullJob: BullJob<ScriptParseJobData>;
  jobId: string;
  projectId: string;
  progress: number;
  status: 'ACTIVE' | 'COMPLETED';
  message: string;
}): Promise<void> {
  const { bullJob, jobId, projectId, progress, status, message } = params;
  const queueJobId = bullJob.id ?? null;

  await Promise.all([
    bullJob.updateProgress(progress),
    JobModel.findByIdAndUpdate(jobId, {
      status,
      progress,
      queueJobId,
    }),
  ]);

  emitJobProgress({
    jobId,
    queueJobId,
    projectId,
    sceneId: null,
    jobType: 'SCRIPT_PARSE',
    status,
    progress,
    message,
    timestamp: new Date().toISOString(),
  });
}

export function createScriptWorker(): Worker<ScriptParseJobData> {
  return new Worker<ScriptParseJobData>(
    QUEUE_NAMES.SCRIPT,
    async (bullJob) => {
      const { jobId, projectId, previousStatus } = bullJob.data;
      const queueJobId = bullJob.id ?? null;
      let fallbackStatus: ProjectStatus = previousStatus ?? 'DRAFT';

      await JobModel.findByIdAndUpdate(jobId, {
        status: 'ACTIVE',
        queueJobId,
        $inc: { attempts: 1 },
        errorLog: null,
      });

      try {
        // 1. Fetch Project and set status ANALYZING -> emit 10%
        const project = await ProjectModel.findById(projectId);
        if (!project) {
          throw new Error(`Project '${projectId}' not found`);
        }

        if (project.status !== 'ANALYZING') {
          fallbackStatus = project.status;
        }

        project.status = 'ANALYZING';
        await project.save();

        emitProjectUpdated({
          projectId,
          status: 'ANALYZING',
          finalVideoUrl: project.finalVideoUrl,
        });

        await reportScriptProgress({
          bullJob,
          jobId,
          projectId,
          progress: 10,
          status: 'ACTIVE',
          message: 'Loaded project script and style preset',
        });

        const lockedCharDocs =
          Array.isArray(project.characterIds) && project.characterIds.length > 0
            ? await CharacterModel.find({ _id: { $in: project.characterIds } })
            : [];

        // 2. Analyze rawScript + stylePreset + Locked Vault Characters via LLM -> emit 50%
        const analysis = await analyzeScriptWithLLM({
          rawScript: project.rawScript,
          stylePreset: project.stylePreset,
          aspectRatio: project.aspectRatio,
          lockedCharacters: lockedCharDocs.map((c) => ({
            id: c._id.toString(),
            name: c.name,
            role: c.role,
            visualDescription: c.visualDescription,
          })),
        });

        await reportScriptProgress({
          bullJob,
          jobId,
          projectId,
          progress: 50,
          status: 'ACTIVE',
          message: `Generated ${analysis.scenes.length} storyboard scenes`,
        });

        // 3. Idempotent scene replacement + bulk insert -> emit 85%
        const projectObjectId = new Types.ObjectId(projectId);
        await SceneModel.deleteMany({ projectId: projectObjectId });

        const matchedCharacterIds = (visualPrompt: string): string[] => {
          const lowerPrompt = visualPrompt.toLowerCase();
          return analysis.characters
            .filter(
              (char) =>
                lowerPrompt.includes(char.name.toLowerCase()) ||
                lowerPrompt.includes(char.id.toLowerCase()),
            )
            .map((char) => char.id);
        };

        const insertedScenes = await SceneModel.insertMany(
          analysis.scenes.map((scene) => ({
            projectId: project._id,
            orderIndex: scene.orderIndex,
            narrationText: scene.narrationText,
            visualPrompt: scene.visualPrompt,
            cameraMotion: scene.cameraMotion,
            mood: scene.mood,
            estimatedDurationSec: scene.estimatedDurationSec,
            characterSheetIds: matchedCharacterIds(scene.visualPrompt),
            status: 'PENDING',
          })),
        );

        for (const scene of insertedScenes) {
          emitSceneUpdated({
            projectId,
            sceneId: scene._id.toString(),
            status: scene.status,
          });
        }

        await reportScriptProgress({
          bullJob,
          jobId,
          projectId,
          progress: 85,
          status: 'ACTIVE',
          message: 'Saved storyboard scenes to MongoDB',
        });

        // 4. Update Project to REVIEW and save suggestedMetadata + characters
        project.status = 'REVIEW';
        project.characters = analysis.characters;
        project.suggestedMetadata = analysis.suggestedMetadata;
        await project.save();

        emitProjectUpdated({
          projectId,
          status: 'REVIEW',
          finalVideoUrl: project.finalVideoUrl,
        });

        // 5. Mark Job COMPLETED and emit 100%
        await reportScriptProgress({
          bullJob,
          jobId,
          projectId,
          progress: 100,
          status: 'COMPLETED',
          message: 'Script analysis completed; ready for scene review',
        });

        await enqueueOrchestratorEvent({
          projectId,
          event: 'SCRIPT_COMPLETED',
          stage: 'SCRIPT_ANALYSIS',
        });
      } catch (error) {
        console.error(`[ScriptWorker] Job ${jobId} failed:`, error);
        const errorLog = sanitizeJobErrorMessage(
          error,
          'Script analysis failed. Please retry.',
        );
        const timestamp = new Date().toISOString();

        await JobModel.findByIdAndUpdate(jobId, {
          status: 'FAILED',
          errorLog,
        });

        const reverted = await ProjectModel.findByIdAndUpdate(
          projectId,
          { $set: { status: fallbackStatus } },
          { new: true },
        );

        if (reverted) {
          emitProjectUpdated({
            projectId,
            status: reverted.status,
            finalVideoUrl: reverted.finalVideoUrl,
          });
        }

        emitJobFailed({
          jobId,
          queueJobId,
          projectId,
          sceneId: null,
          jobType: 'SCRIPT_PARSE',
          errorLog,
          timestamp,
        });

        emitJobProgress({
          jobId,
          queueJobId,
          projectId,
          sceneId: null,
          jobType: 'SCRIPT_PARSE',
          status: 'FAILED',
          progress: 0,
          message: 'Script analysis failed',
          errorLog,
          timestamp,
        });

        throw error;
      }
    },
    {
      connection: createRedisClient('worker:script'),
      concurrency: env.WORKER_CONCURRENCY_SCRIPT,
    },
  );
}
