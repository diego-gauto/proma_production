import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { AuthenticatedUser } from './types/authenticated-user.type';
import { JwtPayload } from './types/jwt-payload.type';

type LoginResult = {
  accessToken: string;
  user: AuthenticatedUser;
};

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  async login(email: string, password: string): Promise<LoginResult> {
    const user = await this.usersRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.permissions', 'permission')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .andWhere('user.isActive = :isActive', { isActive: true })
      .getOne();

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const authenticatedUser = this.toAuthenticatedUser(user);
    const payload: JwtPayload = {
      sub: authenticatedUser.id,
      email: authenticatedUser.email,
      role: authenticatedUser.role,
      stageId: null,
    };

    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: authenticatedUser,
    };
  }

  async findAuthenticatedUserById(
    id: string,
  ): Promise<AuthenticatedUser | null> {
    const user = await this.usersRepository.findOne({
      where: { id, isActive: true },
      relations: { permissions: true },
    });

    return user ? this.toAuthenticatedUser(user) : null;
  }

  private toAuthenticatedUser(user: User): AuthenticatedUser {
    const identity = user.fullName.toLocaleLowerCase('es-AR') + ' ' + user.email.toLocaleLowerCase('es-AR');
    const isDesign = identity.includes('diseño') || user.email.toLocaleLowerCase('es-AR') === 'produccion@promatexsrl.com';
    const isExpedition = identity.includes('expedición') || identity.includes('expedicion');
    const isProduction = identity.includes('producción') || identity.includes('produccion') || ['proveedores@promatesrl.com', 'proveedores@promatexsrl.com'].includes(user.email.toLocaleLowerCase('es-AR'));
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      isDesign,
      isProduction: isProduction && !isDesign,
      isExpedition,
      permissions: (user.permissions ?? []).map((permission) => ({
        sectorCode: permission.sectorCode,
        action: permission.action,
        isAllowed: permission.isAllowed,
      })),
    };
  }
}
