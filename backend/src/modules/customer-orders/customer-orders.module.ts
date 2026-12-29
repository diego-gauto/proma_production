import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Article } from '../articles/entities/article.entity';
import { Fabric } from '../catalog/entities/fabric.entity';
import { FabricRoll } from '../inventory/entities/fabric-roll.entity';
import { Client } from '../clients/entities/client.entity';
import { User } from '../users/entities/user.entity';
import { CustomerOrdersController } from './customer-orders.controller';
import { CustomerOrdersService } from './customer-orders.service';
import { CustomerOrder } from './entities/customer-order.entity';
import { CustomerOrderItem } from './entities/customer-order-item.entity';
import { CustomerOrderOperation } from './entities/customer-order-operation.entity';
import { CustomerOrderItemSize } from './entities/customer-order-item-size.entity';
import { CustomerOrderOperationLoad } from './entities/customer-order-operation-load.entity';
import { CustomerOrderOperationLoadSize } from './entities/customer-order-operation-load-size.entity';

@Module({
  imports: [TypeOrmModule.forFeature([CustomerOrder, CustomerOrderItem, CustomerOrderItemSize, CustomerOrderOperation, CustomerOrderOperationLoad, CustomerOrderOperationLoadSize, Article, Client, User, Fabric, FabricRoll])],
  controllers: [CustomerOrdersController],
  providers: [CustomerOrdersService],
  exports: [CustomerOrdersService],
})
export class CustomerOrdersModule {}
