import { PrismaRepository } from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { Injectable } from '@nestjs/common';

@Injectable()
export class OfficeActorMediaRepository {
  constructor(
    private _media: PrismaRepository<'media'>,
    private _post: PrismaRepository<'post'>
  ) {}

  getMedia(orgId: string, id: string) {
    return this._media.model.media.findFirst({
      where: { id, organizationId: orgId, deletedAt: null },
      select: { id: true, path: true, originalName: true },
    });
  }

  // Posts, comments and repetitions that will still go out, or may, and whose
  // stored JSON or text holds one of the texts. A LIKE treats _ and % as
  // wildcards, so the caller compares again.
  getWaitingPostsWith(orgId: string, texts: string[]) {
    return this._post.model.post.findMany({
      where: {
        organizationId: orgId,
        deletedAt: null,
        AND: [
          {
            OR: [
              { state: { in: ['QUEUE', 'DRAFT'] } },
              { intervalInDays: { not: null } },
            ],
          },
          {
            OR: texts.flatMap((text) => [
              { image: { contains: text } },
              { settings: { contains: text } },
              { content: { contains: text } },
            ]),
          },
        ],
      },
      select: {
        group: true,
        integrationId: true,
        image: true,
        settings: true,
        content: true,
      },
    });
  }

  getMainPosts(orgId: string, groups: string[]) {
    return this._post.model.post.findMany({
      where: {
        organizationId: orgId,
        deletedAt: null,
        parentPostId: null,
        group: { in: groups },
      },
      orderBy: { publishDate: 'asc' },
      select: {
        id: true,
        group: true,
        integrationId: true,
        publishDate: true,
        state: true,
        intervalInDays: true,
        integration: { select: { name: true, providerIdentifier: true } },
      },
    });
  }

  async renameMedia(orgId: string, id: string, originalName: string) {
    const { count } = await this._media.model.media.updateMany({
      where: { id, organizationId: orgId, deletedAt: null },
      data: { originalName },
    });
    return count > 0;
  }

  // As MediaRepository.deleteMedia, once: the row stays with deletedAt and the
  // stored file stays too, so posts that are out keep it.
  async deleteMedia(orgId: string, id: string) {
    const { count } = await this._media.model.media.updateMany({
      where: { id, organizationId: orgId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return count > 0;
  }
}
