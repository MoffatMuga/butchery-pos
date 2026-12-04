import { Module } from '@nestjs/common';
import { SalesModule } from '../sales/sales.module';
import { StockModule } from '../stock/stock.module';
import { CustomersModule } from '../customers/customers.module';
import { MpesaModule } from '../mpesa/mpesa.module';
import { PesapalModule } from '../pesapal/pesapal.module';
import { ExpensesModule } from '../expenses/expenses.module';
import { ClosesModule } from '../closes/closes.module';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';

@Module({
  imports: [SalesModule, StockModule, CustomersModule, MpesaModule, PesapalModule, ExpensesModule, ClosesModule],
  controllers: [SyncController],
  providers: [SyncService],
})
export class SyncModule {}
