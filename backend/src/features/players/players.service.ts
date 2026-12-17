import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';

@Injectable()
export class PlayersService {
  constructor(private readonly prisma: PrismaService) {}

  search(search: string | undefined) {
    const query = search?.trim();
    if (!query || query.length < 2) return [];

    return this.prisma.playerProfile.findMany({
      where: { nickname: { contains: query, mode: 'insensitive' } },
      orderBy: { nickname: 'asc' },
      take: 10,
      select: { id: true, nickname: true },
    });
  }

  async create(nickname: unknown) {
    if (typeof nickname !== 'string' || !nickname.trim()) {
      throw new BadRequestException('nickname is required');
    }
    const value = nickname.trim();
    if (value.length > 40) {
      throw new BadRequestException('nickname must be 40 characters or fewer');
    }

    try {
      return await this.prisma.playerProfile.create({
        data: {
          nickname: value,
          nicknameKey: value.normalize('NFKC').toLocaleLowerCase('en-US'),
        },
        select: { id: true, nickname: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('This nickname is already in use');
      }
      throw error;
    }
  }
}
