import { SectorCode } from '../catalog/entities/catalog.enums';
import { CustomerOrderOperationLoad } from './entities/customer-order-operation-load.entity';

type DecorationDetails = {
  embroidery?: { enabled?: boolean } | boolean;
  printing?: { enabled?: boolean } | boolean;
};

type OperationReadinessInput = {
  requestedQuantity: number;
  loads: Pick<CustomerOrderOperationLoad, 'sectorCode' | 'quantity'>[];
  details?: Record<string, unknown> | null;
};

function enabled(value: unknown): boolean {
  return value === true || (typeof value === 'object' && value !== null && (value as { enabled?: unknown }).enabled === true);
}

function completed(input: OperationReadinessInput, sector: SectorCode): boolean {
  return input.loads
    .filter((load) => (load.sectorCode ?? SectorCode.CORTE) === sector)
    .reduce((total, load) => total + load.quantity, 0) >= input.requestedQuantity;
}

export function isReadyForConfectionAssignment(input: OperationReadinessInput): boolean {
  const details = (input.details ?? {}) as DecorationDetails;
  return completed(input, SectorCode.CORTE)
    && (!enabled(details.embroidery) || completed(input, SectorCode.BORDADO))
    && (!enabled(details.printing) || completed(input, SectorCode.ESTAMPADO));
}
