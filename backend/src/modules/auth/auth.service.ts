import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../database/prisma.service';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { Role } from '@prisma/client';
import { randomUUID } from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async signup(dto: SignupDto) {
    if (!dto.email && !dto.phone) {
      throw new BadRequestException('Either email or phone is required');
    }

    if (dto.email) {
      const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
      if (existing) throw new ConflictException('Email already registered');
    }
    if (dto.phone) {
      const existing = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
      if (existing) throw new ConflictException('Phone already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        phone: dto.phone,
        passwordHash,
        role: Role.CITIZEN,
        isAnonymous: false,
      },
    });

    return this.generateTokens(user.id, user.role, false);
  }

  async login(dto: LoginDto) {
    if (!dto.email && !dto.phone) {
      throw new BadRequestException('Either email or phone is required');
    }

    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          dto.email ? { email: dto.email } : undefined,
          dto.phone ? { phone: dto.phone } : undefined,
        ].filter(Boolean) as any,
      },
    });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Account lockout check
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const minutesLeft = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      throw new UnauthorizedException(`Account locked. Try again in ${minutesLeft} minutes`);
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);

    if (!isPasswordValid) {
      const failedAttempts = user.failedAttempts + 1;
      const updateData: any = { failedAttempts };

      if (failedAttempts >= 5) {
        updateData.lockedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
      }

      await this.prisma.user.update({
        where: { id: user.id },
        data: updateData,
      });

      throw new UnauthorizedException('Invalid credentials');
    }

    // Reset failed attempts
    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedAttempts: 0, lockedUntil: null },
    });

    return this.generateTokens(user.id, user.role, user.isAnonymous);
  }

  async createAnonymousSession() {
    const anonymousId = randomUUID();
    return this.generateTokens(anonymousId, Role.CITIZEN, true);
  }

  async refreshTokens(refreshToken: string) {
    try {
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.getOrThrow<string>('jwt.refreshSecret'),
      });

      if (payload.isAnonymous) {
        return this.generateTokens(payload.sub, payload.role, true);
      }

      if (!payload.familyId) {
        throw new UnauthorizedException('Refresh token family is missing');
      }

      // Include revoked records so a previously rotated token can be identified
      // and its complete family revoked if it is presented again.
      const familyTokens = await this.prisma.refreshToken.findMany({
        where: {
          userId: payload.sub,
          familyId: payload.familyId,
        },
      });

      let matchedToken: (typeof familyTokens)[number] | null = null;
      for (const token of familyTokens) {
        if (await bcrypt.compare(refreshToken, token.tokenHash)) {
          matchedToken = token;
          break;
        }
      }

      if (!matchedToken || matchedToken.expiresAt <= new Date()) {
        throw new UnauthorizedException('Invalid or expired refresh token');
      }

      if (matchedToken.isRevoked) {
        await this.prisma.refreshToken.updateMany({
          where: { userId: payload.sub, familyId: payload.familyId },
          data: { isRevoked: true },
        });
        throw new UnauthorizedException('Refresh token reuse detected');
      }

      // Conditional update makes rotation single-use under concurrent requests.
      const rotation = await this.prisma.refreshToken.updateMany({
        where: {
          id: matchedToken.id,
          isRevoked: false,
          expiresAt: { gt: new Date() },
        },
        data: { isRevoked: true },
      });

      if (rotation.count !== 1) {
        await this.prisma.refreshToken.updateMany({
          where: { userId: payload.sub, familyId: payload.familyId },
          data: { isRevoked: true },
        });
        throw new UnauthorizedException('Refresh token reuse detected');
      }

      return this.generateTokens(payload.sub, payload.role, false, payload.familyId);
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }
}