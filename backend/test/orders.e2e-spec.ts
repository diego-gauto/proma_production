import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import * as request from 'supertest';
import { DataSource } from 'typeorm';

process.env.NODE_ENV = 'test';
process.env.PORT = '3001';
process.env.DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgresql://proma:proma_dev@localhost:55432/produccion_textil';
process.env.JWT_SECRET = 'test-jwt-secret-with-enough-length';
process.env.JWT_EXPIRES_IN = '8h';
process.env.CORS_ORIGIN = 'http://localhost:3000';

import { AppModule } from './../src/app.module';
import {
  FabricFormatType,
  FabricWeaveType,
  SectorCode,
  SizeSequenceType,
  StageExecutionType,
  SupplyCategory,
} from './../src/modules/catalog/entities/catalog.enums';
import {
  OrderStatus,
  PartSplitMode,
  PartStatus,
  SupplyCompleteness,
} from './../src/modules/orders/entities/order.enums';
import {
  PermissionAction,
  UserRole,
} from './../src/modules/users/entities/user.enums';

type OrderFixture = {
  clientId: string;
  articleId: string;
  fabricId: string;
  sizeCurveId: number;
  sizes: { id: number; label: string }[];
  supplyId: string;
};

describe('Orders (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let token: string;
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const email = `orders-${suffix}@proma.test`;
  const password = 'Clave-Segura-123';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    dataSource = app.get(DataSource);
    await dataSource.runMigrations();
    await dataSource.query(
      `
        INSERT INTO users (full_name, email, password_hash, role)
        VALUES ($1, $2, $3, $4)
      `,
      ['Admin Ordenes', email, await bcrypt.hash(password, 10), UserRole.ADMIN],
    );

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(201);
    token = login.body.accessToken as string;
  });

  afterAll(async () => {
    await dataSource?.query('DELETE FROM orders WHERE external_code LIKE $1', [
      `EXT-${suffix}%`,
    ]);
    await dataSource?.query('DELETE FROM users WHERE email = $1', [email]);
    await app?.close();
  });

  async function createOrderFixture(label: string): Promise<OrderFixture> {
    const uniqueTax = `30-${String(Math.floor(Math.random() * 89999999 + 10000000))}-1`;
    const client = await dataSource.query(
      `
        INSERT INTO clients (name, business_name, tax_id)
        VALUES ($1, $1, $2)
        RETURNING id
      `,
      [`Cliente ${label} ${suffix}`, uniqueTax],
    );
    const article = await dataSource.query(
      `
        INSERT INTO articles (code, name)
        VALUES ($1, $2)
        RETURNING id
      `,
      [`ART-${label}-${suffix}`.slice(0, 80), `Articulo ${label} ${suffix}`],
    );
    const fabric = await dataSource.query(
      `
        INSERT INTO fabrics (code, name, weave_type, format_type)
        VALUES ($1, $2, $3, $4)
        RETURNING id
      `,
      [
        `FAB-${label}-${suffix}`.slice(0, 80),
        `Tela ${label} ${suffix}`,
        FabricWeaveType.PUNTO,
        FabricFormatType.ABIERTO,
      ],
    );
    const curve = await dataSource.query(
      `
        INSERT INTO size_curves (name, sequence_type)
        VALUES ($1, $2)
        RETURNING id
      `,
      [`Curva ${label} ${suffix}`, SizeSequenceType.ALFABETICA],
    );
    const sizes = await dataSource.query(
      `
        INSERT INTO size_curve_values (size_curve_id, label, sort_order)
        VALUES ($1, 'S', 1), ($1, 'M', 2), ($1, 'L', 3)
        RETURNING id, label
      `,
      [curve[0].id],
    );
    const supply = await dataSource.query(
      `
        INSERT INTO supplies (code, name, category)
        VALUES ($1, $2, $3)
        RETURNING id
      `,
      [
        `SUP-${label}-${suffix}`.slice(0, 80),
        `Avio ${label} ${suffix}`,
        SupplyCategory.CONFECCION,
      ],
    );
    await dataSource.query(
      `
        INSERT INTO article_supplies (article_id, supply_id, quantity, note)
        VALUES ($1, $2, 2, 'Puños')
      `,
      [article[0].id, supply[0].id],
    );
    await dataSource.query(
      `
        INSERT INTO article_decoration_parts (article_id, garment_part, decoration_type)
        VALUES ($1, 'Pecho', 'BORDADO')
      `,
      [article[0].id],
    );

    return {
      clientId: client[0].id as string,
      articleId: article[0].id as string,
      fabricId: fabric[0].id as string,
      sizeCurveId: curve[0].id as number,
      sizes: sizes as { id: number; label: string }[],
      supplyId: supply[0].id as string,
    };
  }
  async function createSectorToken(
    label: string,
    sectorCode: SectorCode,
    actions: PermissionAction[],
  ): Promise<string> {
    const userEmail = `${label}-${suffix}@proma.test`;
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await dataSource.query(
      `
        INSERT INTO users (full_name, email, password_hash, role)
        VALUES ($1, $2, $3, $4)
        RETURNING id
      `,
      [`Usuario ${label}`, userEmail, passwordHash, UserRole.USER],
    );
    for (const action of actions) {
      await dataSource.query(
        `
          INSERT INTO user_permissions (user_id, sector_code, action)
          VALUES ($1, $2, $3)
        `,
        [user[0].id, sectorCode, action],
      );
    }

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: userEmail, password })
      .expect(201);
    return login.body.accessToken as string;
  }

  async function createGlobalPermissionToken(
    label: string,
    actions: PermissionAction[],
  ): Promise<string> {
    const userEmail = `${label}-${suffix}@proma.test`;
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await dataSource.query(
      `
        INSERT INTO users (full_name, email, password_hash, role)
        VALUES ($1, $2, $3, $4)
        RETURNING id
      `,
      [`Usuario ${label}`, userEmail, passwordHash, UserRole.USER],
    );
    for (const action of actions) {
      await dataSource.query(
        `
          INSERT INTO user_permissions (user_id, sector_code, action)
          VALUES ($1, NULL, $2)
        `,
        [user[0].id, action],
      );
    }

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: userEmail, password })
      .expect(201);
    return login.body.accessToken as string;
  }


  it.each([SectorCode.BORDADO, SectorCode.ESTAMPADO])('registra lotes independientes y completa todas las partes de %s', async (sector) => {
    const fixture = await createOrderFixture(`Lotes-${sector}`);
    await dataSource.query('DELETE FROM article_decoration_parts WHERE article_id = $1', [fixture.articleId]);
    await dataSource.query(`INSERT INTO article_decoration_parts (article_id, garment_part, decoration_type) VALUES ($1, 'Pecho', $2), ($1, 'Manga', $2)`, [fixture.articleId, sector]);
    const created = await request(app.getHttpServer()).post('/api/v1/orders').set('Authorization', `Bearer ${token}`).send({
      externalCode: `EXT-${suffix}-${sector}`, clientId: fixture.clientId, articleId: fixture.articleId, fabricId: fixture.fabricId, sizeCurveId: fixture.sizeCurveId,
      requestedItems: [{ sizeCurveValueId: fixture.sizes[0].id, color: 'Azul', quantityRequested: 10 }],
    }).expect(201);
    const partId = created.body.parts[0].id;
    const stages = await dataSource.query('SELECT id, code FROM stages');
    const stageId = (code: string) => stages.find((stage: { code: string }) => stage.code === code).id;
    const post = (path: string, body: object, auth = token) => request(app.getHttpServer()).post(`/api/v1/order-parts/${partId}/${path}`).set('Authorization', `Bearer ${auth}`).send(body);
    await post('stage-events/start', { stageId: stageId('CORTE'), executionType: 'INTERNO' }).expect(201);
    await post('cut-loads', { lotCode: 'Corte 1', items: [{ sizeCurveValueId: fixture.sizes[0].id, quantity: 10 }] }).expect(201);
    const sectorToken = await createSectorToken(`lotes-${sector}`, sector, [PermissionAction.VER, PermissionAction.INICIAR_ETAPA, PermissionAction.FINALIZAR_ETAPA]);
    await post('stage-events/start', { stageId: stageId(sector), executionType: 'INTERNO' }, sectorToken).expect(201);
    const body = (garmentPart: string, quantity: number) => ({ garmentPart, lotCode: 'Lote 1', workDate: '2026-10-14', items: [{ sizeCurveValueId: fixture.sizes[0].id, quantity }] });
    const wrongToken = await createSectorToken(`incorrecto-${sector}`, SectorCode.CORTE, [PermissionAction.FINALIZAR_ETAPA]);
    await post('decoration-loads', body('Pecho', 10), wrongToken).expect(403);
    await post('decoration-loads', body('Espalda', 10), sectorToken).expect(400);
    const chest = await post('decoration-loads', body('Pecho', 10), sectorToken).expect(201);
    expect(chest.body.stageFinished).toBe(false);
    await post('stage-events/finish', {}, sectorToken).expect(400);
    await post('decoration-loads', body('Pecho', 1), sectorToken).expect(400);
    const sleeve = await post('decoration-loads', body('Manga', 4), sectorToken).expect(201);
    expect(sleeve.body.stageFinished).toBe(false);
    const last = await post('decoration-loads', { ...body('Manga', 6), lotCode: 'Lote 2' }, sectorToken).expect(201);
    expect(last.body.stageFinished).toBe(true);
    const detail = await request(app.getHttpServer()).get(`/api/v1/orders/${created.body.id}`).set('Authorization', `Bearer ${token}`).expect(200);
    expect(detail.body.parts[0].decorationLoads).toHaveLength(3);
    expect(detail.body.parts[0].decorationLoads).toEqual(expect.arrayContaining([expect.objectContaining({ garmentPart: 'Manga', lotCode: 'Lote 2' })]));
    await dataSource.query('DELETE FROM orders WHERE id = $1', [created.body.id]);
  });

  it('creates an order with real order fabric, curve, requested items, root part and supply checklist', async () => {
    const fixture = await createOrderFixture('Crear');

    const created = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        externalCode: `EXT-${suffix}`,
        clientId: fixture.clientId,
        articleId: fixture.articleId,
        fabricId: fixture.fabricId,
        sizeCurveId: fixture.sizeCurveId,
        requestedItems: [
          {
            sizeCurveValueId: fixture.sizes[0].id,
            color: 'Azul',
            quantityRequested: 12,
          },
          {
            sizeCurveValueId: fixture.sizes[1].id,
            color: 'Azul',
            quantityRequested: 8,
          },
        ],
      })
      .expect(201);

    expect(created.body.internalCode).toMatch(/^OC-\d{4}-\d{6}$/);
    expect(created.body.fabric.id).toBe(fixture.fabricId);
    expect(created.body.sizeCurve.id).toBe(fixture.sizeCurveId);
    expect(created.body.requestedItems).toHaveLength(2);
    expect(created.body.parts).toEqual([
      expect.objectContaining({
        partCode: 'P1',
        quantity: 20,
        status: PartStatus.PENDIENTE,
        currentStage: null,
        supplies: [
          expect.objectContaining({
            supply: expect.objectContaining({ id: fixture.supplyId }),
            quantityNeeded: 2,
          }),
        ],
      }),
    ]);
    expect(created.body.parts[0].events).toHaveLength(0);
    expect(created.body.article.decorationParts).toEqual([
      expect.objectContaining({ garmentPart: 'Pecho', decorationType: 'BORDADO' }),
    ]);

    const listed = await request(app.getHttpServer())
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .query({ search: `EXT-${suffix}` })
      .expect(200);

    expect(listed.body.items).toEqual([
      expect.objectContaining({
        id: created.body.id,
        externalCode: `EXT-${suffix}`,
      }),
    ]);

    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        externalCode: `EXT-${suffix}`,
        clientId: fixture.clientId,
        articleId: fixture.articleId,
        fabricId: fixture.fabricId,
        sizeCurveId: fixture.sizeCurveId,
        requestedItems: [
          { sizeCurveValueId: fixture.sizes[2].id, quantityRequested: 1 },
        ],
      })
      .expect(409);

    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        externalCode: `EXT-${suffix}-INVALID`,
        clientId: fixture.clientId,
        articleId: fixture.articleId,
        sizeCurveId: fixture.sizeCurveId,
        requestedItems: [
          { sizeCurveValueId: fixture.sizes[0].id, quantityRequested: 1 },
        ],
      })
      .expect(400);
  });

  it('lists order parts with current stage, active event and workshop for tracking', async () => {
    const fixture = await createOrderFixture('Tracking');
    const workshop = await dataSource.query(
      `
        INSERT INTO workshops (name, specialties)
        VALUES ($1, $2)
        RETURNING id
      `,
      [`Taller Tracking ${suffix}`, [SectorCode.CONFECCION]],
    );

    const created = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        externalCode: `EXT-${suffix}-TRACK`,
        clientId: fixture.clientId,
        articleId: fixture.articleId,
        fabricId: fixture.fabricId,
        sizeCurveId: fixture.sizeCurveId,
        requestedItems: [
          {
            sizeCurveValueId: fixture.sizes[2].id,
            quantityRequested: 8,
          },
        ],
      })
      .expect(201);
    const stage = await dataSource.query(
      'SELECT id FROM stages WHERE code = $1',
      [SectorCode.CONFECCION],
    );
    const partId = created.body.parts[0].id as string;
    await dataSource.query(
      `
        UPDATE order_parts
        SET current_stage_id = $1, status = $2
        WHERE id = $3
      `,
      [stage[0].id, PartStatus.EN_PROCESO, partId],
    );
    await dataSource.query(
      `
        INSERT INTO part_stage_events (
          order_part_id,
          stage_id,
          execution_type,
          workshop_id,
          started_at,
          estimated_finish_at,
          performed_by
        )
        VALUES ($1, $2, $3, $4, NOW() - INTERVAL '2 days', NOW() + INTERVAL '1 day', (
          SELECT id FROM users WHERE email = $5
        ))
      `,
      [
        partId,
        stage[0].id,
        StageExecutionType.EXTERNO,
        workshop[0].id,
        email,
      ],
    );

    const listed = await request(app.getHttpServer())
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .query({ search: `EXT-${suffix}-TRACK` })
      .expect(200);

    expect(listed.body.items[0].parts[0]).toEqual(
      expect.objectContaining({
        id: partId,
        currentStage: expect.objectContaining({
          code: SectorCode.CONFECCION,
          name: expect.any(String),
        }),
        events: [
          expect.objectContaining({
            finishedAt: null,
            stage: expect.objectContaining({ code: SectorCode.CONFECCION }),
            workshop: expect.objectContaining({
              id: workshop[0].id,
              name: `Taller Tracking ${suffix}`,
            }),
          }),
        ],
      }),
    );
  });

  it('returns the order detail, filters parts by stage, splits lote/component branches and recombines components', async () => {
    const fixture = await createOrderFixture('Arbol');
    const created = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        externalCode: `EXT-${suffix}-TREE`,
        clientId: fixture.clientId,
        articleId: fixture.articleId,
        fabricId: fixture.fabricId,
        sizeCurveId: fixture.sizeCurveId,
        requestedItems: [
          { sizeCurveValueId: fixture.sizes[0].id, quantityRequested: 10 },
        ],
      })
      .expect(201);
    const rootId = created.body.parts[0].id as string;

    const loteSplit = await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${rootId}/split`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        splitMode: PartSplitMode.LOTE,
        subParts: [
          { quantity: 6, splitReason: 'Lote A' },
          { quantity: 4, splitReason: 'Lote B' },
        ],
      })
      .expect(201);
    expect(loteSplit.body).toHaveLength(2);
    expect(loteSplit.body[0]).toMatchObject({
      parentPartId: rootId,
      quantity: 6,
      splitMode: PartSplitMode.LOTE,
      isComponentBranch: false,
    });

    await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${loteSplit.body[0].id}/split`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        splitMode: PartSplitMode.LOTE,
        subParts: [
          { quantity: 7, splitReason: 'Excede' },
          { quantity: 1, splitReason: 'Excede mas' },
        ],
      })
      .expect(400);

    const componentSplit = await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${loteSplit.body[0].id}/split`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        splitMode: PartSplitMode.COMPONENTE,
        subParts: [
          { quantity: 6, splitReason: 'Mangas a bordar' },
          { quantity: 6, splitReason: 'Resto en espera' },
        ],
      })
      .expect(201);
    expect(componentSplit.body).toEqual([
      expect.objectContaining({ isComponentBranch: true, quantity: 6 }),
      expect.objectContaining({ isComponentBranch: true, quantity: 6 }),
    ]);

    const recombined = await request(app.getHttpServer())
      .post('/api/v1/order-parts/recombine')
      .set('Authorization', `Bearer ${token}`)
      .send({
        componentPartIds: componentSplit.body.map((part: { id: string }) => part.id),
        quantity: 6,
        note: 'Componentes listos',
      })
      .expect(201);
    expect(recombined.body).toMatchObject({
      parentPartId: loteSplit.body[0].id,
      quantity: 6,
      isComponentBranch: false,
      status: PartStatus.PENDIENTE,
    });

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/orders/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(detail.body.parts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: loteSplit.body[0].id,
          children: expect.arrayContaining([
            expect.objectContaining({ status: PartStatus.REINTEGRADA }),
            expect.objectContaining({ id: recombined.body.id }),
          ]),
        }),
      ]),
    );

    const stage = await dataSource.query('SELECT id FROM stages WHERE code = $1', [
      SectorCode.BORDADO,
    ]);
    await dataSource.query(
      `
        UPDATE order_parts
        SET current_stage_id = $1, status = $2
        WHERE id = $3
      `,
      [stage[0].id, PartStatus.EN_PROCESO, recombined.body.id],
    );

    const filtered = await request(app.getHttpServer())
      .get(`/api/v1/orders/${created.body.id}/parts`)
      .set('Authorization', `Bearer ${token}`)
      .query({ stageId: stage[0].id })
      .expect(200);
    expect(filtered.body).toEqual([
      expect.objectContaining({ id: recombined.body.id }),
    ]);
  });

  it('protects split and recombine with operational permissions', async () => {
    const fixture = await createOrderFixture('PermisosSplit');
    const created = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        externalCode: `EXT-${suffix}-SPLIT-PERM`,
        clientId: fixture.clientId,
        articleId: fixture.articleId,
        fabricId: fixture.fabricId,
        sizeCurveId: fixture.sizeCurveId,
        requestedItems: [
          { sizeCurveValueId: fixture.sizes[0].id, quantityRequested: 10 },
        ],
      })
      .expect(201);
    const rootId = created.body.parts[0].id as string;
    const corteStage = await dataSource.query(
      'SELECT id FROM stages WHERE code = $1',
      [SectorCode.CORTE],
    );
    await dataSource.query(
      `
        UPDATE order_parts
        SET current_stage_id = $1, status = $2
        WHERE id = $3
      `,
      [corteStage[0].id, PartStatus.EN_PROCESO, rootId],
    );
    const bordadoToken = await createSectorToken(
      'bordado-split-denied',
      SectorCode.BORDADO,
      [PermissionAction.FORZAR_CAMBIO],
    );
    const corteSplitToken = await createSectorToken(
      'corte-split-allowed',
      SectorCode.CORTE,
      [PermissionAction.FORZAR_CAMBIO],
    );
    const globalChangeToken = await createGlobalPermissionToken(
      'produccion-recombine-allowed',
      [PermissionAction.FORZAR_CAMBIO],
    );

    await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${rootId}/split`)
      .set('Authorization', `Bearer ${bordadoToken}`)
      .send({
        splitMode: PartSplitMode.LOTE,
        subParts: [
          { quantity: 5, splitReason: 'Lote A' },
          { quantity: 5, splitReason: 'Lote B' },
        ],
      })
      .expect(403);

    const loteSplit = await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${rootId}/split`)
      .set('Authorization', `Bearer ${corteSplitToken}`)
      .send({
        splitMode: PartSplitMode.LOTE,
        subParts: [
          { quantity: 5, splitReason: 'Lote A' },
          { quantity: 5, splitReason: 'Lote B' },
        ],
      })
      .expect(201);

    const componentSplit = await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${loteSplit.body[0].id}/split`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        splitMode: PartSplitMode.COMPONENTE,
        subParts: [
          { quantity: 5, splitReason: 'Mangas a bordar' },
          { quantity: 5, splitReason: 'Resto en espera' },
        ],
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/order-parts/recombine')
      .set('Authorization', `Bearer ${bordadoToken}`)
      .send({
        componentPartIds: componentSplit.body.map((part: { id: string }) => part.id),
        quantity: 5,
        note: 'Intento sin permiso del sector padre',
      })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/order-parts/recombine')
      .set('Authorization', `Bearer ${globalChangeToken}`)
      .send({
        componentPartIds: componentSplit.body.map((part: { id: string }) => part.id),
        quantity: 5,
        note: 'Componentes reunificados por permiso global',
      })
      .expect(201);
  });


  it('filters order list and detail for sector users by their visible sector', async () => {
    const fixture = await createOrderFixture('VisibleSector');
    const corteOrder = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        externalCode: `EXT-${suffix}-VISIBLE-CORTE`,
        clientId: fixture.clientId,
        articleId: fixture.articleId,
        fabricId: fixture.fabricId,
        sizeCurveId: fixture.sizeCurveId,
        requestedItems: [
          { sizeCurveValueId: fixture.sizes[0].id, quantityRequested: 6 },
        ],
      })
      .expect(201);
    const bordadoOrder = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        externalCode: `EXT-${suffix}-VISIBLE-BORDADO`,
        clientId: fixture.clientId,
        articleId: fixture.articleId,
        fabricId: fixture.fabricId,
        sizeCurveId: fixture.sizeCurveId,
        requestedItems: [
          { sizeCurveValueId: fixture.sizes[1].id, quantityRequested: 8 },
        ],
      })
      .expect(201);
    const corteStage = await dataSource.query(
      'SELECT id FROM stages WHERE code = $1',
      [SectorCode.CORTE],
    );
    const bordadoStage = await dataSource.query(
      'SELECT id FROM stages WHERE code = $1',
      [SectorCode.BORDADO],
    );
    await dataSource.query(
      `
        UPDATE order_parts
        SET current_stage_id = $1, status = $2
        WHERE id = $3
      `,
      [corteStage[0].id, PartStatus.EN_PROCESO, corteOrder.body.parts[0].id],
    );
    await dataSource.query(
      `
        UPDATE order_parts
        SET current_stage_id = $1, status = $2
        WHERE id = $3
      `,
      [bordadoStage[0].id, PartStatus.EN_PROCESO, bordadoOrder.body.parts[0].id],
    );
    const corteToken = await createSectorToken(
      'corte-visible-orders',
      SectorCode.CORTE,
      [PermissionAction.VER, PermissionAction.FINALIZAR_ETAPA],
    );

    const listed = await request(app.getHttpServer())
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${corteToken}`)
      .query({ search: `EXT-${suffix}-VISIBLE` })
      .expect(200);
    expect(listed.body.items).toEqual([
      expect.objectContaining({ externalCode: `EXT-${suffix}-VISIBLE-CORTE` }),
    ]);

    const corteDetail = await request(app.getHttpServer())
      .get(`/api/v1/orders/${corteOrder.body.id}`)
      .set('Authorization', `Bearer ${corteToken}`)
      .expect(200);
    expect(corteDetail.body.parts).toHaveLength(1);
    expect(corteDetail.body.parts[0].currentStage.code).toBe(SectorCode.CORTE);

    await request(app.getHttpServer())
      .get(`/api/v1/orders/${bordadoOrder.body.id}`)
      .set('Authorization', `Bearer ${corteToken}`)
      .expect(403);
  });

  it('starts stages with sector permissions and validates active events and external workshops', async () => {
    const fixture = await createOrderFixture('Start');
    const created = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        externalCode: `EXT-${suffix}-START`,
        clientId: fixture.clientId,
        articleId: fixture.articleId,
        fabricId: fixture.fabricId,
        sizeCurveId: fixture.sizeCurveId,
        requestedItems: [
          { sizeCurveValueId: fixture.sizes[0].id, quantityRequested: 5 },
        ],
      })
      .expect(201);
    const partId = created.body.parts[0].id as string;
    const corteStage = await dataSource.query(
      'SELECT id FROM stages WHERE code = $1',
      [SectorCode.CORTE],
    );
    const confeccionStage = await dataSource.query(
      'SELECT id FROM stages WHERE code = $1',
      [SectorCode.CONFECCION],
    );
    const corteToken = await createSectorToken('corte-start', SectorCode.CORTE, [
      PermissionAction.INICIAR_ETAPA,
    ]);
    const bordadoToken = await createSectorToken(
      'bordado-start',
      SectorCode.BORDADO,
      [PermissionAction.INICIAR_ETAPA],
    );

    const started = await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${partId}/stage-events/start`)
      .set('Authorization', `Bearer ${corteToken}`)
      .send({
        stageId: corteStage[0].id,
        executionType: StageExecutionType.INTERNO,
        estimatedFinishAt: new Date(Date.now() + 86400000).toISOString(),
        note: 'Arranca corte',
      })
      .expect(201);

    expect(started.body).toMatchObject({
      orderPart: expect.objectContaining({
        id: partId,
        status: PartStatus.EN_PROCESO,
        currentStage: expect.objectContaining({ code: SectorCode.CORTE }),
      }),
      stage: expect.objectContaining({ code: SectorCode.CORTE }),
      executionType: StageExecutionType.INTERNO,
      finishedAt: null,
      note: 'Arranca corte',
    });

    await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${partId}/stage-events/start`)
      .set('Authorization', `Bearer ${corteToken}`)
      .send({
        stageId: corteStage[0].id,
        executionType: StageExecutionType.INTERNO,
      })
      .expect(409);

    await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${partId}/stage-events/start`)
      .set('Authorization', `Bearer ${bordadoToken}`)
      .send({
        stageId: corteStage[0].id,
        executionType: StageExecutionType.INTERNO,
      })
      .expect(403);

    const other = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        externalCode: `EXT-${suffix}-START-EXT`,
        clientId: fixture.clientId,
        articleId: fixture.articleId,
        fabricId: fixture.fabricId,
        sizeCurveId: fixture.sizeCurveId,
        requestedItems: [
          { sizeCurveValueId: fixture.sizes[1].id, quantityRequested: 3 },
        ],
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${other.body.parts[0].id}/stage-events/start`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        stageId: confeccionStage[0].id,
        executionType: StageExecutionType.EXTERNO,
      })
      .expect(400);
  });

  it('finishes stages, closes included atraque and finalizes the order when all active leaves are done', async () => {
    const fixture = await createOrderFixture('Finish');
    const workshop = await dataSource.query(
      `
        INSERT INTO workshops (name, specialties)
        VALUES ($1, $2)
        RETURNING id
      `,
      [`Taller Finish ${suffix}`, [SectorCode.CONFECCION]],
    );
    const created = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        externalCode: `EXT-${suffix}-FINISH`,
        clientId: fixture.clientId,
        articleId: fixture.articleId,
        fabricId: fixture.fabricId,
        sizeCurveId: fixture.sizeCurveId,
        requestedItems: [
          { sizeCurveValueId: fixture.sizes[0].id, quantityRequested: 2 },
        ],
      })
      .expect(201);
    const partId = created.body.parts[0].id as string;
    const confeccionStage = await dataSource.query(
      'SELECT id FROM stages WHERE code = $1',
      [SectorCode.CONFECCION],
    );
    const terminacionStage = await dataSource.query(
      'SELECT id FROM stages WHERE code = $1',
      [SectorCode.TERMINACION],
    );

    await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${partId}/stage-events/finish`)
      .set('Authorization', `Bearer ${token}`)
      .send({ note: 'No hay evento' })
      .expect(409);

    await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${partId}/stage-events/start`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        stageId: confeccionStage[0].id,
        executionType: StageExecutionType.EXTERNO,
        workshopId: workshop[0].id,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${partId}/stage-events/finish`)
      .set('Authorization', `Bearer ${token}`).send({ includesAtraque: true }).expect(400);
    await request(app.getHttpServer())
      .patch(`/api/v1/supply-preparations/${partId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ category: 'CONFECCION', action: 'SAVE', items: [{ supplyId: fixture.supplyId, quantityAvailable: 5, completeness: 'COMPLETO' }] }).expect(200);

    const finishedConfeccion = await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${partId}/stage-events/finish`)
      .set('Authorization', `Bearer ${token}`)
      .send({ includesAtraque: true, note: 'Recibido con atraque' })
      .expect(201);

    expect(finishedConfeccion.body.event).toMatchObject({
      finishedAt: expect.any(String),
      includesAtraque: true,
      note: 'Recibido con atraque',
    });
    expect(finishedConfeccion.body.includedAtraqueEvent).toMatchObject({
      finishedAt: expect.any(String),
      stage: expect.objectContaining({ code: SectorCode.ATRAQUE }),
      workshop: null,
    });

    await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${partId}/stage-events/start`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        stageId: terminacionStage[0].id,
        executionType: StageExecutionType.INTERNO,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/order-parts/${partId}/stage-events/finish`)
      .set('Authorization', `Bearer ${token}`)
      .send({ note: 'Terminada' })
      .expect(201);

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/orders/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(detail.body.status).toBe(OrderStatus.FINALIZADA);
    expect(detail.body.finalizedAt).toEqual(expect.any(String));
    expect(detail.body.parts[0].status).toBe(PartStatus.FINALIZADA);
  });

  it('prepares avíos in parallel with category permissions, totals, shortage and surplus', async () => {
    const fixture = await createOrderFixture('Parallel');
    const created = await request(app.getHttpServer()).post('/api/v1/orders').set('Authorization', `Bearer ${token}`).send({
      externalCode: `EXT-${suffix}-PARALLEL`, clientId: fixture.clientId, articleId: fixture.articleId,
      fabricId: fixture.fabricId, sizeCurveId: fixture.sizeCurveId,
      requestedItems: [{ sizeCurveValueId: fixture.sizes[0].id, quantityRequested: 10 }],
    }).expect(201);
    const orderId = created.body.id as string;
    const partId = created.body.parts[0].id as string;
    const worker = await createSectorToken('parallel-worker', SectorCode.AVIOS_CONFECCION, [PermissionAction.VER, PermissionAction.EDITAR]);
    const read = () => request(app.getHttpServer()).get(`/api/v1/supply-preparations/${orderId}?category=CONFECCION`).set('Authorization', `Bearer ${worker}`);
    const list = await request(app.getHttpServer()).get(`/api/v1/supply-preparations?category=CONFECCION&search=EXT-${suffix}-PARALLEL&page=1&limit=1`).set('Authorization', `Bearer ${worker}`).expect(200);
    expect(list.body.total).toBe(1);
    expect(list.body.items[0].id).toBe(orderId);
    const initial = await read().expect(200);
    expect(initial.body.status).toBe('PARA_PREPARAR');
    expect(initial.body.parts[0].supplies[0]).toMatchObject({ perUnit: 2, total: 20 });
    const aviosStage = await dataSource.query('SELECT id FROM stages WHERE code = $1', [SectorCode.AVIOS_CONFECCION]);
    const sewingStage = await dataSource.query('SELECT id FROM stages WHERE code = $1', [SectorCode.CONFECCION]);
    // Legacy sequential records must not prevent starting production with no preparation.
    await dataSource.query(`INSERT INTO part_stage_events (order_part_id, stage_id, execution_type, started_at, performed_by)
      SELECT $1, $2, 'INTERNO', NOW(), id FROM users WHERE email = $3`, [partId, aviosStage[0].id, email]);
    await request(app.getHttpServer()).post(`/api/v1/order-parts/${partId}/stage-events/start`).set('Authorization', `Bearer ${token}`)
      .send({ stageId: sewingStage[0].id, executionType: 'INTERNO' }).expect(201);
    await request(app.getHttpServer()).post(`/api/v1/order-parts/${partId}/stage-events/finish`).set('Authorization', `Bearer ${token}`).send({}).expect(400);

    const patch = (body: object) => request(app.getHttpServer()).patch(`/api/v1/supply-preparations/${partId}`).set('Authorization', `Bearer ${worker}`).send(body);
    await patch({ category: 'TERMINACION', action: 'START', items: [] }).expect(403);
    await patch({ category: 'CONFECCION', action: 'START', items: [] }).expect(200);
    expect((await read()).body.status).toBe('EN_PREPARACION');
    await patch({ category: 'CONFECCION', action: 'SAVE', items: [{ supplyId: fixture.supplyId, quantityAvailable: 5, completeness: 'COMPLETO' }] }).expect(400);
    await patch({ category: 'CONFECCION', action: 'SAVE', items: [{ supplyId: fixture.supplyId, quantityAvailable: 5, completeness: 'PARCIAL' }] }).expect(200);
    expect((await read()).body.status).toBe('INCOMPLETO');
    await patch({ category: 'CONFECCION', action: 'SAVE', items: [{ supplyId: fixture.supplyId, quantityAvailable: 23, completeness: 'PARCIAL' }] }).expect(200);
    const completed = await read().expect(200);
    expect(completed.body.status).toBe('TERMINADO');
    expect(completed.body.parts[0].supplies[0].quantityAvailable).toBe(23);
    expect(JSON.stringify(completed.body)).not.toContain('passwordHash');
    const events = await dataSource.query('SELECT id FROM part_stage_events WHERE order_part_id = $1 AND finished_at IS NULL', [partId]);
    expect(events).toHaveLength(1);
  });

  it('updates part supplies and marks and resolves order repair', async () => {
    const fixture = await createOrderFixture('Supplies');
    const created = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        externalCode: `EXT-${suffix}-SUPPLIES`,
        clientId: fixture.clientId,
        articleId: fixture.articleId,
        fabricId: fixture.fabricId,
        sizeCurveId: fixture.sizeCurveId,
        requestedItems: [
          { sizeCurveValueId: fixture.sizes[0].id, quantityRequested: 4 },
        ],
      })
      .expect(201);
    const partId = created.body.parts[0].id as string;
    const aviosToken = await createSectorToken(
      'avios-supplies',
      SectorCode.AVIOS_CONFECCION,
      [PermissionAction.EDITAR],
    );
    const bordadoToken = await createSectorToken(
      'bordado-supplies',
      SectorCode.BORDADO,
      [PermissionAction.EDITAR],
    );

    await request(app.getHttpServer())
      .patch(`/api/v1/order-parts/${partId}/supplies/${fixture.supplyId}`)
      .set('Authorization', `Bearer ${bordadoToken}`)
      .send({
        completeness: SupplyCompleteness.COMPLETO,
        quantityAvailable: 4,
      })
      .expect(403);

    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/order-parts/${partId}/supplies/${fixture.supplyId}`)
      .set('Authorization', `Bearer ${aviosToken}`)
      .send({
        completeness: SupplyCompleteness.PARCIAL,
        quantityAvailable: 3,
        note: 'Falta una tanda',
      })
      .expect(200);

    expect(updated.body).toMatchObject({
      completeness: SupplyCompleteness.PARCIAL,
      quantityAvailable: 3,
      note: 'Falta una tanda',
      updatedBy: expect.objectContaining({
        email: `avios-supplies-${suffix}@proma.test`,
      }),
      updatedAt: expect.any(String),
    });

    const repair = await request(app.getHttpServer())
      .post(`/api/v1/orders/${created.body.id}/repair`)
      .set('Authorization', `Bearer ${token}`)
      .send({ note: 'Costura para revisar' })
      .expect(201);

    expect(repair.body).toMatchObject({
      status: OrderStatus.EN_ARREGLO,
      repairNote: 'Costura para revisar',
    });

    const resolved = await request(app.getHttpServer())
      .post(`/api/v1/orders/${created.body.id}/repair/resolve`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);

    expect(resolved.body).toMatchObject({
      status: OrderStatus.ACTIVA,
      repairNote: null,
    });
  });

});
