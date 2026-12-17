import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  RegistrationStatus,
  RegistrationType,
  TournamentStatus,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';
import { NeonAuthIdentity } from '../../core/auth/neon-auth.guard';
import { CreateRegistrationDto } from './dto/create-registration.dto';

function getParticipantId(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestException(`${field} must be a non-empty string`);
  }
  return value.trim();
}

function getNickname(
  identity: NeonAuthIdentity,
  requestedNickname?: unknown,
): string {
  const nickname =
    (typeof requestedNickname === 'string' && requestedNickname.trim()) ||
    identity.name?.trim() ||
    identity.email?.split('@')[0]?.trim();
  if (!nickname) {
    throw new BadRequestException(
      'Set a public nickname on your account before registering',
    );
  }
  if (nickname.length > 40) {
    throw new BadRequestException('Your nickname must be 40 characters or fewer');
  }
  return nickname;
}

function nicknameKey(nickname: string): string {
  return nickname.normalize('NFKC').trim().toLocaleLowerCase('en-US');
}

@Injectable()
export class RegistrationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tournamentId: string, input: CreateRegistrationDto) {
    if (!input || typeof input !== 'object') {
      throw new BadRequestException('Request body must be an object');
    }
    const userId = getParticipantId(input.userId, 'userId');
    const teamId = getParticipantId(input.teamId, 'teamId');
    const playerProfileId = getParticipantId(
      input.playerProfileId,
      'playerProfileId',
    );
    if ([userId, teamId, playerProfileId].filter(Boolean).length !== 1) {
      throw new BadRequestException(
        'Provide exactly one of userId, teamId, or playerProfileId',
      );
    }
    if (
      input.seed !== undefined &&
      (!Number.isInteger(input.seed) || input.seed < 1)
    ) {
      throw new BadRequestException('seed must be a positive integer');
    }
    if (input.nickname !== undefined && typeof input.nickname !== 'string') {
      throw new BadRequestException('nickname must be a string');
    }

    try {
      return await this.prisma.$transaction(
        (tx) =>
          this.register(
            tx,
            tournamentId,
            { userId, teamId, playerProfileId },
            input.seed,
          ),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error: unknown) {
      this.handleRegistrationError(error);
    }
  }

  async createForAuthenticatedUser(
    tournamentId: string,
    input: CreateRegistrationDto,
    identity: NeonAuthIdentity,
  ) {
    if (!input || typeof input !== 'object') {
      throw new BadRequestException('Request body must be an object');
    }
    if (
      input.seed !== undefined &&
      (!Number.isInteger(input.seed) || input.seed < 1)
    ) {
      throw new BadRequestException('seed must be a positive integer');
    }
    if (input.nickname !== undefined && typeof input.nickname !== 'string') {
      throw new BadRequestException('nickname must be a string');
    }

    const nickname = getNickname(identity, input.nickname);
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          let playerProfile = await tx.playerProfile.findUnique({
            where: { neonAuthUserId: identity.subject },
          });
          if (!playerProfile) {
            const matchingNickname = await tx.playerProfile.findUnique({
              where: { nicknameKey: nicknameKey(nickname) },
            });
            if (matchingNickname?.neonAuthUserId) {
              throw new ConflictException('This nickname is already in use');
            }
            playerProfile = matchingNickname
              ? await tx.playerProfile.update({
                  where: { id: matchingNickname.id },
                  data: { neonAuthUserId: identity.subject },
                })
              : await tx.playerProfile.create({
                  data: {
                    neonAuthUserId: identity.subject,
                    nickname,
                    nicknameKey: nicknameKey(nickname),
                  },
                });
          }
          return this.register(
            tx,
            tournamentId,
            { playerProfileId: playerProfile.id },
            input.seed,
          );
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error: unknown) {
      this.handleRegistrationError(error);
    }
  }

  async findForAuthenticatedUser(
    tournamentId: string,
    identity: NeonAuthIdentity,
  ) {
    const playerProfile = await this.prisma.playerProfile.findUnique({
      where: { neonAuthUserId: identity.subject },
      select: { id: true },
    });
    if (!playerProfile) return null;

    return this.prisma.registration.findUnique({
      where: {
        tournamentId_playerProfileId: {
          tournamentId,
          playerProfileId: playerProfile.id,
        },
      },
      select: {
        id: true,
        status: true,
        createdAt: true,
        playerProfile: { select: { nickname: true } },
      },
    });
  }

  private async register(
    tx: Prisma.TransactionClient,
    tournamentId: string,
    participant: {
      userId?: string;
      teamId?: string;
      playerProfileId?: string;
    },
    seed: number | undefined,
  ) {
    const tournament = await tx.tournament.findUnique({
      where: { id: tournamentId },
      include: { _count: { select: { stages: true } } },
    });
    if (!tournament || tournament.sourceType !== 'INTERNAL') {
      throw new NotFoundException('Tournament not found');
    }

    this.assertRegistrationOpen(tournament);
    await this.assertCapacityAvailable(tx, tournamentId, tournament.capacity);
    await this.assertParticipantAllowed(tx, tournament, participant);

    return tx.registration.create({
      data: {
        tournamentId,
        userId: participant.userId ?? null,
        teamId: participant.teamId ?? null,
        playerProfileId: participant.playerProfileId ?? null,
        seed,
        status: RegistrationStatus.CONFIRMED,
      },
      include: {
        user: { select: { id: true, displayName: true } },
        team: { select: { id: true, name: true } },
        playerProfile: { select: { id: true, nickname: true } },
      },
    });
  }

  private assertRegistrationOpen(
    tournament: {
      status: TournamentStatus;
      startsAt: Date;
      _count: { stages: number };
    },
  ): void {
    const closedStatuses: TournamentStatus[] = [
      TournamentStatus.REGISTRATION_CLOSED,
      TournamentStatus.LIVE,
      TournamentStatus.COMPLETED,
      TournamentStatus.ARCHIVED,
    ];
    if (closedStatuses.includes(tournament.status) || tournament.startsAt <= new Date()) {
      throw new ConflictException('Registration is closed');
    }
    if (tournament._count.stages > 0) {
      throw new ConflictException('Registration is closed after stage generation');
    }
  }

  private async assertCapacityAvailable(
    tx: Prisma.TransactionClient,
    tournamentId: string,
    capacity: number | null,
  ): Promise<void> {
    if (capacity === null) return;

    const confirmedCount = await tx.registration.count({
      where: { tournamentId, status: RegistrationStatus.CONFIRMED },
    });
    if (confirmedCount >= capacity) {
      throw new ConflictException('Tournament capacity has been reached');
    }
  }

  private async assertParticipantAllowed(
    tx: Prisma.TransactionClient,
    tournament: {
      registrationType: RegistrationType;
      minTeamSize: number | null;
      maxTeamSize: number | null;
    },
    participant: {
      userId?: string;
      teamId?: string;
      playerProfileId?: string;
    },
  ): Promise<void> {
    const { userId, teamId, playerProfileId } = participant;
    if (
      (tournament.registrationType === RegistrationType.SOLO &&
        !userId &&
        !playerProfileId) ||
      (tournament.registrationType === RegistrationType.TEAM && !teamId)
    ) {
      throw new BadRequestException(
        `This tournament only accepts ${tournament.registrationType.toLowerCase()} registrations`,
      );
    }

    if (userId) {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new NotFoundException('User not found');
      return;
    }
    if (playerProfileId) {
      const profile = await tx.playerProfile.findUnique({
        where: { id: playerProfileId },
        select: { id: true },
      });
      if (!profile) throw new NotFoundException('Player profile not found');
      return;
    }
    if (!teamId) throw new BadRequestException('A participant ID is required');

    const team = await tx.team.findUnique({
      where: { id: teamId },
      include: { _count: { select: { members: true } } },
    });
    if (!team) throw new NotFoundException('Team not found');
    if (
      (tournament.minTeamSize !== null &&
        team._count.members < tournament.minTeamSize) ||
      (tournament.maxTeamSize !== null &&
        team._count.members > tournament.maxTeamSize)
    ) {
      throw new BadRequestException('Team size is outside tournament limits');
    }
  }

  private handleRegistrationError(error: unknown): never {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
      throw error;
    }
    if (error.code === 'P2002') {
      throw new ConflictException(
        'This nickname is already in use or the player is already registered',
      );
    }
    if (error.code === 'P2034') {
      throw new ConflictException('Registration could not be completed; retry');
    }
    throw error;
  }
}
