import { AddDecorationLoadGarmentParts1791056400000 } from '../database/migrations/1791056400000-AddDecorationLoadGarmentParts';
import { AddCustomerOrderDecorationApprovalStatuses1792000002800 } from '../database/migrations/1792000002800-AddCustomerOrderDecorationApprovalStatuses';
import { registerAs } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { InitialDummyMigration1724457600000 } from '../database/migrations/1724457600000-InitialDummyMigration';
import { CreatePhaseOneDataModel1724544000000 } from '../database/migrations/1724544000000-CreatePhaseOneDataModel';
import { SeedInitialAdminUser1724630400000 } from '../database/migrations/1724630400000-SeedInitialAdminUser';
import { RectifyPhaseThreeMasters1791055000000 } from '../database/migrations/1791055000000-RectifyPhaseThreeMasters';
import { FixPhaseThreeLegacyColumns1791055100000 } from '../database/migrations/1791055100000-FixPhaseThreeLegacyColumns';
import { AddOrderCreationRelations1791055200000 } from '../database/migrations/1791055200000-AddOrderCreationRelations';
import { AddProvidersAndStockEntries1791055300000 } from '../database/migrations/1791055300000-AddProvidersAndStockEntries';
import { AddWorkshopSpecialtyDetail1791055400000 } from '../database/migrations/1791055400000-AddWorkshopSpecialtyDetail';
import { AddDeletedAtToMasters1791055500000 } from '../database/migrations/1791055500000-AddDeletedAtToMasters';
import { AddStructuredAddressFields1791055800000 } from '../database/migrations/1791055800000-AddStructuredAddressFields';
import { AddEntityContactFields1791055700000 } from '../database/migrations/1791055700000-AddEntityContactFields';
import { AddArticleDecorationDetails1791055900000 } from '../database/migrations/1791055900000-AddArticleDecorationDetails';
import { AddFabricUseTypeAndConsumptionUnit1791056300000 } from '../database/migrations/1791056300000-AddFabricUseTypeAndConsumptionUnit';
import { AddPartDecorationLoads1791056200000 } from '../database/migrations/1791056200000-AddPartDecorationLoads';
import { AddPartCutLoads1791056100000 } from '../database/migrations/1791056100000-AddPartCutLoads';

export default registerAs('database', (): TypeOrmModuleOptions => ({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  autoLoadEntities: true,
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  synchronize: false,
  migrations: [
    InitialDummyMigration1724457600000,
    CreatePhaseOneDataModel1724544000000,
    SeedInitialAdminUser1724630400000,
    RectifyPhaseThreeMasters1791055000000,
    FixPhaseThreeLegacyColumns1791055100000,
    AddOrderCreationRelations1791055200000,
    AddProvidersAndStockEntries1791055300000,
    AddWorkshopSpecialtyDetail1791055400000,
    AddDeletedAtToMasters1791055500000,
    AddEntityContactFields1791055700000,
    AddStructuredAddressFields1791055800000,
    AddArticleDecorationDetails1791055900000,
    AddPartCutLoads1791056100000,
    AddPartDecorationLoads1791056200000,
    AddFabricUseTypeAndConsumptionUnit1791056300000,
    AddDecorationLoadGarmentParts1791056400000,
    AddCustomerOrderDecorationApprovalStatuses1792000002800,
  ],
  migrationsRun: false,
  logging: process.env.NODE_ENV === 'development',
}));
