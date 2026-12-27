import { Injectable, NotFoundException } from '@nestjs/common';
import { OfficeActorMediaRepository } from '@gitroom/nestjs-libraries/database/prisma/officeactor/officeactor.media.repository';

// How many posts a refused deletion names.
const NAMED_POSTS = 10;

// Renames and deletes a file of the media library for OfficeActor's connector.
@Injectable()
export class OfficeActorMediaService {
  constructor(private _repository: OfficeActorMediaRepository) {}

  async renameMedia(orgId: string, id: string, name: string) {
    const media = await this.getMedia(orgId, id);
    if (!(await this._repository.renameMedia(orgId, id, name))) {
      throw new NotFoundException('Media not found');
    }
    return { id, path: media.path, name, previousName: media.originalName };
  }

  // A file a post still needs stays; the dashboard would delete it all the same.
  async deleteMedia(orgId: string, id: string) {
    const media = await this.getMedia(orgId, id);
    const about = { id, path: media.path, name: media.originalName };
    const usedBy = await this.findPosts(orgId, media);
    if (usedBy.length) {
      return {
        ...about,
        deleted: false,
        usedByTotal: usedBy.length,
        usedBy: usedBy.slice(0, NAMED_POSTS),
      };
    }
    if (!(await this._repository.deleteMedia(orgId, id))) {
      throw new NotFoundException('Media not found');
    }
    return { ...about, deleted: true, usedByTotal: 0, usedBy: [] };
  }

  private async getMedia(orgId: string, id: string) {
    const media = await this._repository.getMedia(orgId, id);
    if (!media) {
      throw new NotFoundException('Media not found');
    }
    return media;
  }

  // The main posts (scheduled, draft or repeating) that use the file in their
  // text, media, cover or settings, or in a comment. A post an agent created
  // has media ids of its own, so the path counts, also as JSON writes it.
  private async findPosts(orgId: string, media: { id: string; path: string }) {
    const texts = [
      ...new Set([media.id, media.path, JSON.stringify(media.path).slice(1, -1)]),
    ];
    const rows = (
      await this._repository.getWaitingPostsWith(orgId, texts)
    ).filter((row) =>
      [row.image, row.settings, row.content].some((value) =>
        texts.some((text) => value?.includes(text))
      )
    );
    if (!rows.length) {
      return [];
    }
    const mains = await this._repository.getMainPosts(orgId, [
      ...new Set(rows.map((row) => row.group)),
    ]);
    return mains
      .filter((main) =>
        rows.some(
          (row) =>
            row.group === main.group && row.integrationId === main.integrationId
        )
      )
      .map((main) => ({
        postId: main.id,
        publishDate: main.publishDate.toISOString(),
        state: main.state as string,
        repeats: !!main.intervalInDays,
        integrationName: main.integration.name,
        platform: main.integration.providerIdentifier,
      }));
  }
}
