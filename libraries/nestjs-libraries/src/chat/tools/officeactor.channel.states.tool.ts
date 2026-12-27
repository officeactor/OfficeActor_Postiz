import { AgentToolInterface } from '@gitroom/nestjs-libraries/chat/agent.tool.interface';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { Injectable } from '@nestjs/common';
import { IntegrationManager } from '@gitroom/nestjs-libraries/integrations/integration.manager';
import { IntegrationService } from '@gitroom/nestjs-libraries/database/prisma/integrations/integration.service';
import { checkAuth } from '@gitroom/nestjs-libraries/chat/auth.context';

@Injectable()
export class OfficeActorChannelStatesTool implements AgentToolInterface {
  constructor(
    private _integrationService: IntegrationService,
    private _integrationManager: IntegrationManager
  ) {}
  name = 'officeActorChannelStatesTool';
  // for OfficeActor's connector, the in-app agent keeps its own tools
  mcpOnly = true;
  available() {
    return !!process.env.OFFICEACTOR_BRIDGE_SECRET;
  }

  run() {
    return createTool({
      id: 'officeActorChannelStatesTool',
      mcp: {
        annotations: {
          title: 'List Channel States',
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      description: `
List whether each connected channel can publish: refreshNeeded (the login expired, the channel has to be connected again), disabled, and pageMissing (connected, but no page or account was chosen yet).
The ids are those of integrationList.
`,
      inputSchema: z.object({}),
      outputSchema: z.object({
        output: z.array(
          z.object({
            id: z.string(),
            profile: z
              .string()
              .nullable()
              .describe('Account name on the platform'),
            refreshNeeded: z.boolean(),
            disabled: z.boolean(),
            pageMissing: z.boolean(),
          })
        ),
      }),
      execute: async (inputData, context) => {
        checkAuth(inputData, context);
        const organizationId = JSON.parse(
          (context?.requestContext as any)?.get('organization') as string
        ).id;

        return {
          output: (
            await this._integrationService.getIntegrationsList(organizationId)
          ).map((p) => ({
            id: p.id,
            profile: p.profile || null,
            refreshNeeded: p.refreshNeeded,
            disabled: p.disabled,
            pageMissing: this._integrationService.needsPageSelection(
              p,
              this._integrationManager.getSocialIntegration(
                p.providerIdentifier
              )
            ),
          })),
        };
      },
    });
  }
}
