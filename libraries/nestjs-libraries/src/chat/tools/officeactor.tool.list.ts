import { Module } from '@nestjs/common';
import { OfficeActorMediaRepository } from '@gitroom/nestjs-libraries/database/prisma/officeactor/officeactor.media.repository';
import { OfficeActorMediaService } from '@gitroom/nestjs-libraries/database/prisma/officeactor/officeactor.media.service';
import { OfficeActorPostsRepository } from '@gitroom/nestjs-libraries/database/prisma/officeactor/officeactor.posts.repository';
import { OfficeActorPostsService } from '@gitroom/nestjs-libraries/database/prisma/officeactor/officeactor.posts.service';
import { OfficeActorChannelStatesTool } from '@gitroom/nestjs-libraries/chat/tools/officeactor.channel.states.tool';
import { OfficeActorMediaDeleteTool } from '@gitroom/nestjs-libraries/chat/tools/officeactor.media.delete.tool';
import { OfficeActorMediaRenameTool } from '@gitroom/nestjs-libraries/chat/tools/officeactor.media.rename.tool';
import { OfficeActorPostDetailsTool } from '@gitroom/nestjs-libraries/chat/tools/officeactor.post.details.tool';
import { OfficeActorPostUpdateTool } from '@gitroom/nestjs-libraries/chat/tools/officeactor.post.update.tool';

// OfficeActor's own tools, added to toolList. They are mcpOnly, so Postiz's
// in-app agent does not get them, and need the bridge secret, so a Postiz
// without OfficeActor does not list them.
export const officeActorTools = [
  OfficeActorChannelStatesTool,
  OfficeActorMediaDeleteTool,
  OfficeActorMediaRenameTool,
  OfficeActorPostDetailsTool,
  OfficeActorPostUpdateTool,
];

// What the tools need, imported by ChatModule.
@Module({
  providers: [
    OfficeActorMediaRepository,
    OfficeActorMediaService,
    OfficeActorPostsRepository,
    OfficeActorPostsService,
  ],
  exports: [
    OfficeActorMediaRepository,
    OfficeActorMediaService,
    OfficeActorPostsRepository,
    OfficeActorPostsService,
  ],
})
export class OfficeActorToolsModule {}
