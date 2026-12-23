import {
  type RenameScenario,
  renameScenarioSchema,
  type SaveScenario,
  type Scenario,
  saveScenarioSchema,
} from '@credy/schemas';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth.js';
import { CurrentUser } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
// ScenariosService must be a real import, not `import type`: NestJS injects it.
import { ScenariosService } from './scenarios.service.js';

const saveBody = new ZodValidationPipe(saveScenarioSchema);
const renameBody = new ZodValidationPipe(renameScenarioSchema);

/** The signed-in user's saved scenarios. Nobody sees anyone else's. */
@Controller('scenarios')
export class ScenariosController {
  constructor(private readonly scenarios: ScenariosService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<Scenario[]> {
    return this.scenarios.list(user.id);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string
  ): Promise<Scenario> {
    return this.scenarios.get(user.id, id);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body(saveBody) body: SaveScenario
  ): Promise<Scenario> {
    return this.scenarios.create(user.id, body);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(saveBody) body: SaveScenario
  ): Promise<Scenario> {
    return this.scenarios.update(user.id, id, body);
  }

  /** Renames a scenario without touching its inputs or stored result. */
  @Patch(':id')
  rename(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body(renameBody) body: RenameScenario
  ): Promise<Scenario> {
    return this.scenarios.rename(user.id, id, body.name);
  }

  /** Works the saved result out again with the current lender rules. */
  @Post(':id/recalculate')
  @HttpCode(200)
  recalculate(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string
  ): Promise<Scenario> {
    return this.scenarios.recalculate(user.id, id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    return this.scenarios.remove(user.id, id);
  }
}
