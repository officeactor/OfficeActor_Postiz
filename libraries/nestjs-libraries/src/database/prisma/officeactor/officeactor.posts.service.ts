import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Integration } from '@prisma/client';
import { TemporalService } from 'nestjs-temporal-core';
import { PostsService } from '@gitroom/nestjs-libraries/database/prisma/posts/posts.service';
import { OfficeActorPostsRepository } from '@gitroom/nestjs-libraries/database/prisma/officeactor/officeactor.posts.repository';
import { MediaDto } from '@gitroom/nestjs-libraries/dtos/media/media.dto';
import { makeId } from '@gitroom/nestjs-libraries/services/make.is';
import { timer } from '@gitroom/helpers/utils/timer';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);

// A post this close to its publish time is left alone: its workflow may wake
// up while the change is being saved.
const LOCK_SECONDS = 60;

export interface OfficeActorPostChanges {
  // HTML, like the content of a new post
  content?: string;
  // The full new list. An id keeps that comment with its media and delay, and
  // its text too when there is no content; without an id it is a new one.
  comments?: { id?: string; content?: string }[];
  // The full new list of the main post's media
  attachments?: MediaDto[];
  // Merged into the existing settings
  settings?: Record<string, any>;
  publishDate?: string;
  type?: 'draft' | 'schedule';
}

const parseJson = <T>(value: string | null | undefined, fallback: T): T => {
  try {
    return JSON.parse(value || '') || fallback;
  } catch (err) {
    return fallback;
  }
};

// Reads and changes one post for OfficeActor's connector. PostsService saves,
// validates and starts the workflow as it does for the dashboard; this service
// only decides what is written, and makes sure that a post whose time or state
// changes can never go out at its old time or twice.
@Injectable()
export class OfficeActorPostsService {
  constructor(
    private _officeActorPostsRepository: OfficeActorPostsRepository,
    private _postsService: PostsService,
    private _temporalService: TemporalService
  ) {}

  // The post followed by its comments. The root's integration holds decrypted
  // tokens and never leaves this service.
  private async getThread(orgId: string, postId: string) {
    const ordered = await this._postsService.getPostsRecursively(
      postId,
      true,
      orgId,
      true
    );

    const [root] = ordered;
    if (!root) {
      throw new NotFoundException('Post not found');
    }

    if (root.parentPostId) {
      throw new BadRequestException(
        'This id belongs to a comment, pass the id of the main post'
      );
    }

    return { ordered, root, integration: root.integration as Integration };
  }

  async getPost(orgId: string, postId: string) {
    const { ordered, root, integration } = await this.getThread(orgId, postId);

    const images = ordered.map((p) => parseJson<any[]>(p.image, []));
    const paths = [
      ...new Set(images.flatMap((list) => list.map((m) => m?.path))),
    ].filter(Boolean);
    const library = paths.length
      ? await this._officeActorPostsRepository.getMediaByPaths(orgId, paths)
      : [];

    // The list has the error curated for users, the row only the raw failure.
    const day = dayjs.utc(root.publishDate);
    const listed = (
      await this._postsService.getPosts(orgId, {
        startDate: day.subtract(1, 'second').toISOString(),
        endDate: day.add(1, 'second').toISOString(),
      } as any)
    ).find((p: any) => p.id === root.id);

    return {
      id: root.id,
      publishDate: day.format('YYYY-MM-DDTHH:mm:ss'),
      state: root.state as string,
      error: (listed?.error ?? null) as string | null,
      note: (listed?.note ?? null) as string | null,
      releaseURL: root.releaseURL || null,
      previewUrl: `${process.env.FRONTEND_URL}/p/${root.id}?share=true`,
      intervalInDays: root.intervalInDays || null,
      settings: parseJson<Record<string, any>>(root.settings, {}),
      integrationId: integration.id,
      integrationName: integration.name,
      platform: integration.providerIdentifier,
      postsAndComments: ordered.map((p, index) => ({
        id: p.id,
        content: p.content || '',
        attachments: images[index]
          .filter((m) => m?.path)
          .map((m) => {
            const media = library.find((l) => l.path === m.path);
            return {
              mediaId: media?.id || null,
              name: media?.originalName || null,
              path: m.path as string,
              alt: (m.alt || null) as string | null,
              thumbnail: (m.thumbnail || null) as string | null,
              thumbnailTimestamp: (m.thumbnailTimestamp ?? null) as
                | number
                | null,
            };
          }),
      })),
    };
  }

  async updatePost(
    orgId: string,
    postId: string,
    changes: OfficeActorPostChanges
  ) {
    const { ordered, root, integration } = await this.getThread(orgId, postId);

    if (root.state !== 'QUEUE' && root.state !== 'DRAFT') {
      throw new BadRequestException(
        'Only scheduled posts that were not published yet (or drafts) can be updated'
      );
    }
    this.checkNotDue(root);

    const type =
      changes.type || (root.state === 'DRAFT' ? 'draft' : 'schedule');
    const state = type === 'draft' ? 'DRAFT' : 'QUEUE';
    const date = dayjs.utc(changes.publishDate || root.publishDate);
    if (!date.isValid()) {
      throw new BadRequestException('The publish date is not a valid date');
    }
    if (
      state === 'QUEUE' &&
      date.isBefore(dayjs.utc().add(LOCK_SECONDS, 'second'))
    ) {
      throw new BadRequestException(
        'A scheduled post needs a publish date in the future'
      );
    }

    const comments = ordered.slice(1);
    const commentIds = (changes.comments || []).flatMap((c) => c.id || []);
    if (new Set(commentIds).size !== commentIds.length) {
      throw new BadRequestException('A comment can be in the list only once');
    }
    const kept = (p: (typeof ordered)[number], content?: string) => ({
      id: p.id,
      content: content ?? p.content,
      delay: p.delay || 0,
      image: parseJson<any[]>(p.image, []),
    });
    const value = [
      {
        ...kept(root, changes.content),
        ...(changes.attachments ? { image: changes.attachments } : {}),
      },
      ...(changes.comments
        ? changes.comments.map((comment) => {
            const existing = comments.find((p) => p.id === comment.id);
            if (comment.id && !existing) {
              throw new BadRequestException(
                'A comment with this id does not belong to the post'
              );
            }
            return existing
              ? kept(existing, comment.content)
              : {
                  id: makeId(10),
                  content: comment.content || '',
                  delay: 0,
                  image: [],
                };
          })
        : comments.map((p) => kept(p))),
    ];
    const settings = {
      ...parseJson<Record<string, any>>(root.settings, {}),
      ...(changes.settings || {}),
      __type: integration.providerIdentifier,
    };

    await this.validate(orgId, integration, settings, value, state === 'QUEUE');

    // Only a change of time or state touches the workflow: a waiting one reads
    // the content again when it wakes up, but not the time or the state.
    const isMoved = !date.isSame(dayjs.utc(root.publishDate));
    const isRestarted =
      state !== root.state || (state === 'QUEUE' && isMoved);
    const save = async () => {
      const [output] = await this._postsService.createPost(
        orgId,
        {
          date: date.toISOString(),
          type: isRestarted ? type : 'update',
          shortLink: false,
          // left out, a repeating post would lose its interval
          inter: root.intervalInDays || undefined,
          tags: ((root as any).tags || []).map((t: any) => ({
            value: t.tag.name,
            label: t.tag.name,
          })),
          posts: [{ integration, group: root.group, settings, value }],
        } as any,
        'MCP',
        true
      );
      if (!output) {
        throw new BadRequestException('Failed to update the post');
      }
    };

    // The validation may have fetched media, so look at the clock again.
    this.checkNotDue(root);
    if (root.state === 'QUEUE' && isRestarted) {
      try {
        await this.stopPublishing(orgId, root.id);
        await save();
      } catch (err) {
        await this.resumePublishing(orgId, root.id, integration);
        throw err;
      }
    } else {
      await save();
    }

    return {
      postId: root.id,
      publishDate: date.format('YYYY-MM-DDTHH:mm:ss'),
      state,
      // false: saved, but no workflow waits for the publish date (Temporal is
      // down); the hourly missing-post search then publishes it late
      publishing:
        state === 'DRAFT'
          ? false
          : !isRestarted ||
            (await this.waitForPublishing(orgId, root.id, integration)),
    };
  }

  private checkNotDue(root: { state: string; publishDate: Date }) {
    if (
      root.state === 'QUEUE' &&
      dayjs
        .utc(root.publishDate)
        .isBefore(dayjs.utc().add(LOCK_SECONDS, 'second'))
    ) {
      throw new BadRequestException(
        'The publish time of this post already passed or is less than a minute away, it cannot be updated'
      );
    }
  }

  // Same rules and texts as PostsService.updateUnpublishedPost.
  private async validate(
    orgId: string,
    integration: Integration,
    settings: Record<string, any>,
    value: { content: string; image: any[] }[],
    isScheduled: boolean
  ) {
    const [validation] = await this._postsService.validatePosts(orgId, [
      {
        integration: { id: integration.id },
        settings: settings as any,
        value: value.map((p) => ({ content: p.content, image: p.image })),
      },
    ]);

    if (validation.emptyContent) {
      throw new BadRequestException(
        `${validation.name}: Your post should have at least one character or one image.`
      );
    }

    if (!isScheduled) {
      return;
    }

    if (!validation.valid) {
      throw new BadRequestException(
        `${validation.name}: ${
          validation.settingsError || 'Please fix your settings'
        }`
      );
    }

    if (validation.errors !== true) {
      throw new BadRequestException(`${validation.name}: ${validation.errors}`);
    }

    if (validation.tooLong) {
      throw new BadRequestException(
        `${validation.name}: The maximum characters is ${validation.maximumCharacters}`
      );
    }
  }

  private queueOf(integration: Integration) {
    return integration.providerIdentifier.split('-')[0].toLowerCase();
  }

  // The run PostsService.startWorkflow starts, asked directly: Temporal's
  // search, which startWorkflow uses, lags behind.
  private async isPublishing(postId: string) {
    const workflow = await this._temporalService.client.getWorkflowHandle(
      `post_${postId}`
    );
    try {
      return (await workflow.describe()).status.name === 'RUNNING';
    } catch (err: any) {
      if (err?.name === 'WorkflowNotFoundError') {
        return false;
      }
      throw err;
    }
  }

  // startWorkflow with DRAFT only ends the runs of a post, and keeps failures
  // to itself. A run that survived would publish at the old time, so nothing is
  // saved until it is certain that none is left.
  private async stopPublishing(orgId: string, postId: string) {
    try {
      await this._postsService.startWorkflow('main', postId, orgId, 'DRAFT');
      if (!(await this.isPublishing(postId))) {
        return;
      }
      await (
        await this._temporalService.client.getWorkflowHandle(`post_${postId}`)
      ).terminate();
      if (!(await this.isPublishing(postId))) {
        return;
      }
    } catch (err) {}

    throw new BadRequestException(
      'The planned publishing could not be stopped, nothing was changed'
    );
  }

  // After a failure the post is published as its row says now.
  private async resumePublishing(
    orgId: string,
    postId: string,
    integration: Integration
  ) {
    try {
      const { root } = await this.getThread(orgId, postId);
      await this._postsService.startWorkflow(
        this.queueOf(integration),
        postId,
        orgId,
        root.state
      );
    } catch (err) {}
  }

  // createPost starts the workflow without waiting for it.
  private async waitForPublishing(
    orgId: string,
    postId: string,
    integration: Integration
  ) {
    const isRunning = async () => {
      for (let i = 0; i < 6; i++) {
        if (await this.isPublishing(postId).catch(() => false)) {
          return true;
        }
        await timer(500);
      }
      return false;
    };

    if (await isRunning()) {
      return true;
    }
    await this._postsService.startWorkflow(
      this.queueOf(integration),
      postId,
      orgId,
      'QUEUE'
    );
    return isRunning();
  }
}
