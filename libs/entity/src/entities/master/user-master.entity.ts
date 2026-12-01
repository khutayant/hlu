import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  Unique,
} from 'typeorm';
import { BaseEntityWithUuid } from '../../bases/entity.base';
import { UserRoleEnum } from '../../enums/user-role.enum';
import { FileInfo } from '../info/file-info.entity';
import { EmployeeMaster } from './employee-master.entity';

@Entity()
@Unique(['idpSubject'])
@Unique(['username'])
@Index(['email'])
export class UserMaster extends BaseEntityWithUuid {
  /** OIDC `sub` from the identity provider (WSO2). */
  @Column({ type: 'varchar', length: 128 })
  idpSubject!: string;

  @Column({ type: 'varchar', length: 100 })
  username!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email?: string | null;

  @Column({ type: 'boolean', default: false })
  emailVerified!: boolean;

  @Column({ type: 'varchar', length: 100, nullable: true })
  firstName?: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  lastName?: string | null;

  @Column({
    type: 'varchar',
    length: 32,
    default: UserRoleEnum.STAFF,
  })
  role!: UserRoleEnum;

  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt?: Date | null;

  /** Account-owner profile avatar (`FileInfo`). */
  @ManyToOne(() => FileInfo, { nullable: true })
  @JoinColumn()
  profileImage?: FileInfo | null;

  /** Account-owner cover image (`FileInfo`). */
  @ManyToOne(() => FileInfo, { nullable: true })
  @JoinColumn()
  coverImage?: FileInfo | null;

  /**
   * Linked HR employee (inverse). FK is on {@link EmployeeMaster.user}.
   */
  @OneToOne(() => EmployeeMaster, (employee) => employee.user)
  employee?: EmployeeMaster | null;
}
