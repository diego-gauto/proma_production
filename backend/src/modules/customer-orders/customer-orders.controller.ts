import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { PermissionAction, UserRole } from '../users/entities/user.enums';
import {
  AddCustomerOrderItemDto,
  CreateCustomerOrderDto,
  CustomerOrderQueryDto,
  CreateCustomerOrderOperationDto,
} from './dto/customer-order.dto';
import { CustomerOrdersService } from './customer-orders.service';

@Controller('customer-orders')
export class CustomerOrdersController {
  constructor(private readonly service: CustomerOrdersService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @Permissions({ action: PermissionAction.CREAR })
  create(@Body() dto: CreateCustomerOrderDto, @CurrentUser() user: AuthenticatedUser) {
    return this.service.create(dto, user.id);
  }

  @Get()
  findAll(@Query() query: CustomerOrderQueryDto) {
    return this.service.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post(':id/confirm')
  @Roles(UserRole.ADMIN)
  @Permissions({ action: PermissionAction.EDITAR })
  confirm(@Param('id') id: string) {
    return this.service.confirm(id);
  }

  @Post('items/:itemId/operations')
  @Roles(UserRole.ADMIN)
  @Permissions({ action: PermissionAction.EDITAR })
  createOperation(@Param('itemId') itemId: string, @Body() dto: CreateCustomerOrderOperationDto, @CurrentUser() user: AuthenticatedUser) {
    return this.service.createOperation(itemId, dto, user.id);
  }

  @Post('operations/:operationId/loads')
  @Roles(UserRole.ADMIN)
  @Permissions({ action: PermissionAction.EDITAR })
  registerOperationLoad(@Param('operationId') operationId: string, @Body('quantity') quantity: number) {
    return this.service.registerOperationLoad(operationId, Number(quantity));
  }

  @Post(':id/items')
  @Roles(UserRole.ADMIN)
  @Permissions({ action: PermissionAction.EDITAR })
  addItem(@Param('id') id: string, @Body() dto: AddCustomerOrderItemDto) {
    return this.service.addItem(id, dto);
  }
}
