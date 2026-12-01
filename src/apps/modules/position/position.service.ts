import { CategoryMaster } from '@app/entity/entities/master/category-master.entity';
import { PositionMaster } from '@app/entity/entities/master/position-master.entity';
import { UserMaster } from '@app/entity/entities/master/user-master.entity';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { AuthUser } from '../../../interfaces/auth-user.interface';
import type { CreatePositionDto } from './dto/create-position.dto';
import type { SetPositionActiveDto } from './dto/set-position-active.dto';
import type { UpdatePositionDto } from './dto/update-position.dto';
import { auditUserId } from '../../../tools/audit-user-id.tool';

type PublicActor = {
  id: string;
  name: string;
};

@Injectable()
export class PositionService {
  constructor(
    @InjectRepository(PositionMaster)
    private readonly positionRepository: Repository<PositionMaster>,
    @InjectRepository(CategoryMaster)
    private readonly categoryRepository: Repository<CategoryMaster>,
    @InjectRepository(UserMaster)
    private readonly userRepository: Repository<UserMaster>,
  ) {}

  async list(options?: {
    page?: number;
    limit?: number;
    q?: string;
    active?: boolean;
  }) {
    const page = Math.max(1, options?.page ?? 1);
    const limit = Math.min(100, Math.max(1, options?.limit ?? 20));
    const q = options?.q?.trim();
    const active = options?.active ?? true;

    const qb = this.positionRepository
      .createQueryBuilder('position')
      .leftJoinAndSelect('position.category', 'category')
      .where('position.active = :active', { active })
      .orderBy('position.name', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    if (q) {
      qb.andWhere(
        `(position.name ILIKE :search ESCAPE '\\'
          OR position.code ILIKE :search ESCAPE '\\'
          OR COALESCE(position.description, '') ILIKE :search ESCAPE '\\'
          OR COALESCE(category.name, '') ILIKE :search ESCAPE '\\'
          OR COALESCE(category.code, '') ILIKE :search ESCAPE '\\')`,
        { search: this.toIlikeContainsPattern(q) },
      );
    }

    const [items, total] = await qb.getManyAndCount();
    const actors = await this.resolveActors(items);
    return {
      items: items.map((item) => this.toPublic(item, actors)),
      total,
      page,
      limit,
      active,
    };
  }

  async getById(id: string) {
    const position = await this.requirePosition(id, true);
    const actors = await this.resolveActors([position]);
    return this.toPublic(position, actors);
  }

  async create(dto: CreatePositionDto, actor?: AuthUser) {
    await this.assertNameAvailable(dto.name);
    await this.assertCodeAvailable(dto.code);
    const category = await this.resolveCategory(dto.categoryId);

    const position = this.positionRepository.create({
      name: dto.name,
      code: dto.code,
      description: dto.description ?? null,
      category,
      createdBy: auditUserId(actor?.id),
      updatedBy: actor?.id,
    });
    const saved = await this.positionRepository.save(position);
    return this.getById(saved.id);
  }

  async update(id: string, dto: UpdatePositionDto, actor?: AuthUser) {
    const position = await this.requirePosition(id, true);
    if (dto.name !== undefined) {
      await this.assertNameAvailable(dto.name, id);
      position.name = dto.name;
    }
    if (dto.code !== undefined) {
      await this.assertCodeAvailable(dto.code, id);
      position.code = dto.code;
    }
    if (dto.description !== undefined) {
      position.description = dto.description;
    }
    if (dto.categoryId !== undefined) {
      position.category = await this.resolveCategory(dto.categoryId);
    }
    position.updatedBy = actor?.id;
    const saved = await this.positionRepository.save(position);
    return this.getById(saved.id);
  }

  async setActive(id: string, dto: SetPositionActiveDto, actor?: AuthUser) {
    const position = await this.requirePosition(id, true);
    position.active = dto.active;
    position.updatedBy = actor?.id;
    const saved = await this.positionRepository.save(position);
    return this.getById(saved.id);
  }

  private async requirePosition(id: string, withCategory = false) {
    const position = await this.positionRepository.findOne({
      where: { id },
      relations: withCategory ? { category: true } : undefined,
    });
    if (!position) {
      throw new NotFoundException('Position not found');
    }
    return position;
  }

  private async resolveCategory(categoryId?: string | null) {
    if (!categoryId) {
      return null;
    }
    const category = await this.categoryRepository.findOne({
      where: { id: categoryId, active: true },
    });
    if (!category) {
      throw new NotFoundException('Category not found');
    }
    return category;
  }

  private async assertNameAvailable(name: string, excludeId?: string) {
    const existing = await this.positionRepository.findOne({ where: { name } });
    if (existing && existing.id !== excludeId) {
      throw new ConflictException(`Position name already exists: ${name}`);
    }
  }

  private async assertCodeAvailable(code: string, excludeId?: string) {
    const existing = await this.positionRepository.findOne({ where: { code } });
    if (existing && existing.id !== excludeId) {
      throw new ConflictException(`Position code already exists: ${code}`);
    }
  }

  private async resolveActors(
    positions: readonly PositionMaster[],
  ): Promise<Map<string, PublicActor>> {
    const ids = [
      ...new Set(
        positions
          .flatMap((position) => [position.createdBy, position.updatedBy])
          .filter((id): id is string => Boolean(id)),
      ),
    ];

    const map = new Map<string, PublicActor>();
    if (ids.length === 0) {
      return map;
    }

    const users = await this.userRepository.find({
      where: { id: In(ids) },
    });

    for (const user of users) {
      const fullName = [user.firstName, user.lastName]
        .filter(Boolean)
        .join(' ')
        .trim();
      map.set(user.id, {
        id: user.id,
        name: fullName || user.username,
      });
    }

    return map;
  }

  private toPublic(position: PositionMaster, actors: Map<string, PublicActor>) {
    const category = position.category ?? null;
    return {
      id: position.id,
      name: position.name,
      code: position.code,
      description: position.description ?? null,
      categoryId: category?.id ?? null,
      category: category
        ? {
            id: category.id,
            name: category.name,
            code: category.code,
          }
        : null,
      active: position.active,
      createdDate: position.createdDate,
      updatedDate: position.updatedDate,
      createdBy: position.createdBy
        ? (actors.get(position.createdBy) ?? {
            id: position.createdBy,
            name: position.createdBy,
          })
        : null,
      updatedBy: position.updatedBy
        ? (actors.get(position.updatedBy) ?? {
            id: position.updatedBy,
            name: position.updatedBy,
          })
        : null,
    };
  }

  private toIlikeContainsPattern(raw: string): string {
    const escaped = raw
      .replaceAll('\\', '\\\\')
      .replaceAll('%', '\\%')
      .replaceAll('_', '\\_');
    return `%${escaped}%`;
  }
}
