import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsEnum,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { OperationalOrderType } from '../entities/operational-order.enums';
import { OrderFabricUseType } from '../../catalog/entities/catalog.enums';

export class CustomerOrderQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['design', 'expedition'])
  view?: 'design' | 'expedition';
  @IsOptional()
  @IsIn(['order', 'client'])
  searchBy?: 'order' | 'client';
}

export class CustomerOrderItemInputDto {
  @IsUUID()
  articleId!: string;

  @Type(() => Number)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  requestedQuantity!: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CustomerOrderItemSizeInputDto)
  sizes?: CustomerOrderItemSizeInputDto[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class CustomerOrderItemSizeInputDto {
  @IsString()
  @MaxLength(20)
  label!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  quantity!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder!: number;
}

export class CreateCustomerOrderDto {
  @IsUUID()
  clientId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  externalCode?: string;

  @IsOptional()
  @IsDateString()
  orderDate?: string;

  @IsOptional()
  @IsDateString()
  probableDispatchAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CustomerOrderItemInputDto)
  items!: CustomerOrderItemInputDto[];
}

export class AddCustomerOrderItemDto extends CustomerOrderItemInputDto {}

export class UpdateCustomerOrderItemDto {
  @IsOptional()
  @IsUUID()
  articleId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  requestedQuantity?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CustomerOrderItemSizeInputDto)
  sizes?: CustomerOrderItemSizeInputDto[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class CustomerOrderOperationLoadSizeDto {
  @IsString()
  @MaxLength(20)
  label!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  quantity!: number;
}

export class RegisterCustomerOrderOperationLoadDto {
  @IsOptional()
  @IsUUID()
  fabricId?: string;

  @IsOptional()
  @IsEnum(OrderFabricUseType)
  fabricUseType?: OrderFabricUseType;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  lotCode?: string;

  @IsOptional()
  @IsUUID()
  fabricRollId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  fabricQuantity?: number;

  @IsOptional()
  @IsString()
  @MaxLength(12)
  fabricUnit?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CustomerOrderOperationLoadSizeDto)
  sizes?: CustomerOrderOperationLoadSizeDto[];
}

export class AssignCustomerOrderOperationWorkshopDto {
  @IsUUID()
  workshopId!: string;
}

export class ApproveCustomerOrderItemDto {
  @IsOptional()
  @IsIn(['PRODUCTO', 'BORDADO', 'ESTAMPADO'])
  approvalType?: 'PRODUCTO' | 'BORDADO' | 'ESTAMPADO';
}

export class CreateCustomerOrderOperationDto {
  @IsOptional()
  @IsEnum(OperationalOrderType)
  operationType?: OperationalOrderType;

  @IsInt()
  @Min(1)
  requestedQuantity!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @IsOptional()
  @IsObject()
  details?: Record<string, unknown>;
}
