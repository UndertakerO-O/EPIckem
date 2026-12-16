import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { NeonAuthGuard } from '../../core/auth/neon-auth.guard';
import { PlayersService } from './players.service';

@Controller('players')
export class PlayersController {
  constructor(private readonly players: PlayersService) {}

  @Get()
  search(@Query('search') search?: string) {
    return this.players.search(search);
  }

  @UseGuards(NeonAuthGuard)
  @Post()
  create(@Body() body: { nickname?: unknown }) {
    return this.players.create(body?.nickname);
  }
}
