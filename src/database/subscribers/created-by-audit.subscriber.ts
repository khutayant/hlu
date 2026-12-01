import { AppEnv } from '../../resources/env/app.env';
import {
  EntitySubscriberInterface,
  EventSubscriber,
  InsertEvent,
  type ObjectLiteral,
} from 'typeorm';

/**
 * Fills missing `createdBy` with `AppEnv.ZERO_UUID` (local system user).
 */
@EventSubscriber()
export class CreatedByAuditSubscriber
  implements EntitySubscriberInterface<ObjectLiteral>
{
  beforeInsert(event: InsertEvent<ObjectLiteral>): void {
    const entity = event.entity;
    if (!entity || typeof entity !== 'object') {
      return;
    }
    if (!('createdBy' in entity)) {
      return;
    }
    const current = (entity as { createdBy?: string | null }).createdBy;
    if (!current) {
      (entity as { createdBy: string }).createdBy = AppEnv.ZERO_UUID;
    }
  }
}
