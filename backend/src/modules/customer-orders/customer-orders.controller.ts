import { Body, Controller, Delete, Get, Param, Patch, Post, Query, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CustomerOrderViewAccess, DesignAccess, NonDesignAccess, ProductionAccess } from '../../common/decorators/roles.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { PermissionAction, UserRole } from '../users/entities/user.enums';
import {
  AddCustomerOrderItemDto,
  UpdateCustomerOrderItemDto,
  CreateCustomerOrderDto,
  CustomerOrderQueryDto,
  CreateCustomerOrderOperationDto,
  RegisterCustomerOrderOperationLoadDto,
  AssignCustomerOrderOperationWorkshopDto,
  ApproveCustomerOrderItemDto,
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

  @Post('import-pdf')
  @Roles(UserRole.ADMIN)
  @Permissions({ action: PermissionAction.CREAR })
  @UseInterceptors(FileInterceptor('file'))
  importPdf(@UploadedFile() file: { buffer: Buffer; mimetype: string; originalname: string }) {
    return this.service.importPdf(file);
  }

  @Get()
  @CustomerOrderViewAccess()
  @Permissions({ action: PermissionAction.VER })
  findAll(@Query() query: CustomerOrderQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.service.findAll(query, user);
  }

  @Get('operations/:operationId/cutting-sheet')
  @DesignAccess()
  @Permissions({ action: PermissionAction.VER })
  async downloadCuttingSheet(@Param('operationId') operationId: string): Promise<StreamableFile> {
    const result = await this.service.generateCuttingSheet(operationId);
    return new StreamableFile(result.buffer, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: `attachment; filename=\"${result.filename}\"`,
    });
  }

  @Get('operations/:operationId')
  @CustomerOrderViewAccess()
  @Permissions({ action: PermissionAction.VER })
  findOperation(@Param('operationId') operationId: string) {
    return this.service.findOperationForSector(operationId);
  }

  @Get(':id')
  @CustomerOrderViewAccess()
  @Permissions({ action: PermissionAction.VER })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post(':id/confirm')
  @Roles(UserRole.ADMIN)
  @Permissions({ action: PermissionAction.EDITAR })
  confirm(@Param('id') id: string) {
    return this.service.confirm(id);
  }

  @Patch('items/:itemId')
  @Roles(UserRole.ADMIN)
  @Permissions({ action: PermissionAction.EDITAR })
  updateItem(@Param('itemId') itemId: string, @Body() dto: UpdateCustomerOrderItemDto) {
    return this.service.updateItem(itemId, dto);
  }

  @Delete('items/:itemId')
  @Roles(UserRole.ADMIN)
  @Permissions({ action: PermissionAction.ELIMINAR })
  deleteItem(@Param('itemId') itemId: string) {
    return this.service.deleteItem(itemId);
  }

  @Post('items/:itemId/approve')
  @DesignAccess()
  @Permissions({ action: PermissionAction.EDITAR })
  approveItem(@Param('itemId') itemId: string, @Body() dto: ApproveCustomerOrderItemDto, @CurrentUser() user: AuthenticatedUser) {
    return this.service.approveItem(itemId, user, dto.approvalType ?? 'PRODUCTO');
  }

  @Post('items/:itemId/operations')
  @ProductionAccess()
  createOperation(@Param('itemId') itemId: string, @Body() dto: CreateCustomerOrderOperationDto, @CurrentUser() user: AuthenticatedUser) {
    return this.service.createOperation(itemId, dto, user.id);
  }

  @Post('operations/:operationId/tizada')
  @DesignAccess()
  @Permissions({ action: PermissionAction.EDITAR })
  markTizada(@Param('operationId') operationId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.service.markTizada(operationId, user);
  }

  @Post('operations/:operationId/confection-workshop')
  @NonDesignAccess()
  @Permissions({ action: PermissionAction.FINALIZAR_ETAPA })
  assignConfectionWorkshop(@Param('operationId') operationId: string, @Body() dto: AssignCustomerOrderOperationWorkshopDto, @CurrentUser() user: AuthenticatedUser) {
    return this.service.assignConfectionWorkshop(operationId, dto.workshopId, user);
  }

  @Post('operations/:operationId/loads')
  @NonDesignAccess()
  @Permissions({ action: PermissionAction.FINALIZAR_ETAPA })
  registerOperationLoad(@Param('operationId') operationId: string, @Body() dto: RegisterCustomerOrderOperationLoadDto, @CurrentUser() user: AuthenticatedUser) {
    return this.service.registerOperationLoad(operationId, dto, user);
  }

  @Post(':id/items')
  @Roles(UserRole.ADMIN)
  @Permissions({ action: PermissionAction.EDITAR })
  addItem(@Param('id') id: string, @Body() dto: AddCustomerOrderItemDto) {
    return this.service.addItem(id, dto);
  }
}
