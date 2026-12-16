import { Module } from '@nestjs/common';
import { PlayersController } from './players.controller';
import { PlayersService } from './players.service';
import { NeonAuthGuard } from '../../core/auth/neon-auth.guard';

@Module({
  controllers: [PlayersController],
  providers: [PlayersService, NeonAuthGuard],
})
export class PlayersModule {}
