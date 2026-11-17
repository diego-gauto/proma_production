import { apiRequest, PaginatedResponse } from './client';
import { ArticleMaster, ClientMaster } from './masters.api';

export type CustomerOrderOperation = { id: string; internalCode: string; operationType: 'CORTE' | 'PROCESO' | 'PREPARACION'; status: 'PENDIENTE' | 'EN_EJECUCION' | 'PARCIAL' | 'LISTO' | 'CANCELADO'; requestedQuantity: number; completedQuantity: number; note?: string | null };
export type CustomerOrderItem = { id: string; requestedQuantity: number; completedQuantity: number; status: 'PENDIENTE' | 'EN_EJECUCION' | 'PARCIAL' | 'LISTO' | 'CANCELADO'; notes?: string | null; article: ArticleMaster; operations: CustomerOrderOperation[] };
export type CustomerOrder = { id: string; internalCode: string; externalCode?: string | null; status: 'BORRADOR' | 'ACTIVO' | 'COMPLETO' | 'CANCELADO'; probableDispatchAt?: string | null; notes?: string | null; createdAt: string; client: ClientMaster; createdBy: { id: string; fullName: string; email: string }; items: CustomerOrderItem[] };
export type CreateCustomerOrderInput = { clientId: string; externalCode?: string; probableDispatchAt?: string; notes?: string; items: { articleId: string; requestedQuantity: number; notes?: string }[] };
export function listCustomerOrders(token: string, search = '') { const query = search ? `?search=${encodeURIComponent(search)}` : ''; return apiRequest<PaginatedResponse<CustomerOrder>>(`/customer-orders${query}`, { token }); }
export function getCustomerOrder(token: string, id: string) { return apiRequest<CustomerOrder>(`/customer-orders/${encodeURIComponent(id)}`, { token }); }
export function createCustomerOrder(token: string, body: CreateCustomerOrderInput) { return apiRequest<CustomerOrder>('/customer-orders', { method: 'POST', token, body: JSON.stringify(body) }); }
export function confirmCustomerOrder(token: string, id: string) { return apiRequest<CustomerOrder>(`/customer-orders/${encodeURIComponent(id)}/confirm`, { method: 'POST', token }); }

export function createCustomerOrderOperation(token: string, itemId: string, requestedQuantity: number, note?: string) { return apiRequest<CustomerOrderOperation>(`/customer-orders/items/${itemId}/operations`, { method: 'POST', token, body: JSON.stringify({ requestedQuantity, note }) }); }
export function registerOperationLoad(token: string, operationId: string, quantity: number) { return apiRequest<CustomerOrderOperation>(`/customer-orders/operations/${operationId}/loads`, { method: 'POST', token, body: JSON.stringify({ quantity }) }); }
