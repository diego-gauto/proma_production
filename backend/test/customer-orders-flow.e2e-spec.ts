import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import * as request from 'supertest';
import { DataSource } from 'typeorm';

process.env.NODE_ENV = 'test';
process.env.PORT = '3001';
process.env.DATABASE_URL = process.env.DATABASE_URL ?? 'postgresql://proma:proma_dev@localhost:55432/produccion_textil';
process.env.JWT_SECRET = 'test-jwt-secret-with-enough-length';
process.env.JWT_EXPIRES_IN = '8h';
process.env.CORS_ORIGIN = 'http://localhost:3000';

import { AppModule } from '../src/app.module';
import { PermissionAction, UserRole } from '../src/modules/users/entities/user.enums';

describe('Customer orders production/design flow (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let productionToken: string;
  let designToken: string;
  const suffix = Date.now().toString();
  const productionEmail = `production-flow-${suffix}@proma.test`;
  const designEmail = `design-flow-${suffix}@proma.test`;
  const password = 'Clave-Segura-123';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    dataSource = app.get(DataSource);
    await dataSource.runMigrations();

    const hash = await bcrypt.hash(password, 10);
    const production = await dataSource.query(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
      ['Producción Flow', productionEmail, hash, UserRole.USER],
    );
    const design = await dataSource.query(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
      ['Diseño Flow', designEmail, hash, UserRole.USER],
    );
    const permissions = [PermissionAction.VER, PermissionAction.CREAR, PermissionAction.EDITAR];
    for (const userId of [production[0].id, design[0].id]) {
      for (const action of permissions) {
        await dataSource.query(
          'INSERT INTO user_permissions (user_id, sector_code, action, is_allowed) VALUES ($1, NULL, $2, true)',
          [userId, action],
        );
      }
    }

    const productionLogin = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: productionEmail, password }).expect(201);
    const designLogin = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: designEmail, password }).expect(201);
    productionToken = productionLogin.body.accessToken as string;
    designToken = designLogin.body.accessToken as string;
  });

  afterAll(async () => {
    await dataSource?.query('DELETE FROM customer_orders WHERE external_code = $1', [`FLOW-${suffix}`]);
    await dataSource?.query('DELETE FROM users WHERE email IN ($1, $2)', [productionEmail, designEmail]);
    await app?.close();
  });

  it('creates an active order visible to Production and Design without confirmation', async () => {
    const client = await dataSource.query(
      'INSERT INTO clients (business_name, tax_id) VALUES ($1, $2) RETURNING id',
      [`Cliente Flow ${suffix}`, `30-${suffix.slice(-8)}-1`],
    );
    const article = await dataSource.query(
      'INSERT INTO articles (code, name, operation_type) VALUES ($1, $2, $3) RETURNING id',
      [`ART-FLOW-${suffix}`, `Artículo Flow ${suffix}`, 'CORTE'],
    );

    const created = await request(app.getHttpServer())
      .post('/api/v1/customer-orders')
      .set('Authorization', `Bearer ${productionToken}`)
      .send({
        clientId: client[0].id,
        externalCode: `FLOW-${suffix}`,
        items: [{ articleId: article[0].id, requestedQuantity: 20, sizes: [
          { label: 'S', quantity: 8, sortOrder: 1 },
          { label: 'M', quantity: 12, sortOrder: 2 },
        ] }],
      })
      .expect(201);

    expect(created.body.status).toBe('ACTIVO');
    expect(created.body.confirmedAt).toEqual(expect.any(String));
    expect(created.body.items[0].sizes).toEqual(expect.arrayContaining([
      expect.objectContaining({ sizeLabel: 'S', quantity: 8, sortOrder: 1 }),
      expect.objectContaining({ sizeLabel: 'M', quantity: 12, sortOrder: 2 }),
    ]));

    const listed = await request(app.getHttpServer())
      .get('/api/v1/customer-orders')
      .set('Authorization', `Bearer ${designToken}`)
      .expect(200);
    expect(listed.body.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ internalCode: created.body.internalCode, status: 'ACTIVO' }),
    ]));

    const detailByCode = await request(app.getHttpServer())
      .get(`/api/v1/customer-orders/${created.body.internalCode}`)
      .set('Authorization', `Bearer ${designToken}`)
      .expect(200);
    expect(detailByCode.body.internalCode).toBe(created.body.internalCode);

    const itemId = created.body.items[0].id as string;
    const approvedItem = await request(app.getHttpServer())
      .post(`/api/v1/customer-orders/items/${itemId}/approve`)
      .set('Authorization', `Bearer ${designToken}`)
      .expect(201);
    expect(approvedItem.body.items[0].designStatus).toBe('APROBADO');

    const operation = await request(app.getHttpServer())
      .post(`/api/v1/customer-orders/items/${itemId}/operations`)
      .set('Authorization', `Bearer ${productionToken}`)
      .send({ requestedQuantity: 20, details: { embroidery: { enabled: true }, printing: { enabled: true } } })
      .expect(201);
    expect(operation.body.status).toBe('ESPERANDO_TIZADA');
    expect(operation.body.operationType).toBe('CORTE');

    const embroideryApproved = await request(app.getHttpServer())
      .post(`/api/v1/customer-orders/items/${itemId}/approve`)
      .set('Authorization', `Bearer ${designToken}`)
      .send({ approvalType: 'BORDADO' })
      .expect(201);
    expect(embroideryApproved.body.items[0].embroideryApprovalStatus).toBe('APROBADO');

    const printingApproved = await request(app.getHttpServer())
      .post(`/api/v1/customer-orders/items/${itemId}/approve`)
      .set('Authorization', `Bearer ${designToken}`)
      .send({ approvalType: 'ESTAMPADO' })
      .expect(201);
    expect(printingApproved.body.items[0].printingApprovalStatus).toBe('APROBADO');

    const tizada = await request(app.getHttpServer())
      .post(`/api/v1/customer-orders/operations/${operation.body.id}/tizada`)
      .set('Authorization', `Bearer ${designToken}`)
      .expect(201);
    expect(tizada.body.status).toBe('ESPERANDO_CORTE');
    expect(tizada.body.tizadaAt).toEqual(expect.any(String));

    const designAfterTizada = await request(app.getHttpServer())
      .get('/api/v1/customer-orders?view=design')
      .set('Authorization', `Bearer ${designToken}`)
      .expect(200);
    expect(designAfterTizada.body.items).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ internalCode: created.body.internalCode }),
    ]));
  });

  it('rejects a user without customer-order permissions', async () => {
    const hash = await bcrypt.hash(password, 10);
    const user = await dataSource.query(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id',
      ['Sin permisos Flow', `no-permission-flow-${suffix}@proma.test`, hash, UserRole.USER],
    );
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: `no-permission-flow-${suffix}@proma.test`, password }).expect(201);
    await request(app.getHttpServer()).get('/api/v1/customer-orders').set('Authorization', `Bearer ${login.body.accessToken}`).expect(403);
    await dataSource.query('DELETE FROM users WHERE id = $1', [user[0].id]);
  });
});
