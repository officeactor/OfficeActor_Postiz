import { AgentToolInterface } from '@gitroom/nestjs-libraries/chat/agent.tool.interface';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { Injectable } from '@nestjs/common';
import { OfficeActorPostsService } from '@gitroom/nestjs-libraries/database/prisma/officeactor/officeactor.posts.service';
import { checkAuth } from '@gitroom/nestjs-libraries/chat/auth.context';

@Injectable()
export class OfficeActorPostDetailsTool implements AgentToolInterface {
  constructor(private _officeActorPostsService: OfficeActorPostsService) {}
  name = 'officeActorPostDetailsTool';
  // for OfficeActor's connector, the in-app agent keeps its own tools
  mcpOnly = true;
  available() {
    return !!process.env.OFFICEACTOR_BRIDGE_SECRET;
  }

  run() {
    return createTool({
      id: 'officeActorPostDetailsTool',
      mcp: {
        annotations: {
          title: 'Get Post Details',
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      description: `
Get one post with everything it consists of: its full content, its comments, the media of each part with their ids in the media library, the provider settings, the publish date, the state, the error of an errored post and the link of a published one.
Find the post first (list your posts) and pass its "id" here.
If the post cannot be read, the result contains output.errors explaining why.
`,
      inputSchema: z.object({
        id: z.string().describe('The "id" of the post'),
      }),
      outputSchema: z.object({
        output: z
          .object({
            id: z.string(),
            publishDate: z.string().describe('UTC time'),
            state: z.string().describe('QUEUE, DRAFT, PUBLISHED or ERROR'),
            error: z.string().nullable(),
            note: z.string().nullable(),
            releaseURL: z
              .string()
              .nullable()
              .describe('Link of the published post on the platform'),
            previewUrl: z.string(),
            intervalInDays: z.number().nullable(),
            settings: z.any(),
            integrationId: z.string(),
            integrationName: z.string(),
            platform: z.string(),
            postsAndComments: z
              .array(
                z.object({
                  id: z.string(),
                  content: z.string(),
                  attachments: z.array(
                    z.object({
                      mediaId: z
                        .string()
                        .nullable()
                        .describe('Id in the media library, null when it is no longer there'),
                      name: z.string().nullable(),
                      path: z.string(),
                      alt: z.string().nullable(),
                      thumbnail: z.string().nullable(),
                      thumbnailTimestamp: z.number().nullable(),
                    })
                  ),
                })
              )
              .describe('First item is the post, every other item is a comment'),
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
            output: await this._officeActorPostsService.getPost(
              organizationId,
              inputData.id
            ),
          };
        } catch (err: any) {
          return {
            output: { errors: err?.message || 'Failed to read the post' },
          };
        }
      },
    });
  }
}
