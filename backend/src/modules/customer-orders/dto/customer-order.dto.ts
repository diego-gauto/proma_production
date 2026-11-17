import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class CustomerOrderQueryDto extends PaginationQueryDto {}

export class CustomerOrderItemInputDto {
  @IsUUID()
  articleId!: string;

  @Type(() => Number)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  requestedQuantity!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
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

export class CreateCustomerOrderOperationDto {
  @IsInt()
  @Min(1)
  requestedQuantity!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
