import { AgentToolInterface } from '@gitroom/nestjs-libraries/chat/agent.tool.interface';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { Injectable } from '@nestjs/common';
import { OfficeActorPostsService } from '@gitroom/nestjs-libraries/database/prisma/officeactor/officeactor.posts.service';
import { checkAuth } from '@gitroom/nestjs-libraries/chat/auth.context';
import { makeId } from '@gitroom/nestjs-libraries/services/make.is';
import {
  attachment,
  toMedia,
} from '@gitroom/nestjs-libraries/chat/tools/integration.schedule.post';

@Injectable()
export class OfficeActorPostUpdateTool implements AgentToolInterface {
  constructor(private _officeActorPostsService: OfficeActorPostsService) {}
  name = 'officeActorPostUpdateTool';
  // for OfficeActor's connector, the in-app agent keeps its own tools
  mcpOnly = true;
  available() {
    return !!process.env.OFFICEACTOR_BRIDGE_SECRET;
  }

  run() {
    return createTool({
      id: 'officeActorPostUpdateTool',
      mcp: {
        annotations: {
          title: 'Update Post',
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      description: `
Change an existing post (scheduled or draft) that was NOT published yet: its content, comments, attachments, provider settings and publish date, schedule a draft, or turn a scheduled post back into a draft.
Find the post first (list your posts) and pass its "id" here. Everything you don't pass stays as it is.
A post created for several channels has a separate id on each channel - only the one you pass changes.
Everything is validated together before anything is saved. If validation fails, the result contains output.errors describing what to fix; the call can be retried with corrected parameters.
`,
      inputSchema: z.object({
        id: z.string().describe('The "id" of the post to change'),
        content: z
          .string()
          .optional()
          .describe(
            'The new content of the post, HTML in the same format as for a new post'
          ),
        comments: z
          .array(
            z.object({
              id: z
                .string()
                .optional()
                .describe(
                  'The id of an existing comment to keep, with its attachments; leave it out for a new comment'
                ),
              content: z
                .string()
                .optional()
                .describe(
                  'The content of the comment, HTML; without it an existing comment keeps its own'
                ),
            })
          )
          .optional()
          .describe(
            'The full new list of comments in their order, an existing comment you leave out is removed, an empty list removes all of them'
          ),
        attachments: z
          .array(attachment)
          .optional()
          .describe(
            'The full new list of media of the main post, an empty list removes all of it'
          ),
        settings: z
          .array(z.object({ key: z.string(), value: z.any() }))
          .optional()
          .describe(
            'Settings keys to change, merged into the existing settings. This relies on the integrationSchema tool [input:settings]'
          ),
        date: z.string().optional().describe('The new publish date in UTC time'),
        type: z
          .enum(['draft', 'schedule'])
          .optional()
          .describe(
            'schedule publishes a draft at its publish date, draft takes a scheduled post out of publishing'
          ),
      }),
      outputSchema: z.object({
        output: z
          .object({
            postId: z.string(),
            publishDate: z.string(),
            state: z.string(),
            publishing: z
              .boolean()
              .describe('Whether the post waits to be published at its date'),
          })
          .or(z.object({ errors: z.string() })),
      }),
      execute: async (inputData, context) => {
        checkAuth(inputData, context);
        const organizationId = JSON.parse(
          (context?.requestContext as any)?.get('organization') as string
        ).id;

        try {
          return {
            output: await this._officeActorPostsService.updatePost(
              organizationId,
              inputData.id,
              {
                content: inputData.content,
                comments: inputData.comments,
                attachments: inputData.attachments?.map((a: any) => ({
                  id: makeId(10),
                  ...toMedia(a),
                })),
                settings: inputData.settings?.reduce(
                  (
                    acc: Record<string, any>,
                    s: { key: string; value?: any }
                  ) => ({ ...acc, [s.key]: s.value }),
                  {} as Record<string, any>
                ),
                publishDate: inputData.date,
                type: inputData.type,
              }
            ),
          };
        } catch (err: any) {
          return {
            output: { errors: err?.message || 'Failed to update the post' },
          };
        }
      },
    });
  }
}
