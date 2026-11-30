import { Types } from 'mongoose';
import { NotFoundError } from '../../shared/middleware/error-handler';
import { IProject, ProjectModel } from '../projects/project.model';

export function buildProjectOwnershipQuery(
  projectId: string | Types.ObjectId,
  userId?: string,
): Record<string, unknown> {
  const query: Record<string, unknown> = {
    _id: typeof projectId === 'string' ? new Types.ObjectId(projectId) : projectId,
  };
  if (userId) {
    query.userId = new Types.ObjectId(userId);
  }
  return query;
}

export async function findOwnedProject(
  projectId: string | Types.ObjectId,
  userId?: string,
): Promise<IProject> {
  const project = await ProjectModel.findOne(buildProjectOwnershipQuery(projectId, userId));
  if (!project) {
    throw new NotFoundError(
      'Project',
      typeof projectId === 'string' ? projectId : projectId.toString(),
    );
  }
  return project;
}

export async function assertProjectOwnership(
  projectId: string | Types.ObjectId,
  userId?: string,
): Promise<void> {
  if (!userId) return;
  const exists = await ProjectModel.exists(buildProjectOwnershipQuery(projectId, userId));
  if (!exists) {
    throw new NotFoundError(
      'Project',
      typeof projectId === 'string' ? projectId : projectId.toString(),
    );
  }
}
