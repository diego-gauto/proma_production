import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { ArticleOperationType } from '../entities/article-operation-type';

export class ArticleQueryDto extends PaginationQueryDto {}

export class ArticleSupplyDto {
  @IsUUID()
  supplyId!: string;

  @IsOptional()
  @IsNumber()
  quantity?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;
}

export class ArticleDecorationPartDto {
  @IsString()
  @MaxLength(100)
  garmentPart!: string;

  @IsString()
  @MaxLength(30)
  decorationType!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  placement?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  decorationCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class CreateArticleDto {
  @IsString()
  @MaxLength(80)
  code!: string;

  @IsString()
  @MaxLength(150)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(ArticleOperationType)
  operationType?: ArticleOperationType;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  processCode?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(0)
  @ValidateNested({ each: true })
  @Type(() => ArticleSupplyDto)
  supplies?: ArticleSupplyDto[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(0)
  @ValidateNested({ each: true })
  @Type(() => ArticleDecorationPartDto)
  decorationParts?: ArticleDecorationPartDto[];
}

export class UpdateArticleDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(ArticleOperationType)
  operationType?: ArticleOperationType;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  processCode?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(0)
  @ValidateNested({ each: true })
  @Type(() => ArticleSupplyDto)
  supplies?: ArticleSupplyDto[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(0)
  @ValidateNested({ each: true })
  @Type(() => ArticleDecorationPartDto)
  decorationParts?: ArticleDecorationPartDto[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
