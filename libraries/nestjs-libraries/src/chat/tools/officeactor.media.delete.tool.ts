import { AgentToolInterface } from '@gitroom/nestjs-libraries/chat/agent.tool.interface';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { Injectable } from '@nestjs/common';
import { OfficeActorMediaService } from '@gitroom/nestjs-libraries/database/prisma/officeactor/officeactor.media.service';
import { checkAuth } from '@gitroom/nestjs-libraries/chat/auth.context';

@Injectable()
export class OfficeActorMediaDeleteTool implements AgentToolInterface {
  constructor(private _officeActorMediaService: OfficeActorMediaService) {}
  name = 'officeActorMediaDeleteTool';
  // for OfficeActor's connector, the in-app agent keeps its own tools
  mcpOnly = true;
  available() {
    return !!process.env.OFFICEACTOR_BRIDGE_SECRET;
  }

  run() {
    return createTool({
      id: 'officeActorMediaDeleteTool',
      mcp: {
        annotations: {
          title: 'Delete Media',
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      description: `
Remove a file from the media library. A file that a scheduled post, a draft or a repeating post still uses stays: deleted is false and usedBy lists the first of these posts.
Published posts are not affected.
`,
      inputSchema: z.object({
        id: z.string().describe('The id of the media, from mediaListTool'),
      }),
      outputSchema: z.object({
        output: z
          .object({
            id: z.string(),
            path: z.string(),
            name: z.string().nullable(),
            deleted: z.boolean(),
            usedByTotal: z.number(),
            usedBy: z.array(
              z.object({
                postId: z.string(),
                publishDate: z.string(),
                state: z.string(),
                repeats: z.boolean(),
                integrationName: z.string(),
                platform: z.string(),
              })
            ),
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
            output: await this._officeActorMediaService.deleteMedia(
              organizationId,
              inputData.id
            ),
          };
        } catch (err: any) {
          return {
            output: { errors: err?.message || 'Failed to delete the media' },
          };
        }
      },
    });
  }
}
