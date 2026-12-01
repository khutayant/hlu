import { Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

export abstract class BaseEntityWithNoPrimary {
  @CreateDateColumn({ type: 'timestamptz' })
  createdDate!: Date;

  /**
   * Actor user id (NOT NULL).
   * DB default must match `AppEnv.ZERO_UUID` (local system user).
   * App code still prefers `auditUserId` / the audit subscriber.
   */
  @Column({
    type: 'uuid',
    nullable: false,
    default: '00000000-0000-0000-0000-000000000000',
  })
  createdBy!: string;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedDate!: Date;

  @Column({ type: 'uuid', nullable: true })
  updatedBy?: string | null;

  @Column({ type: 'boolean', default: true })
  active!: boolean;
}
