import { Worker } from 'bullmq';
import { QUEUE_NAMES } from '@studio/shared-types';
import { env } from '../../config/env';
import { createRedisClient } from '../../config/redis';
import { emitJobFailed, emitJobProgress, emitPublishStatus } from '../../shared/realtime/emitter';
import { sanitizeJobErrorMessage } from '../../shared/utils/errorSanitizer';
import { JobModel } from '../jobs/job.model';
import { PublishVideoJobData } from '../jobs/job.queues';
import { ProjectModel } from '../projects/project.model';
import { PublishLogModel } from './publish-log.model';
import { publishToFacebook, publishToInstagram } from './services/meta.service';
import { PlatformUploadResult, uploadToYouTube } from './services/youtube.service';

export function createPublishWorker(): Worker<PublishVideoJobData> {
  return new Worker<PublishVideoJobData>(
    QUEUE_NAMES.PUBLISH,
    async (bullJob) => {
      const { publishLogId, projectId, jobId } = bullJob.data;
      const queueJobId = bullJob.id ?? null;

      if (jobId) {
        await JobModel.findByIdAndUpdate(jobId, {
          status: 'ACTIVE',
          queueJobId,
          $inc: { attempts: 1 },
          errorLog: null,
        });
      }

      const log = await PublishLogModel.findById(publishLogId);
      if (!log) {
        throw new Error(`PublishLog '${publishLogId}' not found`);
      }

      const project = await ProjectModel.findById(projectId);
      if (!project) {
        throw new Error(`Project '${projectId}' not found`);
      }
      if (!project.finalVideoUrl) {
        throw new Error(`Project '${projectId}' does not have a rendered finalVideoUrl`);
      }

      try {
        log.status = 'UPLOADING';
        log.errorMessage = null;
        await log.save();

        emitPublishStatus({
          projectId,
          logId: publishLogId,
          platform: log.platform,
          status: 'UPLOADING',
          timestamp: new Date().toISOString(),
        });

        if (jobId) {
          emitJobProgress({
            jobId,
            queueJobId,
            projectId,
            sceneId: null,
            jobType: 'PUBLISH',
            status: 'ACTIVE',
            progress: 25,
            message: `Uploading video to ${log.platform}`,
            timestamp: new Date().toISOString(),
          });
        }

        const ownerUserId = project.userId ? project.userId.toString() : undefined;
        let result: PlatformUploadResult;

        switch (log.platform) {
          case 'YOUTUBE':
            result = await uploadToYouTube({
              userId: ownerUserId,
              finalVideoUrl: project.finalVideoUrl,
              thumbnailUrl: project.thumbnailUrl,
              aspectRatio: project.aspectRatio,
              captionTitle: log.captionTitle,
              description: log.description,
              hashtags: log.hashtags,
              privacyStatus: log.privacyStatus,
              scheduledAt: log.scheduledAt,
            });
            break;
          case 'INSTAGRAM':
            result = await publishToInstagram({
              userId: ownerUserId,
              finalVideoUrl: project.finalVideoUrl,
              captionTitle: log.captionTitle,
              description: log.description,
              hashtags: log.hashtags,
            });
            break;
          case 'FACEBOOK':
            result = await publishToFacebook({
              userId: ownerUserId,
              finalVideoUrl: project.finalVideoUrl,
              captionTitle: log.captionTitle,
              description: log.description,
              hashtags: log.hashtags,
            });
            break;
        }

        log.status = 'PUBLISHED';
        log.platformVideoId = result.platformVideoId;
        log.videoUrl = result.videoUrl;
        log.errorMessage = null;
        await log.save();

        emitPublishStatus({
          projectId,
          logId: publishLogId,
          platform: log.platform,
          status: 'PUBLISHED',
          platformVideoId: result.platformVideoId,
          videoUrl: result.videoUrl,
          timestamp: new Date().toISOString(),
        });

        if (jobId) {
          await JobModel.findByIdAndUpdate(jobId, {
            status: 'COMPLETED',
            progress: 100,
          });

          emitJobProgress({
            jobId,
            queueJobId,
            projectId,
            sceneId: null,
            jobType: 'PUBLISH',
            status: 'COMPLETED',
            progress: 100,
            message: `Published to ${log.platform}`,
            timestamp: new Date().toISOString(),
          });
        }
      } catch (error) {
        console.error(`[PublishWorker] PublishLog ${publishLogId} failed:`, error);
        const errorMessage = sanitizeJobErrorMessage(
          error,
          'Publishing failed. Please verify your connected account and retry.',
        );
        const timestamp = new Date().toISOString();

        await PublishLogModel.findByIdAndUpdate(publishLogId, {
          status: 'FAILED',
          errorMessage,
        });

        emitPublishStatus({
          projectId,
          logId: publishLogId,
          platform: log.platform,
          status: 'FAILED',
          errorMessage,
          timestamp,
        });

        if (jobId) {
          await JobModel.findByIdAndUpdate(jobId, {
            status: 'FAILED',
            errorLog: errorMessage,
          });

          emitJobFailed({
            jobId,
            queueJobId,
            projectId,
            sceneId: null,
            jobType: 'PUBLISH',
            errorLog: errorMessage,
            timestamp,
          });
        }

        throw error;
      }
    },
    {
      connection: createRedisClient('worker:publish'),
      concurrency: env.WORKER_CONCURRENCY_PUBLISH,
    },
  );
}
