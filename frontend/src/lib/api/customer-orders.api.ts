import { apiDownload, apiRequest, PaginatedResponse } from './client';
import { ArticleMaster, ClientMaster } from './masters.api';

export type CustomerOrderOperationLoadSize = { id: string; sizeLabel: string; quantity: number; sortOrder: number};
export type CustomerOrderOperationLoad = { id: string; sectorCode?: 'CORTE' | 'BORDADO' | 'ESTAMPADO' | 'ATRAQUE' | 'CONFECCION' | 'OJAL_BOTON' | 'PLANCHA' | 'TERMINACION' | null; quantity: number; loadedAt: string; lotCode?: string | null; fabricUseType?: 'PRIMARIA' | 'COMPLEMENTO'; fabric?: { id: string; code: string; name: string; color?: string | null } | null; fabricRoll?: { id: string; code: string; lot: string; currentQuantity?: number; entry?: { fabric?: { id: string; consumptionUnit?: "m" | "kg" } | null } | null } | null; fabricQuantity?: string | null; fabricUnit?: string | null; sizes: CustomerOrderOperationLoadSize[]};
export type CustomerOrderOperation = { id: string; createdAt: string; updatedAt: string; completedAt?: string | null; details?: Record<string, unknown> | null; internalCode: string; operationType: 'CORTE' | 'PROCESO' | 'PREPARACION'; status: 'PENDIENTE' | 'EN_EJECUCION' | 'PARCIAL' | 'LISTO' | 'CANCELADO'; requestedQuantity: number; completedQuantity: number; note?: string | null; tizadaAt?: string | null; approvedAt?: string | null; approvedBy?: { id: string; fullName: string; email: string } | null; loads: CustomerOrderOperationLoad[] };
export type CustomerOrderItemSize = { id: string; sizeLabel: string; quantity: number; sortOrder: number};
export type CustomerOrderItem = { id: string; requestedQuantity: number; completedQuantity: number; preparedQuantity: number; status: 'PENDIENTE' | 'EN_EJECUCION' | 'PARCIAL' | 'LISTO' | 'CANCELADO'; notes?: string | null; article: ArticleMaster; operations: CustomerOrderOperation[]; designStatus: 'FALTA_APROBACION' | 'CORTE_SIN_APROBAR' | 'APROBADO' | 'ESPERANDO_TIZADA' | 'EN_EXPEDICION' | 'FUERA_DE_DISENO'; embroideryApprovalStatus?: 'PENDIENTE' | 'APROBADO' | 'NO_APLICA'; printingApprovalStatus?: 'PENDIENTE' | 'APROBADO' | 'NO_APLICA'; sizes: CustomerOrderItemSize[]};
export type CustomerOrder = { id: string; internalCode: string; externalCode?: string | null; status: 'BORRADOR' | 'ACTIVO' | 'COMPLETO' | 'CANCELADO'; trackingStatus: 'A_TIEMPO' | 'EN_RIESGO' | 'ATRASADO' | 'PREPARADO' | 'DESPACHADO'; probableDispatchAt?: string | null; notes?: string | null; createdAt: string; client: ClientMaster; createdBy: { id: string; fullName: string; email: string }; items: CustomerOrderItem[]};
export type CreateCustomerOrderInput = { clientId: string; externalCode?: string; probableDispatchAt?: string; notes?: string; items: { articleId: string; requestedQuantity: number; notes?: string }[]};
export function listCustomerOrders(token: string, search = '', searchBy: 'order' | 'client' = 'order', view?: 'design' | 'expedition', page = 1, limit = 20) { const params = new URLSearchParams({ page: String(page), limit: String(limit) }); if (search) { params.set('search', search); params.set('searchBy', searchBy); } if (view) params.set('view', view); return apiRequest<PaginatedResponse<CustomerOrder>>('/customer-orders?' + params.toString(), { token }); }
export function getCustomerOrder(token: string, id: string) { return apiRequest<CustomerOrder>(`/customer-orders/${encodeURIComponent(id)}`, { token }); }
export function createCustomerOrder(token: string, body: CreateCustomerOrderInput) { return apiRequest<CustomerOrder>('/customer-orders', { method: 'POST', token, body: JSON.stringify(body) }); }
export function confirmCustomerOrder(token: string, id: string) { return apiRequest<CustomerOrder>(`/customer-orders/${encodeURIComponent(id)}/confirm`, { method: 'POST', token }); }

export function approveCustomerOrderItem(token: string, itemId: string, approvalType: 'PRODUCTO' | 'BORDADO' | 'ESTAMPADO' = 'PRODUCTO') { return apiRequest<CustomerOrder>('/customer-orders/items/' + encodeURIComponent(itemId) + '/approve', { method: 'POST', token, body: JSON.stringify({ approvalType }) }); }
export function createCustomerOrderOperation(token: string, itemId: string, operationType: 'CORTE' | 'PROCESO' | 'PREPARACION', requestedQuantity: number, note?: string, details?: Record<string, unknown>) { return apiRequest<CustomerOrderOperation>(`/customer-orders/items/${encodeURIComponent(itemId)}/operations`, { method: 'POST', token, body: JSON.stringify({ operationType, requestedQuantity, note, details }) }); }
export function approveCustomerOrderOperation(token: string, operationId: string) { return apiRequest<CustomerOrderOperation>(`/customer-orders/operations/${encodeURIComponent(operationId)}/approve`, { method: 'POST', token }); }
export function markOperationTizada(token: string, operationId: string) { return apiRequest<CustomerOrderOperation>(`/customer-orders/operations/${encodeURIComponent(operationId)}/tizada`, { method: 'POST', token }); }
export function getCustomerOrderOperation(token: string, operationId: string) { return apiRequest<CustomerOrderOperation & { customerOrderItem: CustomerOrderItem & { customerOrder: CustomerOrder }; fabricDetails: { id: string; code: string; name: string; color?: string | null; consumptionUnit?: "m" | "kg" }[] }>('/customer-orders/operations/' + encodeURIComponent(operationId), { token }); }
export type RegisterOperationLoadBody = {
  fabricId?: string;
  fabricUseType?: 'PRIMARIA' | 'COMPLEMENTO';
  fabricRollId?: string;
  fabricQuantity?: number;
  fabricUnit?: string;
  lotCode?: string;
  quantity?: number;
  sizes?: Array<{ label: string; quantity: number }>;
};
export function registerOperationLoad(token: string, operationId: string, body: RegisterOperationLoadBody) { return apiRequest<CustomerOrderOperation>(`/customer-orders/operations/${operationId}/loads`, { method: 'POST', token, body: JSON.stringify(body) }); }
export function assignCustomerOperationWorkshop(token: string, operationId: string, workshopId: string) { return apiRequest<CustomerOrderOperation>(`/customer-orders/operations/${encodeURIComponent(operationId)}/confection-workshop`, { method: 'POST', token, body: JSON.stringify({ workshopId }) }); }
export type ImportedOrderSizeInput = { label: string; quantity: number; sortOrder: number};
export type ImportedCustomerOrderInput = CreateCustomerOrderInput & {
  orderDate?: string;
  items: { articleId: string; requestedQuantity: number; notes?: string; sizes?: ImportedOrderSizeInput[] }[];
};
export type ParsedPdfOrder = { externalCode: string; orderDate: string; deliveryDate: string | null; clientBusinessName: string; items: { articleCode: string; description: string; color: string | null; requestedQuantity: number; sizes: Record<string, number> }[]};
export function importCustomerOrderPdf(token: string, file: File) {
  const body = new FormData();
  body.append('file', file);
  return apiRequest<ParsedPdfOrder>('/customer-orders/import-pdf', { method: 'POST', token, body });
}
export function createImportedCustomerOrder(token: string, body: ImportedCustomerOrderInput) {
  return apiRequest<CustomerOrder>('/customer-orders', { method: 'POST', token, body: JSON.stringify(body) });
}


export function downloadCustomerOrderCuttingSheet(token: string, operationId: string): Promise<Blob> {
  return apiDownload(`/customer-orders/operations/${encodeURIComponent(operationId)}/cutting-sheet`, token);
}
