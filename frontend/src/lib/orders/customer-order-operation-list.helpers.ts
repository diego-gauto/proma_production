import { CustomerOrder, CustomerOrderItem, CustomerOrderOperation } from "../api/customer-orders.api";

export type CustomerOrderOperationListItem = CustomerOrderOperation & {
  customerOrder: CustomerOrder;
  customerOrderItem: CustomerOrderItem;
};

export type CustomerOrderOperationLists = Record<CustomerOrderOperation["operationType"], CustomerOrderOperationListItem[]>;

export function listCustomerOrderOperations(orders: CustomerOrder[]): CustomerOrderOperationListItem[] {
  return orders.flatMap((customerOrder) => customerOrder.items.flatMap((customerOrderItem) =>
    customerOrderItem.operations
      .filter((operation) => operation.status !== "CANCELADO")
      .map((operation) => ({ ...operation, customerOrder, customerOrderItem })),
  ));
}

export function groupCustomerOrderOperations(orders: CustomerOrder[]): CustomerOrderOperationLists {
  const lists: CustomerOrderOperationLists = { CORTE: [], PROCESO: [], PREPARACION: [] };
  for (const operation of listCustomerOrderOperations(orders)) lists[operation.operationType].push(operation);
  return lists;
}
