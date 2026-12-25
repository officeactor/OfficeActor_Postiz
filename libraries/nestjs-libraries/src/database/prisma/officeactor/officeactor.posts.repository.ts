import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { Injectable } from '@nestjs/common';

@Injectable()
export class OfficeActorPostsRepository {
  constructor(private _media: PrismaRepository<'media'>) {}

  // The media of a post carry ids of their own when an agent created it; the
  // path is what connects them to the library.
  getMediaByPaths(orgId: string, paths: string[]) {
    return this._media.model.media.findMany({
      where: {
        organizationId: orgId,
        deletedAt: null,
        path: {
          in: paths,
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
      select: {
        id: true,
        path: true,
        originalName: true,
      },
    });
  }
}
