import { AgentToolInterface } from '@gitroom/nestjs-libraries/chat/agent.tool.interface';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { Injectable } from '@nestjs/common';
import { OfficeActorMediaService } from '@gitroom/nestjs-libraries/database/prisma/officeactor/officeactor.media.service';
import { checkAuth } from '@gitroom/nestjs-libraries/chat/auth.context';

@Injectable()
export class OfficeActorMediaRenameTool implements AgentToolInterface {
  constructor(private _officeActorMediaService: OfficeActorMediaService) {}
  name = 'officeActorMediaRenameTool';
  // for OfficeActor's connector, the in-app agent keeps its own tools
  mcpOnly = true;
  available() {
    return !!process.env.OFFICEACTOR_BRIDGE_SECRET;
  }

  run() {
    return createTool({
      id: 'officeActorMediaRenameTool',
      mcp: {
        annotations: {
          title: 'Rename Media',
          readOnlyHint: false,
          destructiveHint: true,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      description: `
Set the name under which a file of the media library is listed and found (originalName of mediaListTool). The file, its path and posts that use it stay as they are.
`,
      inputSchema: z.object({
        id: z.string().describe('The id of the media, from mediaListTool'),
        name: z.string().min(1).max(200).describe('The new name'),
      }),
      outputSchema: z.object({
        output: z
          .object({
            id: z.string(),
            path: z.string(),
            name: z.string(),
            previousName: z.string().nullable(),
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
            output: await this._officeActorMediaService.renameMedia(
              organizationId,
              inputData.id,
              inputData.name
            ),
          };
        } catch (err: any) {
          return {
            output: { errors: err?.message || 'Failed to rename the media' },
          };
        }
      },
    });
  }
}
