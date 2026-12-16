import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  NeonAuthGuard,
  NeonAuthIdentity,
} from '../../core/auth/neon-auth.guard';
import { CreateRegistrationDto } from './dto/create-registration.dto';
import { RegistrationsService } from './registrations.service';

@Controller('tournaments/:tournamentId/registrations')
export class RegistrationsController {
  constructor(private readonly registrations: RegistrationsService) {}

  @Post()
  create(
    @Param('tournamentId') tournamentId: string,
    @Body() body: CreateRegistrationDto,
  ) {
    return this.registrations.create(tournamentId, body);
  }

  @UseGuards(NeonAuthGuard)
  @Get('me')
  findForCurrentUser(
    @Param('tournamentId') tournamentId: string,
    @Req() request: { authUser: NeonAuthIdentity },
  ) {
    return this.registrations.findForAuthenticatedUser(
      tournamentId,
      request.authUser,
    );
  }

  @UseGuards(NeonAuthGuard)
  @Post('me')
  createForCurrentUser(
    @Param('tournamentId') tournamentId: string,
    @Body() body: CreateRegistrationDto,
    @Req() request: { authUser: NeonAuthIdentity },
  ) {
    return this.registrations.createForAuthenticatedUser(
      tournamentId,
      body,
      request.authUser,
    );
  }
}
