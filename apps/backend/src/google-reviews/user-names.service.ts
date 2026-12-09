import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { GoogleUserRef } from './google-reviews.types';

/** Resolves user ids stored on review rows to display names. */
@Injectable()
export class UserNamesService {
  constructor(private readonly prismaService: PrismaService) {}

  async lookup(
    ids: (number | null | undefined)[],
  ): Promise<Map<number, GoogleUserRef>> {
    const unique = [
      ...new Set(ids.filter((id): id is number => typeof id === 'number')),
    ];
    if (unique.length === 0) return new Map();
    const users = await this.prismaService.user.findMany({
      where: { id: { in: unique } },
      select: { id: true, name: true },
    });
    return new Map(users.map((u) => [u.id, { id: u.id, name: u.name }]));
  }
}
