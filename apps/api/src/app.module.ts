import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { BusinessesModule } from './businesses/businesses.module';
import { UsersModule } from './users/users.module';
import { ProductsModule } from './products/products.module';
import { StockModule } from './stock/stock.module';
import { SalesModule } from './sales/sales.module';
import { SyncModule } from './sync/sync.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { DevicesModule } from './devices/devices.module';
import { StatsModule } from './stats/stats.module';
import { ReportsModule } from './reports/reports.module';
import { CustomersModule } from './customers/customers.module';
import { MpesaModule } from './mpesa/mpesa.module';
import { PesapalModule } from './pesapal/pesapal.module';
import { BranchesModule } from './branches/branches.module';
import { SubscriptionModule } from './subscription/subscription.module';
import { SupportModule } from './support/support.module';
import { ShopModule } from './shop/shop.module';
import { ExpensesModule } from './expenses/expenses.module';
import { ClosesModule } from './closes/closes.module';
import { HealthController } from './health.controller';
import { DecimalInterceptor } from './common/decimal.interceptor';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    PrismaModule,
    AuthModule,
    BusinessesModule,
    UsersModule,
    ProductsModule,
    StockModule,
    SalesModule,
    DevicesModule,
    SyncModule,
    DashboardModule,
    StatsModule,
    ReportsModule,
    CustomersModule,
    MpesaModule,
    PesapalModule,
    BranchesModule,
    SubscriptionModule,
    SupportModule,
    ShopModule,
    ExpensesModule,
    ClosesModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: DecimalInterceptor },
  ],
})
export class AppModule {}
