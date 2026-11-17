import { getMetadataArgsStorage } from 'typeorm';
import { CustomerOrder } from './customer-order.entity';
import { CustomerOrderItem } from './customer-order-item.entity';
import { CustomerOrderStatus } from './customer-order.enums';

describe('customer order entities', () => {
  it('defines a customer order with draft as its default status and item relation', () => {
    const orderStatus = getMetadataArgsStorage().columns.find(
      (column) => column.target === CustomerOrder && column.propertyName === 'status',
    );

    expect(orderStatus?.options.default).toBe(CustomerOrderStatus.BORRADOR);
    expect(
      getMetadataArgsStorage().relations.some(
        (relation) => relation.target === CustomerOrder && relation.propertyName === 'items',
      ),
    ).toBe(true);
  });

  it('defines the requested quantity as a required item field', () => {
    const quantity = getMetadataArgsStorage().columns.find(
      (column) => column.target === CustomerOrderItem && column.propertyName === 'requestedQuantity',
    );

    expect(quantity?.options.nullable).not.toBe(true);
    expect(quantity?.options.type).toBe('integer');
  });
});
